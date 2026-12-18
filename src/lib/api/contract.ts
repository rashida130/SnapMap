// The data-layer surface — Snapmap Shared Contract, Section 8.
// Both the real implementation (./real) and the mock (./mock) must satisfy
// `DataApi`, so TypeScript guarantees they have identical signatures.
import type {
  Bounds, Category, LatLng, NearbyPoi, Page, PoiDetail, PoiSummary, Post,
  PostWithPoi, PreparedPhoto, Profile, Result,
} from "../types";

export type PhotoBucket = "photos" | "avatars";

export type DataApi = {
  // 8.1 Reading
  listPoisInView(params: {
    bounds: Bounds; search?: string; category?: Category; userLocation?: LatLng;
  }): Promise<Result<PoiSummary[]>>;
  getPoi(id: string): Promise<Result<PoiDetail>>;
  listPoiPosts(poiId: string, cursor?: string): Promise<Result<Page<Post>>>;
  findNearbyPois(location: LatLng, radiusM?: number): Promise<Result<NearbyPoi[]>>;
  getProfile(username: string): Promise<Result<Profile>>;
  listUserPosts(userId: string, cursor?: string): Promise<Result<Page<PostWithPoi>>>;
  isUsernameAvailable(username: string): Promise<Result<boolean>>;
  photoUrl(path: string, bucket?: PhotoBucket): string;

  // 8.2 Auth
  signUp(input: { email: string; password: string; username: string; displayName: string }): Promise<Result<Profile>>;
  signIn(input: { email: string; password: string }): Promise<Result<Profile>>;
  signOut(): Promise<Result<void>>;

  // 8.3 Writing
  createPoi(input: { name: string; description?: string; category: Category; location: LatLng }): Promise<Result<{ id: string }>>;
  updatePoi(id: string, patch: { name?: string; description?: string | null; category?: Category }): Promise<Result<void>>;
  deletePoi(id: string): Promise<Result<void>>;
  createPost(
    input: { poiId: string; caption?: string; photos: PreparedPhoto[] },
    onProgress?: (uploaded: number, total: number) => void,
  ): Promise<Result<{ id: string }>>;
  updatePost(id: string, patch: { caption: string | null }): Promise<Result<void>>;
  deletePost(id: string): Promise<Result<void>>;
  updateProfile(patch: { username?: string; displayName?: string; bio?: string | null }): Promise<Result<Profile>>;
  uploadAvatar(photo: PreparedPhoto): Promise<Result<{ avatarPath: string }>>;
};

/**
 * Internal (P1 only): what `useCurrentUser` needs. Not part of the public
 * contract, so it is not re-exported from `@/lib/api`.
 */
export type SessionApi = {
  /** The signed-in user's profile, or null for guests. */
  getCurrentUser(): Promise<Result<Profile | null>>;
  /** Calls `cb` after sign-in, sign-out or a profile change. Returns an unsubscribe function. */
  onAuthChange(cb: () => void): () => void;
};

export type Implementation = DataApi & SessionApi;
