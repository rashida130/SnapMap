// Mock implementation: same signatures, same error codes as the real API,
// backed by in-memory data with 200-400 ms delays.
//
// - Sign in with any seeded email (see data.ts, e.g. lenawalks@example.com) or any
//   email you signed up with; the password is always "password123" for seeded users.
// - Data you create lives in memory and resets on a full page reload
//   (users you sign up and profile edits are kept in localStorage).
import { DUPLICATE_RADIUS_M, MAX_POIS_IN_VIEW, PAGE_SIZE } from "@/lib/constants";
import type {
  Category, LatLng, NearbyPoi, Page, PoiDetail, PoiSummary, Post, PostWithPoi, Profile, ProfileSummary, Result,
} from "@/lib/types";
import type { Implementation } from "../contract";
import { emitAuthChange, subscribeAuthChange } from "../auth-events";
import { fail, failWith, ok, okVoid } from "../errors";
import { MOCK_SESSION_COOKIE } from "../env";
import {
  boundsSchema, captionSchema, categorySchema, checkPhotos, createPoiSchema, emptyToNull, latLngSchema, signUpSchema,
  splitBounds, updatePoiSchema, updateProfileSchema, usernameSchema, uuidSchema, validationError,
} from "../validation";
import {
  MOCK_PASSWORD, SEED_PHOTOS, SEED_POIS, SEED_POSTS, SEED_USERS, type MockPhoto, type MockPoi, type MockPost,
  type MockUser,
} from "./data";

// ---------------------------------------------------------------------------
// In-memory "database"
// ---------------------------------------------------------------------------

const USERS_KEY = "snapmap-mock-users";

const db = {
  users: SEED_USERS.map((u) => ({ ...u })),
  pois: SEED_POIS.map((p) => ({ ...p })),
  posts: SEED_POSTS.map((p) => ({ ...p })),
  photos: SEED_PHOTOS.map((p) => ({ ...p })),
};
const blobUrls = new Map<string, string>();
let loadedStored = false;

function loadStoredUsers() {
  if (loadedStored || typeof window === "undefined") return;
  loadedStored = true;
  try {
    const raw = window.localStorage.getItem(USERS_KEY);
    if (!raw) return;
    const stored = JSON.parse(raw) as MockUser[];
    for (const s of stored) {
      const i = db.users.findIndex((u) => u.id === s.id);
      if (i >= 0) db.users[i] = s;
      else db.users.push(s);
    }
  } catch {
    // ignore broken storage
  }
}

function saveUsers() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(USERS_KEY, JSON.stringify(db.users));
  } catch {
    // ignore quota errors
  }
}

const delay = () => new Promise<void>((r) => setTimeout(r, 200 + Math.random() * 200));
const nowIso = () => new Date().toISOString();
const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
        (Number(c) ^ (Math.random() * 16) >> (Number(c) / 4)).toString(16),
      );

// ---------------------------------------------------------------------------
// Session (cookie so that proxy.ts can guard routes in mock mode)
// ---------------------------------------------------------------------------

function readSession(): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp(`(?:^|; )${MOCK_SESSION_COOKIE}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}
function writeSession(userId: string | null) {
  if (typeof document === "undefined") return;
  document.cookie = userId
    ? `${MOCK_SESSION_COOKIE}=${encodeURIComponent(userId)}; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax`
    : `${MOCK_SESSION_COOKIE}=; path=/; max-age=0; samesite=lax`;
}
function me(): MockUser | null {
  loadStoredUsers();
  const id = readSession();
  return id ? db.users.find((u) => u.id === id) ?? null : null;
}

// ---------------------------------------------------------------------------
// Mapping
// ---------------------------------------------------------------------------

const summaryOf = (u: MockUser): ProfileSummary => ({
  id: u.id,
  username: u.username,
  displayName: u.displayName,
  avatarPath: u.avatarPath,
});
const profileOf = (u: MockUser): Profile => ({
  ...summaryOf(u),
  bio: u.bio,
  createdAt: u.createdAt,
  postCount: db.posts.filter((p) => p.userId === u.id).length,
});
const byNewest = <T extends { createdAt: string }>(a: T, b: T) => b.createdAt.localeCompare(a.createdAt);

function photosOf(postId: string) {
  return db.photos
    .filter((ph) => ph.postId === postId)
    .sort((a, b) => a.position - b.position)
    .map((ph) => ({ path: ph.path, width: ph.width, height: ph.height, position: ph.position }));
}

function postOf(p: MockPost, viewer: MockUser | null): Post {
  const author = db.users.find((u) => u.id === p.userId);
  return {
    id: p.id,
    poiId: p.poiId,
    caption: p.caption,
    createdAt: p.createdAt,
    author: author
      ? summaryOf(author)
      : { id: "", username: "deleted", displayName: "Deleted user", avatarPath: null },
    photos: photosOf(p.id),
    canEdit: viewer !== null && viewer.id === p.userId,
  };
}

function coverAndCount(poiId: string): { cover: string | null; count: number } {
  const posts = db.posts.filter((p) => p.poiId === poiId).sort(byNewest);
  let count = 0;
  for (const p of posts) count += db.photos.filter((ph) => ph.postId === p.id).length;
  const first = posts.find((p) => db.photos.some((ph) => ph.postId === p.id));
  return { cover: first ? photosOf(first.id)[0]?.path ?? null : null, count };
}

/** Great-circle distance in metres. */
function distanceM(a: LatLng, b: LatLng): number {
  const R = 6_371_008.8;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function pageOf<T extends { createdAt: string }>(all: T[], cursor?: string): Page<T> {
  const sorted = [...all].sort(byNewest).filter((x) => !cursor || x.createdAt < cursor);
  const items = sorted.slice(0, PAGE_SIZE);
  return { items, nextCursor: sorted.length > PAGE_SIZE ? items[items.length - 1].createdAt : null };
}

const requireAuth = <T>(): Result<T> => fail<T>("UNAUTHENTICATED");

// ---------------------------------------------------------------------------
// 8.1 Reading
// ---------------------------------------------------------------------------

const listPoisInView: Implementation["listPoisInView"] = async (params) => {
  await delay();
  const b = boundsSchema.safeParse(params.bounds);
  if (!b.success) return failWith(validationError(b.error));
  if (params.category !== undefined && !categorySchema.safeParse(params.category).success) return fail("VALIDATION");
  const loc = params.userLocation;
  if (loc !== undefined && !latLngSchema.safeParse(loc).success) return fail("VALIDATION");
  const q = params.search?.trim().toLowerCase() ?? "";
  const boxes = splitBounds(b.data);

  const items: (PoiSummary & { createdAt: string })[] = db.pois
    .filter((p) => boxes.some((x) => p.lat >= x.south && p.lat <= x.north && p.lng >= x.west && p.lng <= x.east))
    .filter((p) => !q || p.name.toLowerCase().includes(q))
    .filter((p) => !params.category || p.category === params.category)
    .map((p) => {
      const { cover, count } = coverAndCount(p.id);
      return {
        id: p.id,
        name: p.name,
        category: p.category,
        location: { lat: p.lat, lng: p.lng },
        coverPhotoPath: cover,
        photoCount: count,
        distanceM: loc ? distanceM(loc, { lat: p.lat, lng: p.lng }) : null,
        createdAt: p.createdAt,
      };
    });
  items.sort((a, z) => (loc ? (a.distanceM ?? 0) - (z.distanceM ?? 0) : byNewest(a, z)));
  return ok(
    items.slice(0, MAX_POIS_IN_VIEW).map((p): PoiSummary => ({
      id: p.id, name: p.name, category: p.category, location: p.location,
      coverPhotoPath: p.coverPhotoPath, photoCount: p.photoCount, distanceM: p.distanceM,
    })),
  );
};

const getPoi: Implementation["getPoi"] = async (id) => {
  await delay();
  const p = db.pois.find((x) => x.id === id);
  if (!p) return fail("NOT_FOUND", "We couldn't find that spot.");
  const creator = db.users.find((u) => u.id === p.createdBy);
  if (!creator) return fail("NOT_FOUND", "We couldn't find that spot.");
  const viewer = me();
  const { cover, count } = coverAndCount(p.id);
  const isCreator = viewer !== null && viewer.id === p.createdBy;
  const othersPosted = db.posts.some((x) => x.poiId === p.id && x.userId !== viewer?.id);
  const detail: PoiDetail = {
    id: p.id,
    name: p.name,
    category: p.category,
    location: { lat: p.lat, lng: p.lng },
    coverPhotoPath: cover,
    photoCount: count,
    distanceM: null,
    description: p.description,
    createdBy: summaryOf(creator),
    createdAt: p.createdAt,
    canEdit: isCreator,
    canDelete: isCreator && !othersPosted,
  };
  return ok(detail);
};

const listPoiPosts: Implementation["listPoiPosts"] = async (poiId, cursor) => {
  await delay();
  if (!db.pois.some((p) => p.id === poiId)) return fail("NOT_FOUND", "We couldn't find that spot.");
  const viewer = me();
  return ok(pageOf(db.posts.filter((p) => p.poiId === poiId).map((p) => postOf(p, viewer)), cursor));
};

const findNearbyPois: Implementation["findNearbyPois"] = async (location, radiusM = DUPLICATE_RADIUS_M) => {
  await delay();
  if (!latLngSchema.safeParse(location).success) return fail("VALIDATION");
  const items: NearbyPoi[] = db.pois
    .map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      location: { lat: p.lat, lng: p.lng },
      distanceM: distanceM(location, { lat: p.lat, lng: p.lng }),
    }))
    .filter((p) => p.distanceM <= radiusM)
    .sort((a, z) => a.distanceM - z.distanceM);
  return ok(items);
};

const getProfile: Implementation["getProfile"] = async (username) => {
  await delay();
  if (!me()) return fail("UNAUTHENTICATED", "Sign in to view profiles.");
  const u = db.users.find((x) => x.username === username.trim().toLowerCase());
  return u ? ok(profileOf(u)) : fail("NOT_FOUND", "We couldn't find that user.");
};

const listUserPosts: Implementation["listUserPosts"] = async (userId, cursor) => {
  await delay();
  const viewer = me();
  if (!viewer) return fail("UNAUTHENTICATED", "Sign in to view profiles.");
  const items: PostWithPoi[] = [];
  for (const p of db.posts.filter((x) => x.userId === userId)) {
    const poi = db.pois.find((x) => x.id === p.poiId);
    if (poi) items.push({ ...postOf(p, viewer), poi: { id: poi.id, name: poi.name, category: poi.category } });
  }
  return ok(pageOf(items, cursor));
};

const isUsernameAvailable: Implementation["isUsernameAvailable"] = async (username) => {
  await delay();
  loadStoredUsers();
  const u = usernameSchema.safeParse(username);
  if (!u.success) return failWith(validationError(u.error));
  return ok(!db.users.some((x) => x.username === u.data));
};

const photoUrl: Implementation["photoUrl"] = (path, bucket = "photos") => {
  const local = blobUrls.get(`${bucket}:${path}`);
  if (local) return local;
  // mock/avatar/{n}
  const avatar = path.match(/^mock\/avatar\/(.+)$/);
  if (avatar) return `https://picsum.photos/seed/snapmap-avatar-${encodeURIComponent(avatar[1])}/200/200`;
  // mock/{seed}/{w}x{h}.webp
  const m = path.match(/^mock\/([^/]+)\/(\d+)x(\d+)\.webp$/);
  if (m) return `https://picsum.photos/seed/${encodeURIComponent(m[1])}/${m[2]}/${m[3]}`;
  return `https://picsum.photos/seed/${encodeURIComponent(path)}/800/600`;
};

// ---------------------------------------------------------------------------
// 8.2 Auth
// ---------------------------------------------------------------------------

const signUp: Implementation["signUp"] = async (input) => {
  await delay();
  loadStoredUsers();
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return failWith(validationError(parsed.error));
  const { email, password, username, displayName } = parsed.data;
  if (db.users.some((u) => u.username === username)) return fail("USERNAME_TAKEN");
  if (db.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) return fail("EMAIL_TAKEN");
  const user: MockUser = {
    id: newId(),
    email,
    password,
    username,
    displayName,
    bio: null,
    avatarPath: null,
    createdAt: nowIso(),
  };
  db.users.push(user);
  saveUsers();
  writeSession(user.id);
  emitAuthChange();
  return ok(profileOf(user));
};

const signIn: Implementation["signIn"] = async (input) => {
  await delay();
  loadStoredUsers();
  const email = input.email.trim().toLowerCase();
  // Work package: any email signs in with "password123". An unknown email gets a new mock user.
  let who = db.users.find((u) => u.email.toLowerCase() === email);
  const valid = who ? input.password === who.password || input.password === MOCK_PASSWORD : input.password === MOCK_PASSWORD;
  if (!valid || !email) return fail("INVALID_CREDENTIALS");
  if (!who) {
    let base = (email.split("@")[0] ?? "").toLowerCase().replace(/[^a-z0-9_]/g, "_").slice(0, 16);
    if (base.length < 3) base = `user_${base}`;
    let username = base;
    for (let n = 2; db.users.some((u) => u.username === username); n++) username = `${base}${n}`;
    who = { id: newId(), email, password: MOCK_PASSWORD, username, displayName: base, bio: null, avatarPath: null, createdAt: nowIso() };
    db.users.push(who);
    saveUsers();
  }
  writeSession(who.id);
  emitAuthChange();
  return ok(profileOf(who));
};

const signOut: Implementation["signOut"] = async () => {
  await delay();
  writeSession(null);
  emitAuthChange();
  return okVoid();
};

// ---------------------------------------------------------------------------
// 8.3 Writing
// ---------------------------------------------------------------------------

const createPoi: Implementation["createPoi"] = async (input) => {
  await delay();
  const user = me();
  if (!user) return requireAuth();
  const parsed = createPoiSchema.safeParse(input);
  if (!parsed.success) return failWith(validationError(parsed.error));
  const poi: MockPoi = {
    id: newId(),
    name: parsed.data.name,
    description: emptyToNull(parsed.data.description),
    category: parsed.data.category as Category,
    lat: parsed.data.location.lat,
    lng: parsed.data.location.lng,
    createdBy: user.id,
    createdAt: nowIso(),
  };
  db.pois.push(poi);
  return ok({ id: poi.id });
};

const updatePoi: Implementation["updatePoi"] = async (id, patch) => {
  await delay();
  const user = me();
  if (!user) return requireAuth();
  const parsed = updatePoiSchema.safeParse(patch);
  if (!parsed.success) return failWith(validationError(parsed.error));
  const poi = db.pois.find((p) => p.id === id);
  if (!poi) return fail("NOT_FOUND", "We couldn't find that spot.");
  if (poi.createdBy !== user.id) return fail("FORBIDDEN", "Only the person who created this spot can change it.");
  if (parsed.data.name !== undefined) poi.name = parsed.data.name;
  if (parsed.data.description !== undefined) poi.description = emptyToNull(parsed.data.description);
  if (parsed.data.category !== undefined) poi.category = parsed.data.category;
  return okVoid();
};

function removePostData(postId: string) {
  for (const ph of db.photos.filter((x) => x.postId === postId)) {
    const key = `photos:${ph.path}`;
    const url = blobUrls.get(key);
    if (url) URL.revokeObjectURL(url);
    blobUrls.delete(key);
  }
  db.photos = db.photos.filter((x) => x.postId !== postId);
  db.posts = db.posts.filter((x) => x.id !== postId);
}

const deletePoi: Implementation["deletePoi"] = async (id) => {
  await delay();
  const user = me();
  if (!user) return requireAuth();
  const poi = db.pois.find((p) => p.id === id);
  if (!poi) return fail("NOT_FOUND", "We couldn't find that spot.");
  if (poi.createdBy !== user.id) return fail("FORBIDDEN", "Only the person who created this spot can change it.");
  if (db.posts.some((p) => p.poiId === id && p.userId !== user.id)) return fail("POI_HAS_OTHER_POSTS");
  for (const p of db.posts.filter((x) => x.poiId === id)) removePostData(p.id);
  db.pois = db.pois.filter((p) => p.id !== id);
  return okVoid();
};

const createPost: Implementation["createPost"] = async (input, onProgress) => {
  await delay();
  const user = me();
  if (!user) return requireAuth();
  if (!uuidSchema.safeParse(input.poiId).success || !db.pois.some((p) => p.id === input.poiId)) {
    return fail("NOT_FOUND", "We couldn't find that spot. It may have been deleted.");
  }
  const photoErr = checkPhotos(input.photos);
  if (photoErr) return failWith(photoErr);
  const cap = captionSchema.safeParse(input.caption ?? "");
  if (!cap.success) return failWith(validationError(cap.error));

  const postId = newId();
  const total = input.photos.length;
  onProgress?.(0, total);
  const newPhotos: MockPhoto[] = [];
  for (let i = 0; i < total; i++) {
    await new Promise((r) => setTimeout(r, 150 + Math.random() * 150));
    const path = `${user.id}/${postId}/${i}.webp`;
    blobUrls.set(`photos:${path}`, URL.createObjectURL(input.photos[i].blob));
    newPhotos.push({ postId, path, width: input.photos[i].width, height: input.photos[i].height, position: i });
    onProgress?.(i + 1, total);
  }
  db.posts.push({ id: postId, poiId: input.poiId, userId: user.id, caption: emptyToNull(cap.data), createdAt: nowIso() });
  db.photos.push(...newPhotos);
  return ok({ id: postId });
};

const updatePost: Implementation["updatePost"] = async (id, patch) => {
  await delay();
  const user = me();
  if (!user) return requireAuth();
  const cap = captionSchema.nullable().safeParse(patch.caption);
  if (!cap.success) return failWith(validationError(cap.error));
  const post = db.posts.find((p) => p.id === id);
  if (!post) return fail("NOT_FOUND", "We couldn't find that post.");
  if (post.userId !== user.id) return fail("FORBIDDEN", "You can only change your own posts.");
  post.caption = emptyToNull(cap.data);
  return okVoid();
};

const deletePost: Implementation["deletePost"] = async (id) => {
  await delay();
  const user = me();
  if (!user) return requireAuth();
  const post = db.posts.find((p) => p.id === id);
  if (!post) return fail("NOT_FOUND", "We couldn't find that post.");
  if (post.userId !== user.id) return fail("FORBIDDEN", "You can only change your own posts.");
  removePostData(id);
  return okVoid();
};

const updateProfile: Implementation["updateProfile"] = async (patch) => {
  await delay();
  const user = me();
  if (!user) return requireAuth();
  const parsed = updateProfileSchema.safeParse(patch);
  if (!parsed.success) return failWith(validationError(parsed.error));
  const { username, displayName, bio } = parsed.data;
  if (username !== undefined && username !== user.username && db.users.some((u) => u.username === username)) {
    return fail("USERNAME_TAKEN");
  }
  if (username !== undefined) user.username = username;
  if (displayName !== undefined) user.displayName = displayName;
  if (bio !== undefined) user.bio = emptyToNull(bio);
  saveUsers();
  emitAuthChange();
  return ok(profileOf(user));
};

const uploadAvatar: Implementation["uploadAvatar"] = async (photo) => {
  await delay();
  const user = me();
  if (!user) return requireAuth();
  const photoErr = checkPhotos([photo], 1);
  if (photoErr) return failWith(photoErr);
  const avatarPath = `${user.id}/avatar-${Date.now()}.webp`;
  blobUrls.set(`avatars:${avatarPath}`, URL.createObjectURL(photo.blob));
  user.avatarPath = avatarPath;
  // Blob URLs don't survive a reload, so the stored copy keeps a placeholder instead.
  try {
    const stored = db.users.map((u) => (u.id === user.id ? { ...u, avatarPath: `mock/avatar/${u.username}` } : u));
    window.localStorage.setItem(USERS_KEY, JSON.stringify(stored));
  } catch {
    // ignore
  }
  emitAuthChange();
  return ok({ avatarPath });
};

// ---------------------------------------------------------------------------
// Session helpers for useCurrentUser
// ---------------------------------------------------------------------------

const getCurrentUser: Implementation["getCurrentUser"] = async () => {
  const user = me();
  return ok(user ? profileOf(user) : null);
};

const onAuthChange: Implementation["onAuthChange"] = (cb) => subscribeAuthChange(cb);

export const mockApi: Implementation = {
  listPoisInView, getPoi, listPoiPosts, findNearbyPois, getProfile, listUserPosts, isUsernameAvailable, photoUrl,
  signUp, signIn, signOut,
  createPoi, updatePoi, deletePoi, createPost, updatePost, deletePost, updateProfile, uploadAvatar,
  getCurrentUser, onAuthChange,
};
