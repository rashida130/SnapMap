// Session refresh + route guards — Snapmap Shared Contract, Section 9.1.
//
// Next.js 16: this file is `proxy.ts` exporting `proxy` (not middleware.ts).
// Because the project uses the src/ folder, Next.js only picks it up at
// src/proxy.ts (next to src/app), not at the repository root.
import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS === "true";
const MOCK_SESSION_COOKIE = "snapmap-mock-user";

const isMemberOnly = (path: string) =>
  path.startsWith("/u/") || path === "/profile" || path.startsWith("/profile/");
const isGuestOnly = (path: string) =>
  path === "/login" || path.startsWith("/login/") || path === "/signup" || path.startsWith("/signup/");

/** Redirect while keeping any refreshed auth cookies. */
function redirectWithCookies(target: URL, from: NextResponse): NextResponse {
  const res = NextResponse.redirect(target);
  from.cookies.getAll().forEach((c) => res.cookies.set(c));
  return res;
}

export async function proxy(request: NextRequest) {
  let response: NextResponse;
  let signedIn: boolean;

  if (USE_MOCKS) {
    response = NextResponse.next({ request });
    signedIn = Boolean(request.cookies.get(MOCK_SESSION_COOKIE)?.value);
  } else {
    const session = await updateSession(request);
    response = session.response;
    signedIn = session.userId !== null;
  }

  const { pathname, search } = request.nextUrl;

  if (!signedIn && isMemberOnly(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return redirectWithCookies(url, response);
  }

  if (signedIn && isGuestOnly(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return redirectWithCookies(url, response);
  }

  return response;
}

export const config = {
  matcher: [
    // Everything except static files, images and metadata files.
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico)$).*)",
  ],
};
