import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { BrandPanel } from "@/components/auth/BrandPanel";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { LoginForm } from "@/components/auth/LoginForm";

export default async function LoginPage() {
  const session = await auth();
  if (session) redirect("/dashboard");

  return (
    <div className="flex min-h-screen w-full flex-col lg:flex-row">
      <BrandPanel />

      <div className="flex w-full flex-1 items-center justify-center bg-white px-6 py-12 lg:w-1/2">
        <div className="w-full max-w-sm">
          <h2 className="text-2xl font-bold text-slate-900">Welcome back</h2>
          <p className="mt-1 text-sm text-slate-500">
            Sign in to your admin account to continue.
          </p>

          <div className="mt-8">
            <GoogleButton />
          </div>

          <div className="my-6 flex items-center gap-3">
            <span className="h-px flex-1 bg-slate-200" />
            <span className="text-xs text-slate-400">
              or continue with email
            </span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>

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
