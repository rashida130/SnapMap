// TanStack Query keys — Snapmap Shared Contract, Section 9.2. Use these exact keys.
//
// After this succeeds                      -> invalidate
// createPost / deletePost / updatePost     -> ["pois"], ["poi", poiId], ["user", myId], ["profile"]
// createPoi / updatePoi / deletePoi        -> ["pois"], ["poi", id], ["user", myId]
// updateProfile / uploadAvatar             -> ["me"], ["profile"], ["poi"]
import type { LatLng } from "./types";

export const qk = {
  poisInView: (p: object) => ["pois", "view", p] as const,
  poi:        (id: string) => ["poi", id] as const,
  poiPosts:   (id: string) => ["poi", id, "posts"] as const,
  nearby:     (l: LatLng) => ["pois", "nearby", l] as const,
  profile:    (username: string) => ["profile", username] as const,
  userPosts:  (userId: string) => ["user", userId, "posts"] as const,
  me:         () => ["me"] as const,
};
