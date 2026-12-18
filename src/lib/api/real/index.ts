// Real implementation (Supabase). Selected when NEXT_PUBLIC_USE_MOCKS is not "true".
import type { Implementation } from "../contract";
import { findNearbyPois, getPoi, getProfile, isUsernameAvailable, listPoiPosts, listPoisInView, listUserPosts, photoUrl } from "./read";
import { getCurrentUser, onAuthChange, signIn, signOut, signUp } from "./auth";
import { createPoi, createPost, deletePoi, deletePost, updatePoi, updatePost, updateProfile, uploadAvatar } from "./write";

export const realApi: Implementation = {
  listPoisInView, getPoi, listPoiPosts, findNearbyPois, getProfile, listUserPosts, isUsernameAvailable, photoUrl,
  signUp, signIn, signOut,
  createPoi, updatePoi, deletePoi, createPost, updatePost, deletePost, updateProfile, uploadAvatar,
  getCurrentUser, onAuthChange,
};
