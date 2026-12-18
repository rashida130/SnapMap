// Helpers shared by the real (Supabase) implementation.
import { getSupabaseBrowserClient, type TypedSupabaseClient } from "@/lib/supabase/client";
import { STORAGE_BUCKETS } from "@/lib/constants";
import type { AppError, Category, ErrorCode, Photo, Post, ProfileSummary, Result } from "@/lib/types";
import { DEFAULT_MESSAGES, fail, isNetworkError } from "../errors";

export const sb = (): TypedSupabaseClient => getSupabaseBrowserClient();

/** Id of the signed-in user (verified from the JWT), or null for guests. */
export async function currentUserId(): Promise<string | null> {
  const { data, error } = await sb().auth.getClaims();
  if (error || !data) return null;
  const sub = data.claims.sub;
  return typeof sub === "string" && sub ? sub : null;
}

type PgLikeError = { code?: string; message?: string; details?: string | null; hint?: string | null; name?: string };

/**
 * Translates a Supabase/Postgres error into a contract AppError.
 * `overrides` lets a caller choose the code for specific Postgres codes.
 */
export function toAppError(e: unknown, overrides: Partial<Record<string, ErrorCode>> = {}): AppError {
  if (isNetworkError(e)) return { code: "NETWORK", message: DEFAULT_MESSAGES.NETWORK };
  const err = (e ?? {}) as PgLikeError;
  const msg = `${err.message ?? ""} ${err.details ?? ""}`;
  if (isNetworkError(new Error(msg))) return { code: "NETWORK", message: DEFAULT_MESSAGES.NETWORK };

  const pg = err.code ?? "";
  const overridden = overrides[pg];
  if (overridden) return { code: overridden, message: DEFAULT_MESSAGES[overridden] };

  let code: ErrorCode = "UNKNOWN";
  switch (pg) {
    case "42501": // insufficient_privilege / RLS violation
      code = "FORBIDDEN";
      break;
    case "PGRST301": // JWT problems
    case "PGRST302":
      code = "UNAUTHENTICATED";
      break;
    case "23514": // check_violation
    case "22001": // string too long
    case "22023": // invalid parameter
    case "22P02": // invalid text representation (bad uuid, bad enum)
    case "23502": // not null
      code = "VALIDATION";
      break;
    case "23503": // foreign key: the referenced row is gone
    case "PGRST116": // .single() found no row
      code = "NOT_FOUND";
      break;
    case "23505":
      code = /username/i.test(msg) ? "USERNAME_TAKEN" : "VALIDATION";
      break;
  }
  if (process.env.NODE_ENV !== "production") console.warn("[snapmap api]", code, e);
  return { code, message: DEFAULT_MESSAGES[code] };
}

export function failFrom<T = never>(e: unknown, overrides?: Partial<Record<string, ErrorCode>>): Result<T> {
  return { ok: false, error: toAppError(e, overrides) };
}

/** Wraps an implementation so unexpected throws become Results instead of crashes. */
export function safe<A extends unknown[], T>(fn: (...args: A) => Promise<Result<T>>) {
  return async (...args: A): Promise<Result<T>> => {
    try {
      return await fn(...args);
    } catch (e) {
      return failFrom<T>(e);
    }
  };
}

export const requireAuth = <T>(): Result<T> => fail<T>("UNAUTHENTICATED");

// ---------------------------------------------------------------------------
// Row -> contract type mapping (snake_case -> camelCase)
// ---------------------------------------------------------------------------

export type ProfileRow = { id: string; username: string; display_name: string; avatar_path: string | null };
export type PhotoRow = { storage_path: string; width: number; height: number; position: number };
export type PostRow = {
  id: string;
  poi_id: string;
  caption: string | null;
  created_at: string;
  author: ProfileRow | null;
  photos: PhotoRow[] | null;
};

export const PROFILE_SUMMARY_COLUMNS = "id, username, display_name, avatar_path";
export const POST_SELECT =
  "id, poi_id, caption, created_at, author:profiles!posts_user_id_fkey(id, username, display_name, avatar_path), photos:post_photos(storage_path, width, height, position)";

export function toProfileSummary(r: ProfileRow): ProfileSummary {
  return { id: r.id, username: r.username, displayName: r.display_name, avatarPath: r.avatar_path };
}

export function toPhotos(rows: PhotoRow[] | null): Photo[] {
  return (rows ?? [])
    .map((p) => ({ path: p.storage_path, width: p.width, height: p.height, position: p.position }))
    .sort((a, b) => a.position - b.position);
}

const DELETED_USER: ProfileSummary = { id: "", username: "deleted", displayName: "Deleted user", avatarPath: null };

export function toPost(r: PostRow, me: string | null): Post {
  const author = r.author ? toProfileSummary(r.author) : DELETED_USER;
  return {
    id: r.id,
    poiId: r.poi_id,
    caption: r.caption,
    createdAt: r.created_at,
    author,
    photos: toPhotos(r.photos),
    canEdit: me !== null && author.id === me,
  };
}

export const asCategory = (c: string): Category => c as Category;

export function publicUrl(path: string, bucket: "photos" | "avatars" = "photos"): string {
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return `${base}/storage/v1/object/public/${STORAGE_BUCKETS[bucket]}/${encoded}`;
}
