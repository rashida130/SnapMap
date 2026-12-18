// NEXT_PUBLIC_* values are inlined at build time, so these are constants in the bundle.
export const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS === "true";
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

/** Name of the cookie the mock API sets on sign-in, so proxy.ts can guard routes in mock mode. */
export const MOCK_SESSION_COOKIE = "snapmap-mock-user";
