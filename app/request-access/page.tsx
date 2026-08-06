import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { BrandPanel } from "@/components/auth/BrandPanel";
import { RequestAccessForm } from "@/components/auth/RequestAccessForm";

export default async function RequestAccessPage() {
  const session = await auth();
  if (session) redirect("/dashboard");

  return (
    <div className="flex min-h-screen w-full flex-col lg:flex-row">
      <BrandPanel />

      <div className="flex w-full flex-1 items-center justify-center bg-white px-6 py-12 lg:w-1/2">
        <div className="w-full max-w-sm">
          <h2 className="text-2xl font-bold text-slate-900">Request Admin Access</h2>
          <p className="mt-1 text-sm text-slate-500">
            Submit your details. A Super Admin will review and approve your request.
          </p>

          <div className="mt-8">
            <RequestAccessForm />
          </div>
        </div>
      </div>
    </div>
  );
}