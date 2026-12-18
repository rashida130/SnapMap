// 8.1 Reading — real implementation.
import { DUPLICATE_RADIUS_M, MAX_POIS_IN_VIEW, PAGE_SIZE } from "@/lib/constants";
import type { DataApi } from "../contract";
import { fail, failWith, ok } from "../errors";
import {
  boundsSchema, categorySchema, escapeLike, latLngSchema, splitBounds, usernameSchema, uuidSchema,
  validationError,
} from "../validation";
import type { NearbyPoi, Page, PoiDetail, PoiSummary, Post, PostWithPoi, Profile } from "@/lib/types";
import {
  asCategory, currentUserId, failFrom, POST_SELECT, PROFILE_SUMMARY_COLUMNS, type PostRow, publicUrl,
  safe, sb, toPost, toProfileSummary,
} from "./shared";

export const listPoisInView: DataApi["listPoisInView"] = safe(async (params) => {
  const b = boundsSchema.safeParse(params.bounds);
  if (!b.success) return failWith(validationError(b.error));
  const cat = params.category === undefined ? undefined : categorySchema.safeParse(params.category);
  if (cat && !cat.success) return failWith(validationError(cat.error));
  const loc = params.userLocation === undefined ? undefined : latLngSchema.safeParse(params.userLocation);
  if (loc && !loc.success) return failWith(validationError(loc.error));

  const search = params.search?.trim() ? escapeLike(params.search.trim()) : undefined;
  const boxes = splitBounds(b.data);

  const responses = await Promise.all(
    boxes.map((box) =>
      sb().rpc("pois_in_view", {
        min_lat: box.south,
        min_lng: box.west,
        max_lat: box.north,
        max_lng: box.east,
        search,
        cat: cat?.data,
        user_lat: loc?.data.lat,
        user_lng: loc?.data.lng,
        max_results: MAX_POIS_IN_VIEW,
      }),
    ),
  );
  for (const r of responses) if (r.error) return failFrom(r.error);

  let items: PoiSummary[] = responses.flatMap((r) =>
    (r.data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      category: asCategory(row.category),
      location: { lat: row.lat, lng: row.lng },
      coverPhotoPath: row.cover_path,
      photoCount: row.photo_count ?? 0,
      distanceM: row.distance_m,
    })),
  );
  // Only needed when a view crosses the date line (two queries were merged).
  if (boxes.length > 1 && loc?.data) items.sort((a, z) => (a.distanceM ?? 0) - (z.distanceM ?? 0));
  items = items.slice(0, MAX_POIS_IN_VIEW);
  return ok(items);
});

export const getPoi: DataApi["getPoi"] = safe(async (id) => {
  if (!uuidSchema.safeParse(id).success) return fail("NOT_FOUND", "We couldn't find that spot.");
  const client = sb();
  const [me, poiRes] = await Promise.all([
    currentUserId(),
    client
      .from("pois")
      .select(`id, name, description, category, created_at, created_by, lat:poi_lat, lng:poi_lng, creator:profiles!pois_created_by_fkey(${PROFILE_SUMMARY_COLUMNS})`)
      .eq("id", id)
      .maybeSingle(),
  ]);
  if (poiRes.error) return failFrom(poiRes.error);
  const row = poiRes.data;
  if (!row || !row.creator) return fail("NOT_FOUND", "We couldn't find that spot.");

  // Cover photo, photo count and "has someone else posted here?"
  const [coverRes, countRes, othersRes] = await Promise.all([
    client
      .from("posts")
      .select("created_at, photos:post_photos(storage_path, position)")
      .eq("poi_id", id)
      .order("created_at", { ascending: false })
      .limit(1),
    client.from("post_photos").select("id, posts!inner(poi_id)", { count: "exact", head: true }).eq("posts.poi_id", id),
    me
      ? client.from("posts").select("id", { count: "exact", head: true }).eq("poi_id", id).neq("user_id", me)
      : Promise.resolve({ count: 0, error: null }),
  ]);
  if (coverRes.error) return failFrom(coverRes.error);
  if (countRes.error) return failFrom(countRes.error);
  if (othersRes.error) return failFrom(othersRes.error);

  const coverPhotos = [...(coverRes.data?.[0]?.photos ?? [])].sort((a, z) => a.position - z.position);
  const isCreator = me !== null && row.created_by === me;

  const detail: PoiDetail = {
    id: row.id,
    name: row.name,
    category: asCategory(row.category),
    location: { lat: row.lat ?? 0, lng: row.lng ?? 0 },
    coverPhotoPath: coverPhotos[0]?.storage_path ?? null,
    photoCount: countRes.count ?? 0,
    distanceM: null,
    description: row.description,
    createdBy: toProfileSummary(row.creator),
    createdAt: row.created_at,
    canEdit: isCreator,
    canDelete: isCreator && (othersRes.count ?? 0) === 0,
  };
  return ok(detail);
});

function pageOf<T extends { createdAt: string }>(items: T[]): Page<T> {
  const hasMore = items.length > PAGE_SIZE;
  const page = hasMore ? items.slice(0, PAGE_SIZE) : items;
  return { items: page, nextCursor: hasMore ? page[page.length - 1].createdAt : null };
}

export const listPoiPosts: DataApi["listPoiPosts"] = safe(async (poiId, cursor) => {
  if (!uuidSchema.safeParse(poiId).success) return fail("NOT_FOUND", "We couldn't find that spot.");
  const client = sb();
  let q = client
    .from("posts")
    .select(POST_SELECT)
    .eq("poi_id", poiId)
    .order("created_at", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (cursor) q = q.lt("created_at", cursor);
  const [me, res] = await Promise.all([currentUserId(), q]);
  if (res.error) return failFrom(res.error);
  const posts: Post[] = (res.data as PostRow[]).map((r) => toPost(r, me));
  return ok(pageOf(posts));
});

export const findNearbyPois: DataApi["findNearbyPois"] = safe(async (location, radiusM = DUPLICATE_RADIUS_M) => {
  const loc = latLngSchema.safeParse(location);
  if (!loc.success) return failWith(validationError(loc.error));
  const { data, error } = await sb().rpc("pois_nearby", {
    lat: loc.data.lat,
    lng: loc.data.lng,
    radius_m: Math.max(0, Math.round(radiusM)),
  });
  if (error) return failFrom(error);
  const items: NearbyPoi[] = (data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    category: asCategory(r.category),
    location: { lat: r.lat, lng: r.lng },
    distanceM: r.distance_m,
  }));
  return ok(items);
});

/** Loads a full Profile (with postCount) by id or username. */
export async function loadProfile(by: { id: string } | { username: string }): Promise<Profile | null> {
  const client = sb();
  let q = client.from("profiles").select("id, username, display_name, avatar_path, bio, created_at");
  q = "id" in by ? q.eq("id", by.id) : q.eq("username", by.username);
  const { data, error } = await q.maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { count, error: cErr } = await client
    .from("posts")
    .select("id", { count: "exact", head: true })
    .eq("user_id", data.id);
  if (cErr) throw cErr;
  return {
    ...toProfileSummary(data),
    bio: data.bio,
    createdAt: data.created_at,
    postCount: count ?? 0,
  };
}

export const getProfile: DataApi["getProfile"] = safe(async (username) => {
  if (!(await currentUserId())) return fail("UNAUTHENTICATED", "Sign in to view profiles.");
  const u = usernameSchema.safeParse(username);
  if (!u.success) return fail("NOT_FOUND", "We couldn't find that user.");
  const profile = await loadProfile({ username: u.data });
  return profile ? ok(profile) : fail("NOT_FOUND", "We couldn't find that user.");
});

export const listUserPosts: DataApi["listUserPosts"] = safe(async (userId, cursor) => {
  const me = await currentUserId();
  if (!me) return fail("UNAUTHENTICATED", "Sign in to view profiles.");
  if (!uuidSchema.safeParse(userId).success) return fail("NOT_FOUND", "We couldn't find that user.");
  let q = sb()
    .from("posts")
    .select(`${POST_SELECT}, poi:pois!posts_poi_id_fkey(id, name, category)`)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (cursor) q = q.lt("created_at", cursor);
  const res = await q;
  if (res.error) return failFrom(res.error);
  const items: PostWithPoi[] = [];
  for (const r of res.data) {
    if (!r.poi) continue;
    items.push({
      ...toPost(r as PostRow, me),
      poi: { id: r.poi.id, name: r.poi.name, category: asCategory(r.poi.category) },
    });
  }
  return ok(pageOf(items));
});

export const isUsernameAvailable: DataApi["isUsernameAvailable"] = safe(async (username) => {
  const u = usernameSchema.safeParse(username);
  if (!u.success) return failWith(validationError(u.error));
  const { data, error } = await sb().rpc("is_username_available", { name: u.data });
  if (error) return failFrom(error);
  return ok(Boolean(data));
});

export const photoUrl: DataApi["photoUrl"] = (path, bucket = "photos") => publicUrl(path, bucket);
