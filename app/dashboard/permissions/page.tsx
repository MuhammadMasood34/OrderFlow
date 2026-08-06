import { getPendingAdmins, getAllAdmins } from "@/lib/actions/auth";
import { getCurrentAdmin, isSuperAdmin } from "@/lib/session";
import { redirect } from "next/navigation";
import { PermissionsContent } from "@/components/dashboard/PermissionsContent";

async function checkSuperAdmin() {
  const admin = await getCurrentAdmin();
  if (!isSuperAdmin(admin)) redirect("/dashboard");
}

export default async function PermissionsPage() {
  await checkSuperAdmin();
  const [pending, all] = await Promise.all([getPendingAdmins(), getAllAdmins()]);

  return <PermissionsContent pending={pending} all={all} />;
}