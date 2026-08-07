import type { NextAuthConfig } from "next-auth";

export const authConfig = {
  providers: [], // Empty array for Edge runtime, overridden in auth.ts
  pages: {
    signIn: "/login",
  },
  callbacks: {
    async jwt({ token, user, account }) {
      if (user && account?.provider === "credentials") {
        token.adminId = user.id;
        token.role = (user as any).role;
        token.status = (user as any).status;
        token.orderFlowId = (user as any).orderFlowId;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.adminId as string;
        (session.user as any).role = token.role as string;
        (session.user as any).status = token.status as string;
        (session.user as any).orderFlowId = token.orderFlowId as string;
      }
      return session;
    },
    async redirect({ url, baseUrl }) {
      if (url.startsWith("/")) return `${baseUrl}${url}`;
      if (new URL(url).origin === baseUrl) return url;
      return `${baseUrl}/dashboard`;
    },
  },
} satisfies NextAuthConfig;
