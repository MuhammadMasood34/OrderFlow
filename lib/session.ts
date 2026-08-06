import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export interface SessionAdmin {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  role: "SUPER_ADMIN" | "ADMIN";
  status: "PENDING" | "ACTIVE" | "REJECTED";
  orderFlowId: string | null;
  orderFlowName: string | null;
}

export async function getCurrentAdmin(): Promise<SessionAdmin | null> {
  const session = await auth();
  if (!session?.user?.id) return null;

  const admin = await prisma.admin.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
      role: true,
      status: true,
      orderFlowId: true,
      orderFlow: { select: { name: true } },
    },
  });

  if (!admin) return null;

  return {
    id: admin.id,
    name: admin.name,
    email: admin.email,
    image: admin.image,
    role: admin.role as "SUPER_ADMIN" | "ADMIN",
    status: admin.status as "PENDING" | "ACTIVE" | "REJECTED",
    orderFlowId: admin.orderFlowId,
    orderFlowName: admin.orderFlow?.name ?? null,
  };
}

export function isSuperAdmin(admin: SessionAdmin | null): boolean {
  return admin?.role === "SUPER_ADMIN" && admin?.status === "ACTIVE";
}

export function isActiveAdmin(admin: SessionAdmin | null): boolean {
  return admin?.status === "ACTIVE";
}

export function getOrderFlowId(admin: SessionAdmin | null): string | null {
  return admin?.orderFlowId ?? null;
}