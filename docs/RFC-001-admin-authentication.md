# RFC-001: Admin Authentication (Email + Password and Google Sign-In)

**Author:** Masood
**Status:** Draft
**Created:** July 2026
**Companion:** N/A — this RFC covers both frontend and backend
**Target:** Full-stack Next.js app (`app/`, `prisma/`, `lib/`)

---

## 1. Goal & Motivation

### Goals

- Implement **admin signup and login with email + password**, and offer **Google Sign-In** as an alternative on both the login and signup pages.
- Allow the same admin email to be used with either method — if an admin who signed up with email/password later clicks "Continue with Google" using the same email, **link** the Google identity to their existing account instead of creating a duplicate.
- Protect all `/dashboard/*` routes so only authenticated admins can reach the e-commerce admin dashboard (product management, orders, analytics, etc. from later RFCs).
- Persist the admin session using a secure, httpOnly cookie so Server Actions and Route Handlers can read the current admin on every request.
- Lay the auth foundation (`Admin` model, session helper, `getCurrentAdmin()`) that every later RFC (product CRUD, order management, analytics) will depend on.

### Motivation

This is the **first feature** of the Full-Stack E-commerce Admin Dashboard project (Day 16–17 final project). Every other feature — product CRUD, image uploads, category management, order management, analytics — sits behind the admin login wall. Supporting both email/password and Google keeps the door open for admins who prefer either method, without forcing a Google account on anyone.

---

## 2. Overview

### New Pages

| Screen File              | Route        | Purpose                                                                                         |
| ------------------------ | ------------ | ----------------------------------------------------------------------------------------------- |
| `app/login/page.tsx`     | `/login`     | Email + password login form, plus "Continue with Google"                                        |
| `app/signup/page.tsx`    | `/signup`    | Name + email + password signup form, plus "Continue with Google"                                |
| `app/dashboard/page.tsx` | `/dashboard` | First protected page — placeholder home for the admin dashboard (built out fully in later RFCs) |

### New Route Handlers

| File                                  | Route         | Purpose                                                                                  |
| ------------------------------------- | ------------- | ---------------------------------------------------------------------------------------- |
| `app/api/auth/[...nextauth]/route.ts` | `/api/auth/*` | Auth.js (NextAuth) catch-all handler — Credentials + Google providers, session, sign-out |

### New Server Actions

| File                  | Purpose                                                                                            |
| --------------------- | -------------------------------------------------------------------------------------------------- |
| `lib/actions/auth.ts` | `signUpWithCredentials()`, `signInWithCredentialsAction()`, `signInWithGoogle()`, `signOutAdmin()` |

### New Lib / Config Files

| File             | Purpose                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------- |
| `lib/auth.ts`    | Auth.js config — Credentials provider (bcrypt) + Google provider, Prisma adapter, callbacks |
| `lib/prisma.ts`  | Prisma client singleton (shared by every future RFC)                                        |
| `lib/session.ts` | `getCurrentAdmin()` — reads session on the server, used in Server Components/Actions        |
| `middleware.ts`  | Route protection — redirects unauthenticated requests away from `/dashboard/*`              |

### New Prisma Model

| Model   | Purpose                                                                                                 |
| ------- | ------------------------------------------------------------------------------------------------------- |
| `Admin` | Stores admin identity — `email` (unique), optional `passwordHash`, optional `googleId`, `name`, `image` |

### New Validation Schemas

| File                       | Purpose                                                            |
| -------------------------- | ------------------------------------------------------------------ |
| `lib/validations/admin.ts` | Zod schemas: `signUpSchema`, `signInSchema`, `googleProfileSchema` |

### New Constants

| File                     | Purpose                                                                                 |
| ------------------------ | --------------------------------------------------------------------------------------- |
| `lib/constants/brand.ts` | App name, tagline, and the 3-item feature list shown on the login/signup branding panel |

---

## 3. Architecture Diagrams

### Page / Route Flow

```mermaid
graph TD
    A["/login (page.tsx)"] -->|"Email + password"| B["signInWithCredentialsAction()"]
    A -->|"Continue with Google"| C["signInWithGoogle()"]
    A -->|"No account yet"| D["/signup (page.tsx)"]

    D -->|"Name + email + password"| E["signUpWithCredentials()"]
    D -->|"Continue with Google"| C

    B --> F["Credentials provider: bcrypt.compare()"]
    F -->|"Valid"| G["Session cookie set"]
    F -->|"Invalid"| A

    E --> H["Zod validate + bcrypt.hash() + Prisma create/link"]
    H --> G

    C --> I["Google OAuth Consent Screen"]
    I -->|"Approve"| J["/api/auth/callback/google"]
    J --> K{"Existing Admin with same email?"}
    K -->|"Yes"| L["Link googleId to existing Admin"]
    K -->|"No"| M["Create new Admin (googleId only)"]
    L --> G
    M --> G

    G --> N["Redirect → /dashboard"]

    O["middleware.ts"] -->|"Request to /dashboard/*"| P{"Session cookie valid?"}
    P -->|"Yes"| N
    P -->|"No"| A
```

### Email + Password Signup Sequence

```mermaid
sequenceDiagram
    participant Admin
    participant SignupPage as /signup (page.tsx)
    participant Action as signUpWithCredentials()
    participant DB as MongoDB (Prisma)
    participant AuthJS as Auth.js

    Admin->>SignupPage: Fill name + email + password + confirmPassword
    SignupPage->>Action: submit (Server Action)
    Action->>Action: Zod-validate signUpSchema

    alt Validation fails
        Action-->>SignupPage: { error: field message }
    else Validation passes
        Action->>DB: findUnique({ email })
        alt Email already has a passwordHash
            DB-->>Action: existing Admin (password set)
            Action-->>SignupPage: { error: "Email already in use" }
        else Email exists but Google-only (no passwordHash)
            DB-->>Action: existing Admin (googleId only)
            Action->>Action: bcrypt.hash(password)
            Action->>DB: update Admin — set passwordHash (link accounts)
            Action->>AuthJS: signIn('credentials', { email, password })
            AuthJS-->>Admin: session cookie set → redirect('/dashboard')
        else New email
            Action->>Action: bcrypt.hash(password)
            Action->>DB: create Admin { email, name, passwordHash }
            Action->>AuthJS: signIn('credentials', { email, password })
            AuthJS-->>Admin: session cookie set → redirect('/dashboard')
        end
    end
```

### Email + Password Login Sequence

```mermaid
sequenceDiagram
    participant Admin
    participant LoginPage as /login (page.tsx)
    participant Action as signInWithCredentialsAction()
    participant AuthJS as Auth.js Credentials Provider
    participant DB as MongoDB (Prisma)

    Admin->>LoginPage: Fill email + password
    LoginPage->>Action: submit (Server Action)
    Action->>Action: Zod-validate signInSchema
    Action->>AuthJS: signIn('credentials', { email, password })
    AuthJS->>DB: findUnique({ email })

    alt No admin / no passwordHash set (Google-only account)
        DB-->>AuthJS: null or passwordHash missing
        AuthJS-->>Action: authorize() returns null
        Action-->>LoginPage: { error: "Invalid email or password" }
    else Password matches
        DB-->>AuthJS: Admin record
        AuthJS->>AuthJS: bcrypt.compare(password, passwordHash)
        AuthJS-->>Action: session created
        Action-->>Admin: redirect('/dashboard')
    else Password does not match
        AuthJS-->>Action: authorize() returns null
        Action-->>LoginPage: { error: "Invalid email or password" }
    end
```

### Google Sign-In Sequence (Account Linking by Email)

```mermaid
sequenceDiagram
    participant Admin
    participant Page as /login or /signup
    participant AuthJS as Auth.js Route Handler
    participant Google as Google OAuth
    participant DB as MongoDB (Prisma)

    Admin->>Page: Click "Continue with Google"
    Page->>AuthJS: signInWithGoogle() → signIn('google')
    AuthJS->>Google: redirect to consent screen
    Google-->>Admin: show consent screen
    Admin->>Google: Approve
    Google-->>AuthJS: callback with profile (email, name, image, sub)
    AuthJS->>AuthJS: Zod-validate Google profile payload

    AuthJS->>DB: findUnique({ email: profile.email })

    alt Existing admin with this email (password-based)
        DB-->>AuthJS: Admin record (no googleId yet)
        AuthJS->>DB: update Admin — set googleId (link accounts)
    else Existing admin already linked
        DB-->>AuthJS: Admin record (googleId matches)
    else No admin with this email
        AuthJS->>DB: create Admin { email, name, image, googleId }
    end

    AuthJS->>AuthJS: Sign JWT session token
    AuthJS-->>Page: Set-Cookie (httpOnly session)
    Page->>Admin: redirect('/dashboard')
```

### Protected Route Check (every dashboard request)

```mermaid
sequenceDiagram
    participant Browser
    participant Middleware as middleware.ts
    participant Session as lib/session.ts
    participant Dashboard as /dashboard/page.tsx

    Browser->>Middleware: GET /dashboard
    Middleware->>Session: read + verify session cookie
    alt Valid session
        Session-->>Middleware: admin payload
        Middleware-->>Dashboard: allow request
        Dashboard->>Session: getCurrentAdmin()
        Session-->>Dashboard: { id, name, email, image }
        Dashboard-->>Browser: render dashboard with admin info
    else No / expired session
        Middleware-->>Browser: redirect('/login')
    end
```

---

## 4. Folder Structure

```text
app/
├── login/
│   └── page.tsx                         ← NEW: email/password login + Google button
├── signup/
│   └── page.tsx                         ← NEW: email/password signup + Google button
├── dashboard/
│   └── page.tsx                         ← NEW: protected placeholder home
└── api/
    └── auth/
        └── [...nextauth]/
            └── route.ts                 ← NEW: Auth.js catch-all handler

lib/
├── auth.ts                              ← NEW: Auth.js config (Credentials + Google, adapter, callbacks)
├── prisma.ts                            ← NEW: Prisma client singleton
├── session.ts                           ← NEW: getCurrentAdmin()
├── actions/
│   └── auth.ts                          ← NEW: signUpWithCredentials(), signInWithCredentialsAction(),
│                                            signInWithGoogle(), signOutAdmin()
├── validations/
│   └── admin.ts                         ← NEW: Zod schemas (signUpSchema, signInSchema, googleProfileSchema)
└── constants/
    └── brand.ts                         ← NEW: app name, tagline, feature list for login/signup pages

prisma/
└── schema.prisma                        ← MODIFIED: add Admin model

middleware.ts                            ← NEW: protect /dashboard/*
.env                                     ← MODIFIED: add Google + Auth.js + Mongo env vars
```

---

## 5. Database Schema

### `prisma/schema.prisma`

```prisma
datasource db {
  provider = "mongodb"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

model Admin {
  id           String   @id @default(auto()) @map("_id") @db.ObjectId
  email        String   @unique
  name         String
  passwordHash String?                  // null for accounts created via Google that never set a password
  googleId     String?  @unique          // null for accounts created via email/password that never linked Google
  image        String?                   // Google profile picture URL, if signed in via Google
  role         Role     @default(ADMIN)  // reserved for future multi-role support
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
}

enum Role {
  ADMIN
}
```

> **Design note:** `email` is the single source of truth an account is keyed on. `passwordHash` and `googleId` are both optional and independent — an `Admin` can have one, the other, or both. This is what makes account linking possible: whichever method the admin uses second just fills in the missing field on the same row, rather than creating a second row.

---

## 6. Environment Variables

```
# MongoDB
DATABASE_URL="mongodb+srv://<user>:<password>@<cluster>/ecommerce-admin?retryWrites=true&w=majority"

# Auth.js
AUTH_SECRET="generate-with-npx-auth-secret"
AUTH_URL="http://localhost:3000"

# Google OAuth (from Google Cloud Console → OAuth 2.0 Client)
AUTH_GOOGLE_ID="your-google-client-id.apps.googleusercontent.com"
AUTH_GOOGLE_SECRET="your-google-client-secret"
```

**Google Cloud Console setup (one-time):**

- Authorized redirect URI: `http://localhost:3000/api/auth/callback/google` (and the production URL equivalent)
- OAuth consent screen scopes: `openid`, `email`, `profile` (default — nothing extra needed)

---

## 7. Validation Schemas

### `lib/validations/admin.ts`

```typescript
import { z } from "zod";

export const passwordRules = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(64, "Password must be under 64 characters")
  .regex(/[A-Z]/, "Password must include an uppercase letter")
  .regex(/[a-z]/, "Password must include a lowercase letter")
  .regex(/[0-9]/, "Password must include a number");

export const signUpSchema = z
  .object({
    name: z.string().min(2, "Name must be at least 2 characters"),
    email: z.string().email("Enter a valid email address"),
    password: passwordRules,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type SignUpInput = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export type SignInInput = z.infer<typeof signInSchema>;

export const googleProfileSchema = z.object({
  sub: z.string().min(1), // Google's unique user id → googleId
  email: z.string().email(),
  name: z.string().min(1),
  picture: z.string().url().optional(),
});

export type GoogleProfile = z.infer<typeof googleProfileSchema>;
```

---

## 8. Backend: Auth Configuration

### `lib/prisma.ts`

```typescript
import { PrismaClient } from "@prisma/client";

const globalForPrisma = global as unknown as { prisma: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
```

### `lib/auth.ts`

```typescript
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { googleProfileSchema, signInSchema } from "@/lib/validations/admin";

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers: [
    Google,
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

        // No account, or account was created via Google and never set a password
        if (!admin || !admin.passwordHash) return null;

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
        };
      },
    }),
  ],
  callbacks: {
    // Only runs for the Google provider — Credentials already resolves a real user in authorize()
    async signIn({ user, account, profile }) {
      if (account?.provider !== "google") return true;

      const parsed = googleProfileSchema.safeParse(profile);
      if (!parsed.success) return false; // reject malformed Google payloads

      await prisma.admin.upsert({
        where: { email: parsed.data.email },
        update: {
          // Link Google to an existing email/password account, or refresh profile info
          googleId: parsed.data.sub,
          name: parsed.data.name,
          image: parsed.data.picture,
        },
        create: {
          email: parsed.data.email,
          googleId: parsed.data.sub,
          name: parsed.data.name,
          image: parsed.data.picture,
        },
      });

      return true;
    },

    async jwt({ token, user, account, profile }) {
      // Credentials login — `user` comes straight from authorize()
      if (user && account?.provider === "credentials") {
        token.adminId = user.id;
      }

      // Google login — look up the (possibly just-linked) Admin row by email
      if (account?.provider === "google" && profile?.email) {
        const admin = await prisma.admin.findUnique({
          where: { email: profile.email as string },
        });
        if (admin) {
          token.adminId = admin.id;
          token.role = admin.role;
        }
      }

      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.adminId as string;
        session.user.role = token.role as string;
      }
      return session;
    },
  },
});
```

> **Why account linking is done by email:** Google's OAuth flow doesn't know or care that this admin already has a password-based account — it just returns a verified email. Keying both providers off the same `email` field (rather than treating Google as a fully separate identity) is what lets one admin freely use either "Sign in with Google" or their email + password and land in the same account.

### `app/api/auth/[...nextauth]/route.ts`

```typescript
import { handlers } from "@/lib/auth";

export const { GET, POST } = handlers;
```

### `lib/session.ts`

```typescript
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
```

### `middleware.ts`

```typescript
import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";

export default auth((req) => {
  const isLoggedIn = !!req.auth;
  const isDashboardRoute = req.nextUrl.pathname.startsWith("/dashboard");

  if (isDashboardRoute && !isLoggedIn) {
    return NextResponse.redirect(new URL("/login", req.nextUrl));
  }
});

export const config = {
  matcher: ["/dashboard/:path*"],
};
```

---

## 9. Server Actions

### `lib/actions/auth.ts`

```typescript
"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { signIn, signOut } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { signUpSchema, signInSchema } from "@/lib/validations/admin";

export interface AuthActionState {
  error?: string;
  fieldErrors?: Record<string, string>;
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
    return { fieldErrors };
  }

  const { name, email, password } = parsed.data;
  const existing = await prisma.admin.findUnique({ where: { email } });

  if (existing?.passwordHash) {
    return { error: "An account with this email already exists." };
  }

  const passwordHash = await bcrypt.hash(password, 10);

  if (existing) {
    // Existing Google-only account — link a password to it instead of creating a duplicate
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
    throw error; // NEXT_REDIRECT must be rethrown — it's how Auth.js performs the redirect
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
    throw error; // NEXT_REDIRECT must be rethrown
  }

  return {};
}

export async function signInWithGoogle() {
  await signIn("google", { redirectTo: "/dashboard" });
}

export async function signOutAdmin() {
  await signOut({ redirectTo: "/login" });
}
```

> **Note on redirects:** `signIn()` performs its redirect by throwing a special `NEXT_REDIRECT` error internally. The `try/catch` blocks above only catch `AuthError` (real auth failures like a bad password) and deliberately `throw error` for anything else, so Next.js's redirect still works. This is the standard Auth.js + Server Actions pattern — dropping the `throw error` line would silently swallow the redirect.

---

## 10. Frontend: Pages

### Design Reference

Both pages keep the reference UI's split-screen layout: a dark branding panel on the left (logo, headline, feature list, footer) and a white auth panel on the right. Each auth panel now has **both** methods: the email/password form (matching the reference exactly) plus a "Continue with Google" button above a divider.

### `lib/constants/brand.ts`

```typescript
import {
  BarChart3,
  Package,
  ShoppingCart,
  type LucideIcon,
} from "lucide-react";

export const BRAND = {
  name: "OrderFlow",
  tagline: "The command center for your e-commerce store.",
  description:
    "Manage products, categories and orders, and watch your business grow with built-in analytics.",
  year: new Date().getFullYear(),
};

export interface BrandFeature {
  icon: LucideIcon;
  title: string;
  description: string;
}

export const BRAND_FEATURES: BrandFeature[] = [
  {
    icon: BarChart3,
    title: "Real-time analytics",
    description: "Track revenue, orders and growth at a glance.",
  },
  {
    icon: Package,
    title: "Product management",
    description: "Create, edit and organize your full catalog.",
  },
  {
    icon: ShoppingCart,
    title: "Order fulfillment",
    description: "Follow every order from checkout to delivery.",
  },
];
```

### `components/auth/BrandPanel.tsx`

Shared between `/login` and `/signup` so the branding markup isn't duplicated.

```tsx
import { Box } from "lucide-react";
import { BRAND, BRAND_FEATURES } from "@/lib/constants/brand";

export function BrandPanel() {
  return (
    <div className="relative flex w-full flex-col justify-between bg-slate-950 px-8 py-10 text-white lg:w-1/2 lg:px-16 lg:py-14">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600">
          <Box className="h-5 w-5" />
        </span>
        <span className="text-lg font-semibold">{BRAND.name}</span>
      </div>

      <div className="hidden lg:block">
        <h1 className="max-w-md text-4xl font-bold leading-tight">
          {BRAND.tagline}
        </h1>
        <p className="mt-4 max-w-md text-sm text-slate-400">
          {BRAND.description}
        </p>

        <ul className="mt-12 space-y-6">
          {BRAND_FEATURES.map(({ icon: Icon, title, description }) => (
            <li key={title} className="flex items-start gap-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10">
                <Icon className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-medium">{title}</p>
                <p className="text-sm text-slate-400">{description}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <p className="hidden text-xs text-slate-500 lg:block">
        © {BRAND.year} {BRAND.name}. All rights reserved.
      </p>
    </div>
  );
}
```

### `components/auth/GoogleButton.tsx`

```tsx
import { signInWithGoogle } from "@/lib/actions/auth";

export function GoogleButton() {
  return (
    <form action={signInWithGoogle}>
      <button
        type="submit"
        className="flex w-full items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
      >
        <GoogleIcon className="h-5 w-5" />
        Continue with Google
      </button>
    </form>
  );
}

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.66-2.25 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1a11 11 0 0 0-9.82 6.06l3.66 2.84C6.71 7.3 9.14 5.38 12 5.38z"
      />
    </svg>
  );
}
```

### `app/login/page.tsx`

The form itself is a client component (`LoginForm`) so it can use `useActionState` for field-level errors; the page stays a server component so it can redirect an already-signed-in admin before anything renders.

```tsx
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { BrandPanel } from "@/components/auth/BrandPanel";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { LoginForm } from "@/components/auth/LoginForm";

export default async function LoginPage() {
  const session = await auth();
  if (session) redirect("/dashboard"); // already signed in — skip the login screen

  return (
    <div className="flex min-h-screen w-full flex-col lg:flex-row">
      <BrandPanel />

      <div className="flex w-full flex-1 items-center justify-center bg-white px-6 py-12 lg:w-1/2">
        <div className="w-full max-w-sm">
          <h2 className="text-2xl font-bold text-slate-900">Welcome back</h2>
          <p className="mt-1 text-sm text-slate-500">
            Sign in to your admin account to continue.
          </p>

          <div className="mt-8">
            <GoogleButton />
          </div>

          <div className="my-6 flex items-center gap-3">
            <span className="h-px flex-1 bg-slate-200" />
            <span className="text-xs text-slate-400">
              or continue with email
            </span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <LoginForm />

          <p className="mt-6 text-center text-sm text-slate-500">
            Don&apos;t have an account?{" "}
            <Link
              href="/signup"
              className="font-medium text-blue-600 hover:text-blue-700"
            >
              Sign up
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
```

### `components/auth/LoginForm.tsx`

```tsx
"use client";

import { useActionState } from "react";
import Link from "next/link";
import {
  signInWithCredentialsAction,
  type AuthActionState,
} from "@/lib/actions/auth";

const initialState: AuthActionState = {};

export function LoginForm() {
  const [state, formAction, pending] = useActionState(
    signInWithCredentialsAction,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-5">
      <div>
        <label htmlFor="email" className="text-sm font-medium text-slate-700">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          placeholder="admin@orderflow.app"
          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        {state.fieldErrors?.email && (
          <p className="mt-1 text-xs text-red-600">{state.fieldErrors.email}</p>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between">
          <label
            htmlFor="password"
            className="text-sm font-medium text-slate-700"
          >
            Password
          </label>
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-blue-600 hover:text-blue-700"
          >
            Forgot password?
          </Link>
        </div>
        <input
          id="password"
          name="password"
          type="password"
          required
          placeholder="••••••••"
          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        {state.fieldErrors?.password && (
          <p className="mt-1 text-xs text-red-600">
            {state.fieldErrors.password}
          </p>
        )}
      </div>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Signing in…" : "Sign In"}
        {!pending && <span aria-hidden>→</span>}
      </button>
    </form>
  );
}
```

### `app/signup/page.tsx`

```tsx
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { BrandPanel } from "@/components/auth/BrandPanel";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { SignUpForm } from "@/components/auth/SignUpForm";

export default async function SignUpPage() {
  const session = await auth();
  if (session) redirect("/dashboard");

  return (
    <div className="flex min-h-screen w-full flex-col lg:flex-row">
      <BrandPanel />

      <div className="flex w-full flex-1 items-center justify-center bg-white px-6 py-12 lg:w-1/2">
        <div className="w-full max-w-sm">
          <h2 className="text-2xl font-bold text-slate-900">
            Create your account
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Set up admin access to your store.
          </p>

          <div className="mt-8">
            <GoogleButton />
          </div>

          <div className="my-6 flex items-center gap-3">
            <span className="h-px flex-1 bg-slate-200" />
            <span className="text-xs text-slate-400">
              or sign up with email
            </span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <SignUpForm />

          <p className="mt-6 text-center text-sm text-slate-500">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-medium text-blue-600 hover:text-blue-700"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
```

### `components/auth/SignUpForm.tsx`

```tsx
"use client";

import { useActionState } from "react";
import {
  signUpWithCredentials,
  type AuthActionState,
} from "@/lib/actions/auth";

const initialState: AuthActionState = {};

export function SignUpForm() {
  const [state, formAction, pending] = useActionState(
    signUpWithCredentials,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-5">
      <div>
        <label htmlFor="name" className="text-sm font-medium text-slate-700">
          Name
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          placeholder="Jane Doe"
          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        {state.fieldErrors?.name && (
          <p className="mt-1 text-xs text-red-600">{state.fieldErrors.name}</p>
        )}
      </div>

      <div>
        <label htmlFor="email" className="text-sm font-medium text-slate-700">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          placeholder="admin@orderflow.app"
          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        {state.fieldErrors?.email && (
          <p className="mt-1 text-xs text-red-600">{state.fieldErrors.email}</p>
        )}
      </div>

      <div>
        <label
          htmlFor="password"
          className="text-sm font-medium text-slate-700"
        >
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          placeholder="••••••••"
          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        {state.fieldErrors?.password && (
          <p className="mt-1 text-xs text-red-600">
            {state.fieldErrors.password}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="confirmPassword"
          className="text-sm font-medium text-slate-700"
        >
          Confirm password
        </label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          required
          placeholder="••••••••"
          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        {state.fieldErrors?.confirmPassword && (
          <p className="mt-1 text-xs text-red-600">
            {state.fieldErrors.confirmPassword}
          </p>
        )}
      </div>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Creating account…" : "Create account"}
        {!pending && <span aria-hidden>→</span>}
      </button>
    </form>
  );
}
```

### `app/dashboard/page.tsx`

```tsx
import { getCurrentAdmin } from "@/lib/session";
import { signOutAdmin } from "@/lib/actions/auth";

export default async function DashboardPage() {
  const admin = await getCurrentAdmin(); // safe: middleware already guarantees a session exists here

  return (
    <div className="min-h-screen bg-slate-50 p-8">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          {admin?.image && (
            <img
              src={admin.image}
              alt={admin.name}
              className="h-10 w-10 rounded-full"
            />
          )}
          <div>
            <p className="text-sm font-medium text-slate-900">{admin?.name}</p>
            <p className="text-xs text-slate-500">{admin?.email}</p>
          </div>
        </div>

        <form action={signOutAdmin}>
          <button
            type="submit"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Sign out
          </button>
        </form>
      </header>

      <main className="mt-10">
        <h1 className="text-xl font-semibold text-slate-900">Dashboard</h1>
        <p className="mt-1 text-sm text-slate-500">
          Product management, orders, and analytics land here in later RFCs.
        </p>
      </main>
    </div>
  );
}
```

> **Responsive behavior (unchanged from the layout, carried over to both pages):** `flex-col` on mobile → `lg:flex-row` at the `lg` breakpoint (1024px). Below `lg`, `BrandPanel`'s headline/feature list/footer are hidden (`hidden lg:block`), leaving just the logo bar and the auth card — this keeps the Google button and form above the fold on phones. At `lg` and above, both panels render side by side at 50/50 width.

---

## 11. Error Handling Reference

| Error                                                              | Where It's Caught                                                             | Handling                                                                                             |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Signup field validation fails (bad email, weak password, mismatch) | `signUpSchema.safeParse` in `signUpWithCredentials`                           | Field-level error returned via `useActionState`, shown under the relevant input                      |
| Signup email already has a password set                            | `signUpWithCredentials`                                                       | `{ error: "An account with this email already exists." }` shown above the submit button              |
| Login field validation fails (bad email format, empty password)    | `signInSchema.safeParse` in `signInWithCredentialsAction`                     | Field-level error under the relevant input                                                           |
| Login credentials don't match, or account is Google-only           | Credentials `authorize()` returns `null` → Auth.js throws `CredentialsSignin` | Caught as `AuthError` → generic `"Invalid email or password."` (never reveals which field was wrong) |
| Zod validation fails on Google profile                             | `lib/auth.ts` → `signIn` callback                                             | Return `false` → Auth.js redirects to `/login?error=AccessDenied`                                    |
| Google OAuth denied / cancelled by user                            | Auth.js built-in                                                              | Redirect to `/login?error=OAuthSignin`                                                               |
| No session on `/dashboard/*`                                       | `middleware.ts`                                                               | Redirect to `/login` before the page ever renders                                                    |
| Prisma / MongoDB connection error                                  | Server Actions / auth callbacks                                               | Log server-side; surfaced to the admin as a generic error message                                    |

---

## 12. Navigation Map

```
/login                     → app/login/page.tsx
  → (email + password)     → signInWithCredentialsAction() → /dashboard
  → (Continue with Google)  → /api/auth/signin/google → Google consent → /api/auth/callback/google → /dashboard
  → "Sign up" link          → /signup
  → already signed in?      → redirect('/dashboard')

/signup                    → app/signup/page.tsx
  → (name/email/password)  → signUpWithCredentials() → auto sign-in → /dashboard
  → (Continue with Google)  → same Google flow as /login
  → "Sign in" link          → /login
  → already signed in?      → redirect('/dashboard')

/dashboard                 → app/dashboard/page.tsx  (protected by middleware.ts)
  → (Sign out button)      → signOutAdmin() → redirect('/login')

Unauthenticated request to /dashboard/* → middleware.ts → redirect('/login')
```

---

## 13. Design System Compliance

| Token                         | Value                                                                               |
| ----------------------------- | ----------------------------------------------------------------------------------- |
| Branding panel background     | `bg-slate-950`                                                                      |
| Branding panel secondary text | `text-slate-400` / `text-slate-500` (footer)                                        |
| Logo badge                    | `bg-blue-600`, `rounded-lg`, `h-9 w-9`                                              |
| Feature icon chip             | `bg-white/10`, `rounded-lg`, `h-9 w-9`                                              |
| Auth panel background         | `bg-white`                                                                          |
| Primary heading               | `text-slate-900`, `text-2xl`, `font-bold`                                           |
| Secondary text                | `text-slate-500`                                                                    |
| Input border                  | `border-slate-300`, focus: `focus:border-blue-500 focus:ring-1 focus:ring-blue-500` |
| Field error text              | `text-red-600`, `text-xs`                                                           |
| Google button                 | `bg-white`, `border-slate-300`, `hover:bg-slate-50`                                 |
| Primary button                | `bg-blue-600` → `hover:bg-blue-700`, `text-white`, `font-semibold`                  |
| Link / accent color           | `text-blue-600` → `hover:text-blue-700`                                             |
| Divider                       | `h-px bg-slate-200` with centered `text-xs text-slate-400` label                    |
| Button/card radius            | `rounded-lg`                                                                        |
| Panel padding                 | `px-6 py-12` (mobile) → `lg:px-16 lg:py-14` (desktop, branding panel)               |
| Responsive breakpoint         | `lg` (1024px) — below this, panels stack and the branding copy/feature list hide    |

**Component reuse:** `BrandPanel` and `GoogleButton` are shared between `/login` and `/signup` — any future auth-adjacent screen (e.g. `/forgot-password`) should reuse both rather than re-declaring the branding markup or the Google button.

---

## 14. Out of Scope (This RFC)

- **Forgot password / reset flow** — the "Forgot password?" link is present in the UI (per the reference design) and routes to `/forgot-password`, but the reset flow itself (token generation, reset email, reset form) is a separate future RFC.
- **Email verification / OTP on signup** — signup creates the account immediately; no confirmation email is sent. Can be added later if needed.
- Multi-admin roles/permissions beyond the single `ADMIN` role — reserved in the schema (`Role` enum) for a future RFC.
- Image uploads (ImageKit) — this RFC only stores the Google-provided profile picture URL where applicable; product image upload is a separate feature/RFC.
- Product CRUD, category management, order management, analytics dashboard, search/filter — all separate RFCs per the project feature list.
- Rate limiting / abuse protection on the auth endpoints — Auth.js defaults are used; hardening is a future RFC if needed.
- Unlinking Google or removing a password once both are set — account linking is one-directional (adding a method), not managed in this RFC.

---

## 15. Implementation Checklist

### Database

- [ ] Add `Admin` model + `Role` enum to `prisma/schema.prisma` (`email` unique, `passwordHash` optional, `googleId` optional)
- [ ] Run `npx prisma generate` and `npx prisma db push` against MongoDB

### Config

- [ ] Create Google OAuth Client in Google Cloud Console, set redirect URI
- [ ] Add `DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` to `.env`
- [ ] Install `next-auth@beta`, `@auth/prisma-adapter`, `bcryptjs`, `@types/bcryptjs`, `zod`, `prisma`, `@prisma/client`, `lucide-react`

### Backend

- [ ] Create `lib/prisma.ts` — Prisma client singleton
- [ ] Create `lib/validations/admin.ts` — `signUpSchema`, `signInSchema`, `googleProfileSchema`
- [ ] Create `lib/auth.ts` — Auth.js config with Credentials + Google providers, Prisma adapter, account-linking callbacks
- [ ] Create `app/api/auth/[...nextauth]/route.ts`
- [ ] Create `lib/session.ts` — `getCurrentAdmin()`
- [ ] Create `middleware.ts` — protect `/dashboard/*`

### Server Actions

- [ ] Create `lib/actions/auth.ts` — `signUpWithCredentials()`, `signInWithCredentialsAction()`, `signInWithGoogle()`, `signOutAdmin()`

### Frontend

- [ ] Create `lib/constants/brand.ts` — `BRAND` copy + `BRAND_FEATURES` list
- [ ] Create `components/auth/BrandPanel.tsx` — shared branding panel
- [ ] Create `components/auth/GoogleButton.tsx` — shared Google button
- [ ] Create `components/auth/LoginForm.tsx` — client component, `useActionState`
- [ ] Create `components/auth/SignUpForm.tsx` — client component, `useActionState`
- [ ] Create `app/login/page.tsx`
- [ ] Create `app/signup/page.tsx`
- [ ] Create `app/dashboard/page.tsx` — placeholder protected home, shows admin name/email/avatar, sign-out button

### Verification

- [ ] Signing up with a new email creates an `Admin` row with `passwordHash` set and `googleId` null
- [ ] Signing in with the correct email/password redirects to `/dashboard`
- [ ] Signing in with a wrong password shows "Invalid email or password" (no field-specific hint)
- [ ] Signing up with an email that already has a password shows "An account with this email already exists."
- [ ] Google sign-in with an email that has no existing account creates a new `Admin` row (`googleId` set, `passwordHash` null)
- [ ] Google sign-in with an email that already has a password-based account **links** `googleId` to that same row — no duplicate `Admin` created
- [ ] After linking, both "Sign in with Google" and the original email/password combination log into the same account
- [ ] Visiting `/dashboard` while signed out redirects to `/login`
- [ ] Visiting `/login` or `/signup` while signed in redirects to `/dashboard`
- [ ] Sign-out clears the session and returns to `/login`
- [ ] `/login` and `/signup` on a phone-width viewport (< 1024px): branding panel collapses to just the logo bar, form stays above the fold, no horizontal scroll
- [ ] `/login` and `/signup` on desktop (≥ 1024px): both panels visible side by side, feature list and footer visible
- [ ] `npx tsc --noEmit` — no type errors
- [ ] `npm run lint` — no warnings
