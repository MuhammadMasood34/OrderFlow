import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/session";
import { DashboardShell } from "@/components/layout/DashboardShell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/login");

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
