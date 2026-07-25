import Image from "next/image";
import { getCurrentAdmin } from "@/lib/session";
import { signOutAdmin } from "@/lib/actions/auth";

export default async function DashboardPage() {
  const admin = await getCurrentAdmin();

  return (
    <div className="min-h-screen bg-slate-50 p-8">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          {admin?.image && (
            <Image
              src={admin.image}
              alt={admin.name}
              width={40}
              height={40}
              className="rounded-full"
            />
          )}
          <div>
            <p className="text-sm font-medium text-slate-900">{admin?.name}</p>
            <p className="text-xs text-slate-500">{admin?.email}</p>
          </div>
        </div>

        <form action={signOutAdmin}>
          <button
            type="submit"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Sign out
          </button>
        </form>
      </header>

      <main className="mt-10">
        <h1 className="text-xl font-semibold text-slate-900">Dashboard</h1>
        <p className="mt-1 text-sm text-slate-500">
          Product management, orders, and analytics land here in later RFCs.
        </p>
      </main>
    </div>
  );
}
