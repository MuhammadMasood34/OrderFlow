import { redirect } from "next/navigation";
import Link from "next/link";
import { BrandPanel } from "@/components/auth/BrandPanel";
import { LoginForm } from "@/components/auth/LoginForm";
import { getCurrentAdmin } from "@/lib/session";

export default async function LoginPage() {
  // Use getCurrentAdmin() instead of auth() to verify the admin
  // actually exists in the DB. A stale JWT (deleted admin) won't
  // trigger a redirect to /dashboard, breaking the redirect loop.
  const admin = await getCurrentAdmin();
  if (admin) redirect("/dashboard");

  return (
    <div className="flex min-h-screen w-full flex-col lg:flex-row">
      <BrandPanel />

      <div className="flex w-full flex-1 items-center justify-center bg-white px-6 py-12 lg:w-1/2">
        <div className="w-full max-w-sm">
          <h2 className="text-2xl font-bold text-slate-900">Welcome back</h2>
          <p className="mt-1 text-sm text-slate-500">
            Sign in to your admin account to continue.
          </p>

          <LoginForm />

          <p className="mt-6 text-center text-sm text-slate-500">
            Don&apos;t have access?{" "}
            <Link
              href="/request-access"
              className="font-medium text-blue-600 hover:text-blue-700"
            >
              Request access
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
