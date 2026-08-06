import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";

export default auth(function middleware(req) {
  const token = req.auth;
  const path = req.nextUrl.pathname;
  const role = token?.user?.role as string | undefined;
  const status = token?.user?.status as string | undefined;

  // Super Admin bypasses all
  if (role === "SUPER_ADMIN" && status === "ACTIVE") return NextResponse.next();

  // Pending users → only allow /request-sent
  if (status === "PENDING") {
    if (path === "/request-sent") return NextResponse.next();
    return NextResponse.redirect(new URL("/request-sent", req.url));
  }

  // Rejected users → force logout to login with error
  if (status === "REJECTED") {
    const url = new URL("/login", req.url);
    url.searchParams.set("error", "Account rejected");
    return NextResponse.redirect(url);
  }

  // Active ADMIN → allow dashboard, block permissions
  if (role === "ADMIN" && status === "ACTIVE") {
    if (path.startsWith("/dashboard/permissions")) {
      return NextResponse.redirect(new URL("/dashboard", req.url));
    }
    return NextResponse.next();
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/request-sent",
    "/request-access",
  ],
};