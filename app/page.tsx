import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/session";

export default async function Home() {
  const admin = await getCurrentAdmin();
  if (admin) redirect("/dashboard");
  redirect("/login");
}
