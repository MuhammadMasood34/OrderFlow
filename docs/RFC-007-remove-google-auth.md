# RFC-007: Remove Google Authentication Completely

**Author:** Masood
**Status:** Draft
**Created:** August 2026
**Companion:** RFC-001 (Admin Authentication) — this RFC reverses the Google portion of that RFC
**Target:** Full-stack Next.js app (`app/`, `prisma/`, `lib/`, `components/`, `middleware.ts`)

---

## 1. Goal & Motivation

### Goals

- **Completely remove Google OAuth** as an authentication method from the OrderFlow admin dashboard
- Retain **only email + password authentication** (Credentials provider)
- Clean up all Google-related code, database fields, environment variables, and UI components
- Simplify the authentication flow and reduce external dependencies

### Motivation

Google authentication was implemented in RFC-001 to offer admins an alternative sign-in method. However, for this project's requirements:
- The admin dashboard is for internal/store staff only — no public users
- Email/password is sufficient and simpler to maintain
- Removing Google eliminates the need for Google Cloud Console setup, OAuth consent screen, and client secret management
- Reduces attack surface and dependency on third-party auth providers
- Simplifies the codebase: no account linking logic, no Google profile validation, no OAuth callback handling

---

## 2. Scope of Changes

### Files to Modify

| File | Change Type | Description |
|------|-------------|-------------|
| `lib/auth.ts` | **Major** | Remove Google provider, Google callbacks, account linking logic |
| `lib/actions/auth.ts` | **Major** | Remove `signInWithGoogle()` action |
| `lib/validations/admin.ts` | **Minor** | Remove `googleProfileSchema` and `GoogleProfile` type |
| `prisma/schema.prisma` | **Minor** | Remove `googleId` field from `Admin` model |
| `middleware.ts` | **Minor** | Remove `/api/auth` callback allowance (no longer needed) |
| `app/login/page.tsx` | **Minor** | Remove `GoogleButton` import and usage |
| `app/request-access/page.tsx` | **Minor** | No Google button (already uses RequestAccessForm) |
| `components/auth/GoogleButton.tsx` | **Delete** | Remove file entirely |
| `components/auth/BrandPanel.tsx` | **No change** | Shared branding, keep as-is |
| `components/auth/LoginForm.tsx` | **No change** | Email/password form only, keep as-is |
| `components/auth/RequestAccessForm.tsx` | **No change** | Keep as-is |
| `lib/session.ts` | **No change** | Works with credentials-only session |
| `.env` / `.env.example` | **Config** | Remove `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` |

### Files to Delete

- `components/auth/GoogleButton.tsx`

---

## 3. Detailed Changes

### 3.1 `lib/auth.ts` — Remove Google Provider & Callbacks

**Current state:** Uses `Google` provider, `signIn` callback handles account linking, `jwt` callback handles Google profile lookup.

**New state:** Only `Credentials` provider. Remove:
- `import Google from "next-auth/providers/google"`
- `import { googleProfileSchema } from "@/lib/validations/admin"`
- `Google` from providers array
- Entire `signIn` callback (only used for Google)
- Google branch in `jwt` callback
- `googleProfileSchema` validation

**Simplified config:**
```typescript
export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  trustHost: true,
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { email: { label: "Email", type: "email" }, password: { label: "Password", type: "password" } },
      async authorize(credentials) {
        const parsed = signInSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const admin = await prisma.admin.findUnique({ where: { email: parsed.data.email } });
        if (!admin || !admin.passwordHash) return null;
        if (admin.status !== "ACTIVE") return null;

        const isValid = await bcrypt.compare(parsed.data.password, admin.passwordHash);
        if (!isValid) return null;

        return { id: admin.id, email: admin.email, name: admin.name, image: admin.image, role: admin.role, status: admin.status, orderFlowId: admin.orderFlowId ?? undefined };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, account }) {
      if (user && account?.provider === "credentials") {
        const customToken = token as CustomJWT;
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
      if (url.startsWith("/")) return `${baseUrl}${url}`;
      if (new URL(url).origin === baseUrl) return url;
      return `${baseUrl}/dashboard`;
    },
  },
});
```

### 3.2 `lib/actions/auth.ts` — Remove `signInWithGoogle()`

Delete the `signInWithGoogle()` function (lines 44-46). Keep all other actions unchanged.

### 3.3 `lib/validations/admin.ts` — Remove Google Schema

Delete:
- `googleProfileSchema` (lines 64-69)
- `GoogleProfile` type export (line 71)

Keep all other schemas (`signUpSchema`, `signInSchema`, `requestAdminAccessSchema`, `passwordRules`).

### 3.4 `prisma/schema.prisma` — Remove `googleId` Field

**Current Admin model:**
```prisma
model Admin {
  id           String   @id @default(auto()) @map("_id") @db.ObjectId
  email        String   @unique
  name         String
  passwordHash String?
  googleId     String?  @unique
  image        String?
  role         Role     @default(ADMIN)
  status       AdminStatus @default(PENDING)
  orderFlowId  String?  @db.ObjectId
  orderFlow    OrderFlow? @relation(fields: [orderFlowId], references: [id])
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
}
```

**New Admin model:**
```prisma
model Admin {
  id           String   @id @default(auto()) @map("_id") @db.ObjectId
  email        String   @unique
  name         String
  passwordHash String?
  image        String?
  role         Role     @default(ADMIN)
  status       AdminStatus @default(PENDING)
  orderFlowId  String?  @db.ObjectId
  orderFlow    OrderFlow? @relation(fields: [orderFlowId], references: [id])
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
}
```

Run `npx prisma generate` and `npx prisma db push` after this change.

### 3.5 `middleware.ts` — Remove `/api/auth` Allowance

**Current (line 9-11):**
```typescript
if (path.startsWith("/api/auth")) {
  return NextResponse.next();
}
```

**New:** Remove this block entirely. The `/api/auth` routes will no longer exist since we remove the Google provider (no callback route needed).

### 3.6 `app/login/page.tsx` — Remove Google Button

**Current:** Imports and renders `<GoogleButton />` with divider.

**New:** Remove:
- `import { GoogleButton } from "@/components/auth/GoogleButton";`
- The entire `<div className="mt-8"><GoogleButton /></div>` block (lines 23-25)
- The divider block (lines 27-33)

**Result:** Login page shows only the email/password form (`<LoginForm />`) with "Welcome back" heading.

### 3.7 `components/auth/GoogleButton.tsx` — Delete File

Delete this file entirely. No other component imports it after login page change.

### 3.8 Environment Variables

Remove from `.env` and `.env.example`:
```
AUTH_GOOGLE_ID="..."
AUTH_GOOGLE_SECRET="..."
```

Keep: `DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`

---

## 4. Migration Steps

### Step 1: Update Prisma Schema & Database
1. Edit `prisma/schema.prisma` — remove `googleId` from `Admin` model
2. Run `npx prisma generate`
3. Run `npx prisma db push` (will drop the `googleId` column/index in MongoDB)

### Step 2: Update Auth Config
1. Edit `lib/auth.ts` — remove Google provider and callbacks as specified
2. Edit `lib/validations/admin.ts` — remove `googleProfileSchema`

### Step 3: Update Server Actions
1. Edit `lib/actions/auth.ts` — delete `signInWithGoogle()` function

### Step 4: Update Middleware
1. Edit `middleware.ts` — remove `/api/auth` path allowance

### Step 5: Update Frontend
1. Edit `app/login/page.tsx` — remove GoogleButton import and JSX
2. Delete `components/auth/GoogleButton.tsx`

### Step 6: Clean Environment
1. Remove `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` from `.env` and `.env.example`

### Step 7: Verify
1. Run `pnpm build` — ensure no TypeScript errors
2. Run `pnpm lint` — ensure no lint errors
3. Test login flow with email/password
4. Test that Google OAuth no longer works (should 404 or redirect to login)

---

## 5. Verification Checklist

- [ ] `prisma/schema.prisma` — `googleId` removed from `Admin` model
- [ ] `npx prisma generate` — client regenerated without `googleId`
- [ ] `npx prisma db push` — database schema updated
- [ ] `lib/auth.ts` — no Google import, no Google provider, no `signIn` callback, no Google branch in `jwt`
- [ ] `lib/validations/admin.ts` — no `googleProfileSchema`, no `GoogleProfile` export
- [ ] `lib/actions/auth.ts` — no `signInWithGoogle()` function
- [ ] `middleware.ts` — no `/api/auth` allowance block
- [ ] `app/login/page.tsx` — no `GoogleButton` import or usage, no divider
- [ ] `components/auth/GoogleButton.tsx` — file deleted
- [ ] `.env` / `.env.example` — `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` removed
- [ ] `pnpm build` — passes with no TypeScript errors
- [ ] `pnpm lint` — passes with no warnings
- [ ] Manual test: email/password login works
- [ ] Manual test: visiting `/api/auth/signin/google` returns 404 or redirects to login
- [ ] Manual test: signup with email/password works
- [ ] Manual test: request-access flow still works

---

## 6. Rollback Plan

If issues arise:
1. Re-add `googleId` field to `Admin` model in `prisma/schema.prisma`
2. Run `npx prisma generate && npx prisma db push`
3. Restore `lib/auth.ts` with Google provider and callbacks from git history
4. Restore `lib/validations/admin.ts` with `googleProfileSchema`
5. Restore `lib/actions/auth.ts` with `signInWithGoogle()`
6. Restore `middleware.ts` with `/api/auth` allowance
7. Restore `app/login/page.tsx` with GoogleButton
8. Restore `components/auth/GoogleButton.tsx` from git
9. Re-add `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` to `.env`

---

## 7. Design System Compliance

No design changes — the login page simply removes the Google button and divider, leaving the email/password form as the primary (and only) authentication method. The `BrandPanel` and `LoginForm` components remain unchanged.

---

## 8. Out of Scope

- **Forgot password / reset flow** — still not implemented (per RFC-001)
- **Email verification** — still not implemented
- **Multi-factor authentication** — not part of this RFC
- **Session management changes** — JWT strategy unchanged
- **Admin approval workflow** — PENDING/ACTIVE/REJECTED statuses unchanged