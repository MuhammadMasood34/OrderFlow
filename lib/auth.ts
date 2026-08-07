import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { signInSchema } from "@/lib/validations/admin";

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

interface CustomJWT {
  adminId?: string;
  role?: string;
  status?: string;
  orderFlowId?: string;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  // PrismaAdapter REMOVED - not compatible with custom Admin model + JWT sessions
  session: { strategy: "jwt" },
  trustHost: true,
  pages: {
    signIn: "/login",
  },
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
  callbacks: {
    async jwt({ token, user, account }) {
      const customToken = token as CustomJWT;

      if (user && account?.provider === "credentials") {
        customToken.adminId = user.id;
        customToken.role = user.role;
        customToken.status = user.status;
        customToken.orderFlowId = user.orderFlowId;
      }

      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        const customToken = token as CustomJWT;
        session.user.id = customToken.adminId as string;
        session.user.role = customToken.role as string;
        session.user.status = customToken.status as string;
        session.user.orderFlowId = customToken.orderFlowId;
      }
      return session;
    },

    async redirect({ url, baseUrl }) {
      // Allow relative URLs
      if (url.startsWith("/")) return `${baseUrl}${url}`;
      // Allow URLs on the same origin
      if (new URL(url).origin === baseUrl) return url;
      // Default to dashboard
      return `${baseUrl}/dashboard`;
    },
  },
});
