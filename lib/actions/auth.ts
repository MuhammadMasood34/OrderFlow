"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { signIn, signOut } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { signUpSchema, signInSchema } from "@/lib/validations/admin";

export interface AuthActionState {
  error?: string;
  fieldErrors?: Record<string, string>;
  /** above equivalent to below
   * type FielErrors = {
   *  [fieldName: string] : string;
   * the above key syntax represents any dynamic keys means
   * it will be filled accordingly at compile time
   * }
   */
}

export async function signUpWithCredentials(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = signUpSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[issue.path[0] as string] = issue.message;
    }
    /**
     * the above is giving below output
     * 
     * fieldErrors = {
          email: "Invalid email",      // ← key: "email"
          password: "Too short",       // ← key: "password"
          address: "Required"          // ← key: "address"
        }
     */
    return { fieldErrors };
  }

  const { name, email, password } = parsed.data;
  const existing = await prisma.admin.findUnique({ where: { email } });

  if (existing?.passwordHash) {
    return { error: "An account with this email already exists." };
  }

  const passwordHash = await bcrypt.hash(password, 10);

  if (existing) {
    await prisma.admin.update({
      where: { email },
      data: { passwordHash, name },
    });
  } else {
    await prisma.admin.create({
      data: { email, name, passwordHash },
    });
  }

  try {
    await signIn("credentials", { email, password, redirectTo: "/dashboard" });
  } catch (error) {
    if (error instanceof AuthError)
      return { error: "Something went wrong. Please try logging in." };
    throw error;
  }

  return {};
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
    for (const issue of parsed.error.issues) {
      fieldErrors[issue.path[0] as string] = issue.message;
    }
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
