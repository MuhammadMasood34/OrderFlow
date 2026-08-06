import { getToken } from "next-auth/jwt";
import { NextResponse } from "next/server";

export async function middleware(req: Request) {
  const url = new URL(req.url);
  const path = url.pathname;

  // Allow auth callback routes to pass through (critical for OAuth flow)
  if (path.startsWith("/api/auth")) {
    return NextResponse.next();
  }

  // Allow login and request-access pages without auth
  if (path === "/login" || path === "/request-access") {
    return NextResponse.next();
  }

  // Get token from JWT cookie (works in Edge runtime without Prisma)
  const token = await getToken({
    req,
    secret: process.env.AUTH_SECRET,
  });

  // No session → redirect to login (except for paths already allowed above)
  if (!token) {
    const redirectUrl = new URL("/login", req.url);
    redirectUrl.searchParams.set("callbackUrl", path);
    return NextResponse.redirect(redirectUrl);
  }

  const role = token.role as string | undefined;
  const status = token.status as string | undefined;

  // Super Admin bypasses all
  if (role === "SUPER_ADMIN" && status === "ACTIVE") return NextResponse.next();

  // Pending users → only allow /request-sent
  if (status === "PENDING") {
    if (path === "/request-sent") return NextResponse.next();
    return NextResponse.redirect(new URL("/request-sent", req.url));
  }

  // Rejected users → force logout to login with error
  if (status === "REJECTED") {
    const redirectUrl = new URL("/login", req.url);
    redirectUrl.searchParams.set("error", "Account rejected");
    return NextResponse.redirect(redirectUrl);
  }

  // Active ADMIN → allow dashboard, block permissions
  if (role === "ADMIN" && status === "ACTIVE") {
    if (path.startsWith("/dashboard/permissions")) {
      return NextResponse.redirect(new URL("/dashboard", req.url));
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/request-sent",
    "/request-access",
    "/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\.png$).*)",
  ],
};