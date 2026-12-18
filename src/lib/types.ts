// Shared TypeScript types — Snapmap Shared Contract, Section 6.
// Every package imports these; nobody redefines them.
// Changing this file needs a contract PR approved by all three people.

// 6.1 Core types

export type LatLng = { lat: number; lng: number };
export type Bounds = { north: number; south: number; east: number; west: number };

export type Category =
  | "nature" | "viewpoint" | "cityscape" | "architecture" | "beach_water"
  | "street_art" | "food_cafe" | "night" | "other";

export type ProfileSummary = {
  id: string;              // = auth user id
  username: string;        // lowercase, ^[a-z0-9_]{3,20}$
  displayName: string;     // 1-50 chars
  avatarPath: string | null;
};

export type Profile = ProfileSummary & {
  bio: string | null;      // max 280 chars
  createdAt: string;       // ISO 8601
  postCount: number;
};

export type PoiSummary = {
  id: string;
  name: string;            // 2-80 chars
  category: Category;
  location: LatLng;
  coverPhotoPath: string | null;  // newest photo, or null if no posts
  photoCount: number;
  distanceM: number | null;       // null when user location unknown
};

export type PoiDetail = PoiSummary & {
  description: string | null;     // max 1000 chars
  createdBy: ProfileSummary;
  createdAt: string;
  canEdit: boolean;               // current user created it
  canDelete: boolean;             // created it AND no one else has posted there
};

export type NearbyPoi = Pick<PoiSummary, "id" | "name" | "category" | "location"> & { distanceM: number };

export type Photo = { path: string; width: number; height: number; position: number }; // position 0-9

export type Post = {
  id: string;
  poiId: string;
  caption: string | null;  // max 500 chars
  createdAt: string;
  author: ProfileSummary;
  photos: Photo[];         // sorted by position
  canEdit: boolean;        // current user is the author
};

export type PostWithPoi = Post & { poi: Pick<PoiSummary, "id" | "name" | "category"> };

export type PreparedPhoto = { blob: Blob; width: number; height: number }; // WebP, < 500 KB

export type Page<T> = { items: T[]; nextCursor: string | null }; // cursor = createdAt of last item

// 6.2 Results and errors

export type ErrorCode =
  | "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "VALIDATION"
  | "USERNAME_TAKEN" | "EMAIL_TAKEN" | "INVALID_CREDENTIALS"
  | "POI_HAS_OTHER_POSTS" | "TOO_MANY_PHOTOS" | "PHOTO_TOO_LARGE"
  | "UPLOAD_FAILED" | "NETWORK" | "UNKNOWN";

export type AppError = { code: ErrorCode; message: string }; // message is user-friendly, show it as-is
export type Result<T> = { ok: true; data: T } | { ok: false; error: AppError };
