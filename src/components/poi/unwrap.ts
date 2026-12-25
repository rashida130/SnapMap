import type { Result } from "@/lib/types";

/** Turns a failed Result into a thrown Error (message is already user-friendly) for TanStack Query. */
export function unwrap<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.data;
}
