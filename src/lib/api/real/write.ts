// 8.3 Writing — real implementation. Logged in only, else UNAUTHENTICATED.
import { STORAGE_BUCKETS } from "@/lib/constants";
import type { DataApi } from "../contract";
import { fail, failWith, isNetworkError, ok, okVoid } from "../errors";
import { emitAuthChange } from "../auth-events";
import {
  captionSchema, checkPhotos, createPoiSchema, emptyToNull, updatePoiSchema, updateProfileSchema, uuidSchema,
  validationError,
} from "../validation";
import type { Database } from "@/lib/supabase/database.types";
import { currentUserId, failFrom, requireAuth, safe, sb } from "./shared";
import { loadProfile } from "./read";

const PHOTOS = STORAGE_BUCKETS.photos;
const AVATARS = STORAGE_BUCKETS.avatars;

async function removeFiles(bucket: string, paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await sb().storage.from(bucket).remove(paths.slice(i, i + 100));
    if (error && process.env.NODE_ENV !== "production") console.warn("[snapmap storage] cleanup failed", error);
  }
}

function isTooLarge(e: unknown): boolean {
  const err = (e ?? {}) as { statusCode?: string | number; status?: number; message?: string };
  return String(err.statusCode ?? err.status ?? "") === "413" || /maximum allowed size|too large/i.test(err.message ?? "");
}

// ---------------------------------------------------------------------------
// Spots
// ---------------------------------------------------------------------------

export const createPoi: DataApi["createPoi"] = safe(async (input) => {
  if (!(await currentUserId())) return requireAuth();
  const parsed = createPoiSchema.safeParse(input);
  if (!parsed.success) return failWith(validationError(parsed.error));
  const { name, description, category, location } = parsed.data;
  const { data, error } = await sb().rpc("create_poi", {
    name,
    description: description ?? "",
    category,
    lat: location.lat,
    lng: location.lng,
  });
  if (error) return failFrom(error);
  return ok({ id: data });
});

async function loadOwnedPoi(id: string, me: string) {
  const { data, error } = await sb().from("pois").select("id, created_by").eq("id", id).maybeSingle();
  if (error) return { error: failFrom<never>(error) };
  if (!data) return { error: fail<never>("NOT_FOUND", "We couldn't find that spot.") };
  if (data.created_by !== me) return { error: fail<never>("FORBIDDEN", "Only the person who created this spot can change it.") };
  return { error: null };
}

export const updatePoi: DataApi["updatePoi"] = safe(async (id, patch) => {
  const me = await currentUserId();
  if (!me) return requireAuth();
  if (!uuidSchema.safeParse(id).success) return fail("NOT_FOUND", "We couldn't find that spot.");
  const parsed = updatePoiSchema.safeParse(patch);
  if (!parsed.success) return failWith(validationError(parsed.error));

  const owned = await loadOwnedPoi(id, me);
  if (owned.error) return owned.error;

  const update: Database["public"]["Tables"]["pois"]["Update"] = {};
  if (parsed.data.name !== undefined) update.name = parsed.data.name;
  if (parsed.data.description !== undefined) update.description = emptyToNull(parsed.data.description);
  if (parsed.data.category !== undefined) update.category = parsed.data.category;
  if (Object.keys(update).length === 0) return okVoid();

  const { data, error } = await sb().from("pois").update(update).eq("id", id).select("id");
  if (error) return failFrom(error);
  if (!data || data.length === 0) return fail("FORBIDDEN");
  return okVoid();
});

export const deletePoi: DataApi["deletePoi"] = safe(async (id) => {
  const me = await currentUserId();
  if (!me) return requireAuth();
  if (!uuidSchema.safeParse(id).success) return fail("NOT_FOUND", "We couldn't find that spot.");
  const owned = await loadOwnedPoi(id, me);
  if (owned.error) return owned.error;

  const client = sb();
  const others = await client
    .from("posts")
    .select("id", { count: "exact", head: true })
    .eq("poi_id", id)
    .neq("user_id", me);
  if (others.error) return failFrom(others.error);
  if ((others.count ?? 0) > 0) return fail("POI_HAS_OTHER_POSTS");

  // Remember my photo files before the rows cascade away.
  const photos = await client
    .from("post_photos")
    .select("storage_path, posts!inner(poi_id)")
    .eq("posts.poi_id", id);
  if (photos.error) return failFrom(photos.error);

  const del = await client.from("pois").delete().eq("id", id).select("id");
  if (del.error) return failFrom(del.error);
  if (!del.data || del.data.length === 0) {
    // RLS refused: someone else posted in the meantime.
    return fail("POI_HAS_OTHER_POSTS");
  }

  await removeFiles(PHOTOS, (photos.data ?? []).map((p) => p.storage_path));
  return okVoid();
});

// ---------------------------------------------------------------------------
// Posts
// ---------------------------------------------------------------------------

export const createPost: DataApi["createPost"] = safe(async (input, onProgress) => {
  const me = await currentUserId();
  if (!me) return requireAuth();
  if (!uuidSchema.safeParse(input.poiId).success) return fail("NOT_FOUND", "We couldn't find that spot.");
  const photoErr = checkPhotos(input.photos);
  if (photoErr) return failWith(photoErr);
  const cap = captionSchema.safeParse(input.caption ?? "");
  if (!cap.success) return failWith(validationError(cap.error));

  const client = sb();
  const total = input.photos.length;
  onProgress?.(0, total);

  // 1. Post row
  const postRes = await client
    .from("posts")
    .insert({ poi_id: input.poiId, user_id: me, caption: emptyToNull(cap.data) })
    .select("id")
    .single();
  if (postRes.error) {
    if (postRes.error.code === "23503") return fail("NOT_FOUND", "We couldn't find that spot. It may have been deleted.");
    return failFrom(postRes.error);
  }
  const postId = postRes.data.id;
  const uploaded: string[] = [];

  const cleanup = async () => {
    await removeFiles(PHOTOS, uploaded);
    await client.from("posts").delete().eq("id", postId); // cascades post_photos
  };

  try {
    // 2. Files: {userId}/{postId}/{position}.webp
    for (let i = 0; i < total; i++) {
      const path = `${me}/${postId}/${i}.webp`;
      const { error } = await client.storage
        .from(PHOTOS)
        .upload(path, input.photos[i].blob, { contentType: "image/webp", upsert: false, cacheControl: "31536000" });
      if (error) throw error;
      uploaded.push(path);
      onProgress?.(i + 1, total);
    }

    // 3. Photo rows
    const { error: rowsErr } = await client.from("post_photos").insert(
      input.photos.map((p, i) => ({
        post_id: postId,
        storage_path: `${me}/${postId}/${i}.webp`,
        width: Math.round(p.width),
        height: Math.round(p.height),
        position: i,
      })),
    );
    if (rowsErr) throw rowsErr;
  } catch (e) {
    await cleanup();
    if (isTooLarge(e)) return fail("PHOTO_TOO_LARGE");
    if (isNetworkError(e)) return fail("UPLOAD_FAILED", "The upload failed because the connection dropped. Nothing was saved, please try again.");
    return fail("UPLOAD_FAILED");
  }

  return ok({ id: postId });
});

async function loadOwnedPost(id: string, me: string) {
  const { data, error } = await sb()
    .from("posts")
    .select("id, user_id, photos:post_photos(storage_path)")
    .eq("id", id)
    .maybeSingle();
  if (error) return { error: failFrom<never>(error), post: null };
  if (!data) return { error: fail<never>("NOT_FOUND", "We couldn't find that post."), post: null };
  if (data.user_id !== me) return { error: fail<never>("FORBIDDEN", "You can only change your own posts."), post: null };
  return { error: null, post: data };
}

export const updatePost: DataApi["updatePost"] = safe(async (id, patch) => {
  const me = await currentUserId();
  if (!me) return requireAuth();
  if (!uuidSchema.safeParse(id).success) return fail("NOT_FOUND", "We couldn't find that post.");
  const cap = captionSchema.nullable().safeParse(patch.caption);
  if (!cap.success) return failWith(validationError(cap.error));
  const owned = await loadOwnedPost(id, me);
  if (owned.error) return owned.error;

  const { data, error } = await sb()
    .from("posts")
    .update({ caption: emptyToNull(cap.data) })
    .eq("id", id)
    .select("id");
  if (error) return failFrom(error);
  if (!data || data.length === 0) return fail("FORBIDDEN");
  return okVoid();
});

export const deletePost: DataApi["deletePost"] = safe(async (id) => {
  const me = await currentUserId();
  if (!me) return requireAuth();
  if (!uuidSchema.safeParse(id).success) return fail("NOT_FOUND", "We couldn't find that post.");
  const owned = await loadOwnedPost(id, me);
  if (owned.error || !owned.post) return owned.error ?? fail("NOT_FOUND");

  const { data, error } = await sb().from("posts").delete().eq("id", id).select("id");
  if (error) return failFrom(error);
  if (!data || data.length === 0) return fail("FORBIDDEN");
  await removeFiles(PHOTOS, (owned.post.photos ?? []).map((p) => p.storage_path));
  return okVoid();
});

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

export const updateProfile: DataApi["updateProfile"] = safe(async (patch) => {
  const me = await currentUserId();
  if (!me) return requireAuth();
  const parsed = updateProfileSchema.safeParse(patch);
  if (!parsed.success) return failWith(validationError(parsed.error));
  const client = sb();

  const current = await loadProfile({ id: me });
  if (!current) return fail("NOT_FOUND", "Your profile is missing.");

  const update: Database["public"]["Tables"]["profiles"]["Update"] = {};
  if (parsed.data.username !== undefined && parsed.data.username !== current.username) {
    const avail = await client.rpc("is_username_available", { name: parsed.data.username });
    if (avail.error) return failFrom(avail.error);
    if (!avail.data) return fail("USERNAME_TAKEN");
    update.username = parsed.data.username;
  }
  if (parsed.data.displayName !== undefined) update.display_name = parsed.data.displayName;
  if (parsed.data.bio !== undefined) update.bio = emptyToNull(parsed.data.bio);

  if (Object.keys(update).length > 0) {
    const { error } = await client.from("profiles").update(update).eq("id", me);
    if (error) return failFrom(error, { "23505": "USERNAME_TAKEN" });
  }
  const profile = await loadProfile({ id: me });
  if (!profile) return fail("NOT_FOUND");
  emitAuthChange();
  return ok(profile);
});

export const uploadAvatar: DataApi["uploadAvatar"] = safe(async (photo) => {
  const me = await currentUserId();
  if (!me) return requireAuth();
  const photoErr = checkPhotos([photo], 1);
  if (photoErr) return failWith(photoErr);
  const client = sb();

  const before = await client.from("profiles").select("avatar_path").eq("id", me).maybeSingle();
  if (before.error) return failFrom(before.error);
  const oldPath = before.data?.avatar_path ?? null;

  const avatarPath = `${me}/avatar-${Date.now()}.webp`;
  const up = await client.storage
    .from(AVATARS)
    .upload(avatarPath, photo.blob, { contentType: "image/webp", upsert: false, cacheControl: "31536000" });
  if (up.error) {
    if (isTooLarge(up.error)) return fail("PHOTO_TOO_LARGE");
    if (isNetworkError(up.error)) return fail("NETWORK");
    return fail("UPLOAD_FAILED");
  }

  const { error } = await client.from("profiles").update({ avatar_path: avatarPath }).eq("id", me);
  if (error) {
    await removeFiles(AVATARS, [avatarPath]);
    return fail("UPLOAD_FAILED");
  }
  if (oldPath && oldPath.startsWith(`${me}/`)) await removeFiles(AVATARS, [oldPath]);
  emitAuthChange();
  return ok({ avatarPath });
});
