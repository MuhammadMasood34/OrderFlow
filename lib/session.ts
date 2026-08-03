import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function getCurrentAdmin() {
  const session = await auth();
  if (!session?.user?.id) return null;

  const admin = await prisma.admin.findUnique({
    where: { id: session.user.id },
  });

  return admin;
}
