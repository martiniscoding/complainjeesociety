import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

/**
 * Gate for everything admin — Next.js 16 calls this file `proxy`; it is the
 * middleware layer. The login and logout endpoints stay open; every other
 * /admin page and /api/admin/* route needs a valid session cookie.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const isLoginPage = pathname === "/admin/login";
  const isAuthEndpoint =
    pathname === "/api/admin/login" || pathname === "/api/admin/logout";

  if (isAuthEndpoint) return NextResponse.next();

  const signedIn = await verifySessionToken(
    request.cookies.get(SESSION_COOKIE)?.value,
  );

  if (isLoginPage) {
    if (signedIn) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
    return NextResponse.next();
  }

  if (signedIn) return NextResponse.next();

  if (pathname.startsWith("/api/admin")) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const loginUrl = new URL("/admin/login", request.url);
  const from = `${pathname}${search}`;
  if (from !== "/admin") loginUrl.searchParams.set("from", from);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
