// Snapmap data layer — import everything from "@/lib/api" (Shared Contract, Section 8).
// Picks the mock or the real implementation from NEXT_PUBLIC_USE_MOCKS.
// Both have identical signatures and behaviour; only P1 edits src/lib/api/.
import type { Implementation } from "./contract";
import { USE_MOCKS } from "./env";
import { mockApi } from "./mock";
import { realApi } from "./real";

const api: Implementation = USE_MOCKS ? mockApi : realApi;

// 8.1 Reading
export const listPoisInView = api.listPoisInView;
export const getPoi = api.getPoi;
export const listPoiPosts = api.listPoiPosts;
export const findNearbyPois = api.findNearbyPois;
export const getProfile = api.getProfile;
export const listUserPosts = api.listUserPosts;
export const isUsernameAvailable = api.isUsernameAvailable;
export const photoUrl = api.photoUrl;

// 8.2 Auth
export const signUp = api.signUp;
export const signIn = api.signIn;
export const signOut = api.signOut;

// 8.3 Writing
export const createPoi = api.createPoi;
export const updatePoi = api.updatePoi;
export const deletePoi = api.deletePoi;
export const createPost = api.createPost;
export const updatePost = api.updatePost;
export const deletePost = api.deletePost;
export const updateProfile = api.updateProfile;
export const uploadAvatar = api.uploadAvatar;

/** @internal Used by useCurrentUser only. */
export const sessionApi = { getCurrentUser: api.getCurrentUser, onAuthChange: api.onAuthChange };
