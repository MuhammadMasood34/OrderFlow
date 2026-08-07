import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { signInSchema } from "@/lib/validations/admin";
import { authConfig } from "@/lib/auth.config";

declare module "next-auth" {
  interface User {
    role?: string;
    status?: string;
    orderFlowId?: string;
  }
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
      role?: string;
      status?: string;
      orderFlowId?: string;
    };
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  session: { strategy: "jwt" },
  trustHost: true,
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = signInSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const admin = await prisma.admin.findUnique({
          where: { email: parsed.data.email },
        });

        if (!admin || !admin.passwordHash) return null;

        if (admin.status !== "ACTIVE") {
          return null;
        }

        const isValid = await bcrypt.compare(
          parsed.data.password,
          admin.passwordHash,
        );
        if (!isValid) return null;

        return {
          id: admin.id,
          email: admin.email,
          name: admin.name,
          image: admin.image,
          role: admin.role,
          status: admin.status,
          orderFlowId: admin.orderFlowId ?? undefined,
        };
      },
    }),
  ],
});
