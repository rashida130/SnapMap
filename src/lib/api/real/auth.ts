// 8.2 Auth + session helpers — real implementation.
import type { AppError, ErrorCode } from "@/lib/types";
import type { DataApi, SessionApi } from "../contract";
import { DEFAULT_MESSAGES, fail, failWith, isNetworkError, ok, okVoid } from "../errors";
import { emitAuthChange, subscribeAuthChange } from "../auth-events";
import { signInSchema, signUpSchema, validationError } from "../validation";
import { currentUserId, failFrom, safe, sb } from "./shared";
import { loadProfile } from "./read";

type AuthLikeError = { code?: string; message?: string; status?: number; name?: string };

function authError(e: unknown, fallback: ErrorCode = "UNKNOWN"): AppError {
  if (isNetworkError(e)) return { code: "NETWORK", message: DEFAULT_MESSAGES.NETWORK };
  const err = (e ?? {}) as AuthLikeError;
  const code = err.code ?? "";
  const msg = err.message ?? "";
  switch (code) {
    case "invalid_credentials":
      return { code: "INVALID_CREDENTIALS", message: DEFAULT_MESSAGES.INVALID_CREDENTIALS };
    case "email_not_confirmed":
      return { code: "INVALID_CREDENTIALS", message: "Please confirm your email address first." };
    case "user_already_exists":
    case "email_exists":
      return { code: "EMAIL_TAKEN", message: DEFAULT_MESSAGES.EMAIL_TAKEN };
    case "weak_password":
      return { code: "VALIDATION", message: "That password is too weak. Use at least 8 characters." };
    case "email_address_invalid":
    case "validation_failed":
      return { code: "VALIDATION", message: "Please enter a valid email address." };
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return { code: "UNKNOWN", message: "Too many attempts. Please wait a minute and try again." };
    case "unexpected_failure":
      // The profile trigger failed, almost always a username race.
      if (/database error saving new user/i.test(msg)) {
        return { code: "USERNAME_TAKEN", message: DEFAULT_MESSAGES.USERNAME_TAKEN };
      }
  }
  if (/database error saving new user/i.test(msg)) {
    return { code: "USERNAME_TAKEN", message: DEFAULT_MESSAGES.USERNAME_TAKEN };
  }
  if (process.env.NODE_ENV !== "production") console.warn("[snapmap auth]", e);
  return { code: fallback, message: DEFAULT_MESSAGES[fallback] };
}

export const signUp: DataApi["signUp"] = safe(async (input) => {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return failWith(validationError(parsed.error));
  const { email, password, username, displayName } = parsed.data;
  const client = sb();

  const avail = await client.rpc("is_username_available", { name: username });
  if (avail.error) return failFrom(avail.error);
  if (!avail.data) return fail("USERNAME_TAKEN");

  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: { data: { username, display_name: displayName } },
  });
  if (error) return failWith(authError(error));
  if (!data.user) return fail("UNKNOWN");
  if (!data.session) {
    // Happens only if "Confirm email" is still ON in Supabase Auth settings.
    return fail("UNKNOWN", "Your account was created, but email confirmation is switched on. Ask the team to turn it off.");
  }

  const profile = await loadProfile({ id: data.user.id });
  if (!profile) return fail("UNKNOWN");
  emitAuthChange();
  return ok(profile);
});

export const signIn: DataApi["signIn"] = safe(async (input) => {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_CREDENTIALS");
  const { data, error } = await sb().auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) return failWith(authError(error, "INVALID_CREDENTIALS"));
  const profile = await loadProfile({ id: data.user.id });
  if (!profile) return fail("NOT_FOUND", "Your profile is missing. Please contact the team.");
  emitAuthChange();
  return ok(profile);
});

export const signOut: DataApi["signOut"] = safe(async () => {
  const { error } = await sb().auth.signOut();
  if (error) return failWith(authError(error));
  emitAuthChange();
  return okVoid();
});

export const getCurrentUser: SessionApi["getCurrentUser"] = safe(async () => {
  const id = await currentUserId();
  if (!id) return ok(null);
  return ok(await loadProfile({ id }));
});

export const onAuthChange: SessionApi["onAuthChange"] = (cb) => {
  const unsubLocal = subscribeAuthChange(cb);
  const { data } = sb().auth.onAuthStateChange((event) => {
    if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
      // Never call Supabase inside this callback; defer instead.
      setTimeout(cb, 0);
    }
  });
  return () => {
    unsubLocal();
    data.subscription.unsubscribe();
  };
};
