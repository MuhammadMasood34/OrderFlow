import { getCurrentAdmin } from "@/lib/session";
import { signOut } from "@/lib/auth";
import { DashboardShell } from "@/components/layout/DashboardShell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await getCurrentAdmin();

  // If no admin record found in DB (stale JWT / deleted admin),
  // sign out to destroy the invalid cookie, then redirect to login.
  // A plain redirect("/login") would loop because /login sees the
  // valid JWT and redirects right back to /dashboard.
  if (!admin) {
    await signOut({ redirectTo: "/login?clear=1" });
    return null; // signOut() throws a redirect — unreachable, but satisfies TypeScript
  }

  return (
    <DashboardShell
      adminName={admin.name}
      adminImage={admin.image ?? null}
      adminRole={admin.role}
      adminStatus={admin.status}
      orderFlowName={admin.orderFlowName ?? undefined}
    >
      {children}
    </DashboardShell>
  );
}
