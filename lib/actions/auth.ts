"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { signIn, signOut } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { signInSchema, requestAdminAccessSchema } from "@/lib/validations/admin";
import { getCurrentAdmin } from "@/lib/session";
import { revalidatePath } from "next/cache";

export interface AuthActionState {
  error?: string;
  fieldErrors?: Record<string, string>;
}

export async function signInWithCredentialsAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[issue.path[0] as string] = issue.message;
    return { fieldErrors };
  }

  try {
    await signIn("credentials", { ...parsed.data, redirectTo: "/dashboard" });
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: "Invalid email or password." };
    }
    throw error;
  }

  return {};
}

export async function signInWithGoogle() {
  await signIn("google", { redirectTo: "/dashboard" });
}

export async function signOutAdmin() {
  await signOut({ redirectTo: "/login" });
}

// Public: anyone can request admin access
export async function requestAdminAccess(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = requestAdminAccessSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[issue.path[0] as string] = issue.message;
    return { fieldErrors };
  }

  const { name, email, password } = parsed.data;

  const existing = await prisma.admin.findUnique({ where: { email } });
  if (existing) {
    return { error: "An account with this email already exists." };
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const createData: {
    name: string;
    email: string;
    passwordHash: string;
    role: "ADMIN";
    status: "PENDING";
    googleId?: never;
  } = { name, email, passwordHash, role: "ADMIN", status: "PENDING" };
  await prisma.admin.create({ data: createData });

  return { error: "Request submitted. Awaiting approval." };
}

// Super Admin only
export async function getPendingAdmins() {
  const me = await getCurrentAdmin();
  if (!me || me.role !== "SUPER_ADMIN") return [];

  return prisma.admin.findMany({
    where: { status: "PENDING" },
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, email: true, createdAt: true },
  });
}

export async function getAllAdmins() {
  const me = await getCurrentAdmin();
  if (!me || me.role !== "SUPER_ADMIN") return [];

  return prisma.admin.findMany({
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, email: true, role: true, status: true, createdAt: true },
  });
}

export async function approveAdmin(adminId: string) {
  const me = await getCurrentAdmin();
  if (!me || me.role !== "SUPER_ADMIN") return { error: "Forbidden" };
  if (me.id === adminId) return { error: "Cannot modify yourself" };

  await prisma.admin.update({
    where: { id: adminId },
    data: { status: "ACTIVE" },
  });
  revalidatePath("/dashboard/permissions");
  return {};
}

export async function rejectAdmin(adminId: string) {
  const me = await getCurrentAdmin();
  if (!me || me.role !== "SUPER_ADMIN") return { error: "Forbidden" };
  if (me.id === adminId) return { error: "Cannot modify yourself" };

  await prisma.admin.update({
    where: { id: adminId },
    data: { status: "REJECTED" },
  });
  revalidatePath("/dashboard/permissions");
  return {};
}

export async function revokeAdmin(adminId: string) {
  const me = await getCurrentAdmin();
  if (!me || me.role !== "SUPER_ADMIN") return { error: "Forbidden" };
  if (me.id === adminId) return { error: "Cannot modify yourself" };

  await prisma.admin.update({
    where: { id: adminId },
    data: { status: "REJECTED" },
  });
  revalidatePath("/dashboard/permissions");
  return {};
}