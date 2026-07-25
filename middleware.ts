import { NextResponse } from "next/server";

export default function middleware(req: Request) {
  const requestHeaders = new Headers(req.headers);
  const cookie = requestHeaders.get("cookie") || "";
  const hasSession =
    cookie.includes("next-auth.session-token") || cookie.includes("__session");

  const url = new URL(req.url);
  const isDashboardRoute = url.pathname.startsWith("/dashboard");

  if (isDashboardRoute && !hasSession) {
    return NextResponse.redirect(new URL("/login", url));
  }
}

export const config = {
  matcher: ["/dashboard/:path*"],
};
