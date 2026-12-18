// Helpers for building contract `Result`s with friendly messages.
import type { AppError, ErrorCode, Result } from "../types";

export const DEFAULT_MESSAGES: Record<ErrorCode, string> = {
  UNAUTHENTICATED: "Please sign in to do that.",
  FORBIDDEN: "You don't have permission to do that.",
  NOT_FOUND: "We couldn't find that. It may have been deleted.",
  VALIDATION: "Some of the details aren't valid. Please check and try again.",
  USERNAME_TAKEN: "That username is already taken.",
  EMAIL_TAKEN: "An account with that email already exists.",
  INVALID_CREDENTIALS: "Wrong email or password.",
  POI_HAS_OTHER_POSTS: "You can't delete this spot because other people have posted photos here.",
  TOO_MANY_PHOTOS: "You can add up to 10 photos per post.",
  PHOTO_TOO_LARGE: "One of the photos is larger than 500 KB.",
  UPLOAD_FAILED: "The upload failed. Nothing was saved, please try again.",
  NETWORK: "Can't reach the server. Check your connection and try again.",
  UNKNOWN: "Something went wrong. Please try again.",
};

export function ok<T>(data: T): Result<T> {
  return { ok: true, data };
}

export function okVoid(): Result<void> {
  return { ok: true, data: undefined };
}

export function fail<T = never>(code: ErrorCode, message?: string): Result<T> {
  return { ok: false, error: { code, message: message ?? DEFAULT_MESSAGES[code] } };
}

export function failWith<T = never>(error: AppError): Result<T> {
  return { ok: false, error };
}

/** True when an unknown thrown value looks like a dropped connection. */
export function isNetworkError(e: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  const name = e instanceof Error ? e.name : "";
  const msg = e instanceof Error ? e.message : String(e ?? "");
  return (
    name === "AuthRetryableFetchError" ||
    name === "StorageUnknownError" && /fetch/i.test(msg) ||
    /failed to fetch|networkerror|network request failed|load failed|fetch failed/i.test(msg)
  );
}
