# RFC-006: Role-Based Access Control (RBAC) & Admin Approval Flow

**Author:** Masood
**Status:** Draft
**Created:** August 2026
**Depends on:** RFC-001 (Auth), RFC-002 (Products), RFC-003 (Categories), RFC-004 (Orders), RFC-005 (Dashboard/Search)
**Target:** Full-stack Next.js app (`app/`, `prisma/`, `lib/`, `components/`)

---

## 1. Goal & Motivation

### Goals

1. **Restrict admin panel access** — Only approved admins can access the dashboard. Self-registration is removed.
2. **Introduce two roles** — `SUPER_ADMIN` (single, hardcoded account) and `ADMIN` (approved users).
3. **Super Admin approval flow** — New sign-ups create a "pending" admin record. Super Admin reviews/approves via a **Permissions** page.
4. **Visual indicators** — "Super" badge next to Super Admin name in topbar; "Request sent" screen for pending users.
5. **Clean slate** — Delete all existing admin accounts except `muhammadmasood2433@gmail.com` (seeded as `SUPER_ADMIN`).

### Motivation

The current auth (RFC-001) allows anyone to register and gain full admin access. This RFC replaces open registration with an invite/approval model suitable for a real e-commerce admin panel where store owners control who manages their store.

### Assumptions

- Only **one** Super Admin exists: `muhammadmasood2433@gmail.com`. No UI to create additional Super Admins.
- Role is stored on `Admin.role` enum (`SUPER_ADMIN` | `ADMIN`).
- Approval state is tracked via `Admin.status` enum (`PENDING` | `ACTIVE` | `REJECTED`).
- No separate `Customer` model — this is purely admin panel access control.
- Super Admin cannot be deleted or demoted via UI.

---

## 2. Overview

### Modified Files

| File | Change |
|------|--------|
| `prisma/schema.prisma` | Add `status` enum + `PENDING`/`ACTIVE`/`REJECTED` to `Admin`; extend `Role` enum |
| `lib/auth.ts` | Update `signIn` callback to reject `PENDING`/`REJECTED`; include `role`/`status` in session |
| `lib/session.ts` | Export `getCurrentAdmin()` with typed `role`/`status`; add `isSuperAdmin()` helper |
| `lib/actions/auth.ts` | Remove `signUpWithCredentials`; add `requestAdminAccess()`, `approveAdmin()`, `rejectAdmin()`, `getPendingAdmins()` |
| `lib/validations/admin.ts` | New `requestAdminAccessSchema` (name, email, password) |
| `middleware.ts` | Protect `/dashboard/**` — redirect `PENDING` → `/request-sent`, `REJECTED`/unauth → `/login` |
| `app/(auth)/login/page.tsx` | Keep; add link to "Request Access" |
| `app/(auth)/request-access/page.tsx` | **NEW** — public request form (replaces signup) |
| `app/(auth)/request-sent/page.tsx` | **NEW** — shown to pending users after login |
| `app/dashboard/permissions/page.tsx` | **NEW** — Super Admin only; table of pending/active/rejected admins with approve/reject actions |
| `components/layout/Sidebar.tsx` | Add "Permissions" nav item (conditionally rendered for Super Admin) |
| `components/layout/Topbar.tsx` | Show "Super" badge next to name for Super Admin |
| `prisma/seed.ts` | Seed `muhammadmasood2433@gmail.com` as `SUPER_ADMIN` + `ACTIVE`; delete others |

### New Dependencies

None.

---

## 3. Architecture Diagrams

### Admin Approval Flow

```mermaid
sequenceDiagram
    participant User as New User
    participant Request as /request-access
    participant DB as MongoDB (Admin: PENDING)
    participant Login as /login
    participant Sent as /request-sent
    participant Super as Super Admin
    participant Perm as /permissions
    participant Dashboard as /dashboard

    User->>Request: Submit name, email, password
    Request->>DB: Create Admin { role: ADMIN, status: PENDING }
    Request->>User: Redirect to /login
    User->>Login: Enter credentials
    Login->>DB: Find Admin (status=PENDING)
    Login->>Sent: Redirect (middleware intercepts)
    Sent->>User: Show "Request sent, awaiting approval"

    Super->>Perm: View pending list
    Super->>Perm: Click "Approve"
    Perm->>DB: Update status=ACTIVE
    Perm->>Super: Refresh list

    User->>Login: Enter credentials (now ACTIVE)
    Login->>Dashboard: Grant access
```

### Route Protection Matrix

| Route | Unauthenticated | PENDING | REJECTED | ADMIN (ACTIVE) | SUPER_ADMIN (ACTIVE) |
|-------|-----------------|---------|----------|----------------|----------------------|
| `/login` | ✓ | → `/request-sent` | → `/login` (error) | → `/dashboard` | → `/dashboard` |
| `/request-access` | ✓ | → `/request-sent` | → `/request-sent` | → `/dashboard` | → `/dashboard` |
| `/request-sent` | → `/login` | ✓ | ✓ | → `/dashboard` | → `/dashboard` |
| `/dashboard/**` | → `/login` | → `/request-sent` | → `/login` | ✓ | ✓ |
| `/dashboard/permissions` | → `/login` | → `/request-sent` | → `/login` | → `/dashboard` (403) | ✓ |

---

## 4. Folder Structure

```text
app/
├── (auth)/
│   ├── login/page.tsx                    ← MODIFIED: link to request-access
│   ├── request-access/page.tsx           ← NEW: public admin request form
│   └── request-sent/page.tsx             ← NEW: pending user landing page
├── dashboard/
│   ├── permissions/page.tsx              ← NEW: Super Admin approval UI
│   └── layout.tsx                        ← MODIFIED: conditional sidebar
components/
├── layout/
│   ├── Sidebar.tsx                       ← MODIFIED: Permissions link (Super only)
│   └── Topbar.tsx                        ← MODIFIED: "Super" badge
lib/
├── actions/
│   └── auth.ts                           ← MODIFIED: remove signup, add approval actions
├── auth.ts                               ← MODIFIED: session callback with role/status
├── session.ts                            ← MODIFIED: isSuperAdmin(), typed admin
├── validations/
│   └── admin.ts                          ← MODIFIED: requestAdminAccessSchema
└── middleware.ts                         ← NEW: route protection
prisma/
├── schema.prisma                         ← MODIFIED: Role + Status enums
└── seed.ts                               ← MODIFIED: seed Super Admin only
```

---

## 5. Backend: Database Schema

### `prisma/schema.prisma` (changes)

```prisma
enum Role {
  SUPER_ADMIN
  ADMIN
}

enum AdminStatus {
  PENDING
  ACTIVE
  REJECTED
}

model Admin {
  id           String     @id @default(auto()) @map("_id") @db.ObjectId
  email        String     @unique
  name         String
  passwordHash String?                   // null for Google-only accounts
  googleId     String?   @unique
  image        String?
  role         Role       @default(ADMIN)
  status       AdminStatus @default(PENDING)   // NEW
  createdAt    DateTime   @default(now())
  updatedAt    DateTime   @updatedAt
}
```

> **Migration:** `npx prisma db push` after schema change. Existing admins (except seeded Super Admin) will be deleted via seed script.

---

## 6. Backend: Server Actions (`lib/actions/auth.ts`)

### Removed
- `signUpWithCredentials` — no more self-registration.

### New Actions

```ts
"use server"

import { prisma } from "@/lib/prisma"
import { getCurrentAdmin } from "@/lib/session"
import { requestAdminAccessSchema } from "@/lib/validations/admin"
import bcrypt from "bcryptjs"
import { revalidatePath } from "next/cache"

export interface AdminActionState {
  error?: string
  fieldErrors?: Record<string, string>
}

// Public: anyone can request access
export async function requestAdminAccess(
  _prev: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const parsed = requestAdminAccessSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors }
  }

  const { name, email, password } = parsed.data

  const existing = await prisma.admin.findUnique({ where: { email } })
  if (existing) {
    return { error: "An account with this email already exists." }
  }

  const passwordHash = await bcrypt.hash(password, 10)
  await prisma.admin.create({
    data: { name, email, passwordHash, role: "ADMIN", status: "PENDING" }
  })

  return { error: "Request submitted. Awaiting approval." }
}

// Super Admin only
export async function getPendingAdmins() {
  const me = await getCurrentAdmin()
  if (!me || me.role !== "SUPER_ADMIN") return []

  return prisma.admin.findMany({
    where: { status: "PENDING" },
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, email: true, createdAt: true }
  })
}

export async function getAllAdmins() {
  const me = await getCurrentAdmin()
  if (!me || me.role !== "SUPER_ADMIN") return []

  return prisma.admin.findMany({
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, email: true, role: true, status: true, createdAt: true }
  })
}

export async function approveAdmin(adminId: string) {
  const me = await getCurrentAdmin()
  if (!me || me.role !== "SUPER_ADMIN") return { error: "Forbidden" }
  if (me.id === adminId) return { error: "Cannot modify yourself" }

  await prisma.admin.update({
    where: { id: adminId },
    data: { status: "ACTIVE" }
  })
  revalidatePath("/dashboard/permissions")
  return {}
}

export async function rejectAdmin(adminId: string) {
  const me = await getCurrentAdmin()
  if (!me || me.role !== "SUPER_ADMIN") return { error: "Forbidden" }
  if (me.id === adminId) return { error: "Cannot modify yourself" }

  await prisma.admin.update({
    where: { id: adminId },
    data: { status: "REJECTED" }
  })
  revalidatePath("/dashboard/permissions")
  return {}
}

export async function revokeAdmin(adminId: string) {
  const me = await getCurrentAdmin()
  if (!me || me.role !== "SUPER_ADMIN") return { error: "Forbidden" }
  if (me.id === adminId) return { error: "Cannot modify yourself" }

  await prisma.admin.update({
    where: { id: adminId },
    data: { status: "REJECTED" } // or delete; REJECTED keeps audit trail
  })
  revalidatePath("/dashboard/permissions")
  return {}
}
```

---

## 7. Backend: Session & Auth Config

### `lib/auth.ts` (NextAuth callbacks)

```ts
// In callbacks.jwt / callbacks.session
callbacks: {
  async jwt({ token, user }) {
    if (user) {
      token.id = user.id
      token.role = (user as any).role
      token.status = (user as any).status
    }
    return token
  },
  async session({ session, token }) {
    if (session.user) {
      (session.user as any).id = token.id
      ;(session.user as any).role = token.role
      ;(session.user as any).status = token.status
    }
    return session
  }
}
```

> Ensure `Admin` model fields `role` and `status` are included in the `authorize` callback return.

### `lib/session.ts`

```ts
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"

export interface SessionAdmin {
  id: string
  name: string
  email: string
  image?: string
  role: "SUPER_ADMIN" | "ADMIN"
  status: "PENDING" | "ACTIVE" | "REJECTED"
}

export async function getCurrentAdmin(): Promise<SessionAdmin | null> {
  const session = await getServerSession(authOptions)
  if (!session?.user) return null
  return session.user as SessionAdmin
}

export function isSuperAdmin(admin: SessionAdmin | null): boolean {
  return admin?.role === "SUPER_ADMIN" && admin?.status === "ACTIVE"
}

export function isActiveAdmin(admin: SessionAdmin | null): boolean {
  return admin?.status === "ACTIVE"
}
```

---

## 8. Middleware: Route Protection (`lib/middleware.ts`)

```ts
import { withAuth } from "next-auth/middleware"
import { NextResponse } from "next/server"

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token
    const path = req.nextUrl.pathname
    const role = token?.role
    const status = token?.status

    // Super Admin bypasses all
    if (role === "SUPER_ADMIN" && status === "ACTIVE") return NextResponse.next()

    // Pending users → only allow /request-sent
    if (status === "PENDING") {
      if (path === "/request-sent") return NextResponse.next()
      return NextResponse.redirect(new URL("/request-sent", req.url))
    }

    // Rejected users → force logout to login with error
    if (status === "REJECTED") {
      const url = new URL("/login", req.url)
      url.searchParams.set("error", "Account rejected")
      return NextResponse.redirect(url)
    }

    // Active ADMIN → allow dashboard, block permissions
    if (role === "ADMIN" && status === "ACTIVE") {
      if (path.startsWith("/dashboard/permissions")) {
        return NextResponse.redirect(new URL("/dashboard", req.url))
      }
      return NextResponse.next()
    }

    return NextResponse.next()
  },
  {
    callbacks: {
      authorized: ({ token }) => !!token // require auth for all matched routes
    }
  }
)

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/request-sent",
    "/request-access"
  ]
}
```

---

## 9. Frontend: Pages

### `app/(auth)/request-access/page.tsx`

```tsx
"use client"

import { useActionState } from "react"
import { requestAdminAccess } from "@/lib/actions/auth"
import Link from "next/link"

export default function RequestAccessPage() {
  const [state, action] = useActionState(requestAdminAccess, { error: undefined, fieldErrors: {} })

  return (
    <form action={action} className="w-full max-w-md mx-auto mt-10 space-y-4">
      <h1 className="text-2xl font-bold text-center">Request Admin Access</h1>
      <p className="text-center text-slate-500">
        Submit your details. A Super Admin will review and approve your request.
      </p>

      {state.error && <p className="text-red-600 text-sm text-center">{state.error}</p>}

      <div>
        <label className="block text-sm font-medium mb-1">Name</label>
        <input name="name" required className="w-full border rounded-lg px-3 py-2" />
        {state.fieldErrors?.name && <p className="text-red-500 text-sm">{state.fieldErrors.name}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium mb-1">Email</label>
        <input name="email" type="email" required className="w-full border rounded-lg px-3 py-2" />
        {state.fieldErrors?.email && <p className="text-red-500 text-sm">{state.fieldErrors.email}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium mb-1">Password</label>
        <input name="password" type="password" required minLength={8} className="w-full border rounded-lg px-3 py-2" />
        {state.fieldErrors?.password && <p className="text-red-500 text-sm">{state.fieldErrors.password}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium mb-1">Confirm Password</label>
        <input name="confirmPassword" type="password" required className="w-full border rounded-lg px-3 py-2" />
        {state.fieldErrors?.confirmPassword && <p className="text-red-500 text-sm">{state.fieldErrors.confirmPassword}</p>}
      </div>

      <button type="submit" className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700">
        Submit Request
      </button>

      <p className="text-center text-sm">
        Already have access? <Link href="/login" className="text-blue-600 underline">Sign in</Link>
      </p>
    </form>
  )
}
```

### `app/(auth)/request-sent/page.tsx`

```tsx
import Link from "next/link"

export default function RequestSentPage() {
  return (
    <div className="w-full max-w-md mx-auto mt-10 text-center">
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-blue-100">
        <svg className="h-8 w-8 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </div>
      <h1 className="text-2xl font-bold text-slate-900">Request Sent</h1>
      <p className="mt-2 text-slate-500">
        Your admin access request has been submitted. A Super Admin will review it shortly.
      </p>
      <p className="mt-4 text-sm text-slate-400">
        You'll be able to sign in once your request is approved.
      </p>
      <Link href="/login" className="mt-6 inline-block text-blue-600 hover:underline">
        Back to Sign In
      </Link>
    </div>
  )
}
```

### `app/dashboard/permissions/page.tsx`

```tsx
import { getPendingAdmins, getAllAdmins, approveAdmin, rejectAdmin, revokeAdmin } from "@/lib/actions/auth"
import { getCurrentAdmin, isSuperAdmin } from "@/lib/session"
import { redirect } from "next/navigation"
import { useActionState } from "react"
import { Check, X, UserMinus } from "lucide-react"

async function checkSuperAdmin() {
  const admin = await getCurrentAdmin()
  if (!isSuperAdmin(admin)) redirect("/dashboard")
}

export default async function PermissionsPage() {
  await checkSuperAdmin()
  const [pending, all] = await Promise.all([getPendingAdmins(), getAllAdmins()])

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900">Permissions</h1>
      <p className="mt-1 text-sm text-slate-500">Manage admin access requests and active admins.</p>

      {/* Pending Requests */}
      <section className="mt-8">
        <h2 className="font-semibold text-slate-900">Pending Requests ({pending.length})</h2>
        {pending.length === 0 && <p className="mt-2 text-slate-500">No pending requests.</p>}
        <div className="mt-4 rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Requested</th><th className="px-4 py-3 text-right">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pending.map((admin) => (
                <tr key={admin.id}>
                  <td className="px-4 py-3 font-medium">{admin.name}</td>
                  <td className="px-4 py-3 text-slate-600">{admin.email}</td>
                  <td className="px-4 py-3 text-slate-500">{new Date(admin.createdAt).toLocaleDateString()}</td>
                  <td className="px-4 py-3 text-right">
                    <ApproveButton adminId={admin.id} />
                    <RejectButton adminId={admin.id} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* All Admins */}
      <section className="mt-8">
        <h2 className="font-semibold text-slate-900">All Admins</h2>
        <div className="mt-4 rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {all.map((admin) => (
                <tr key={admin.id}>
                  <td className="px-4 py-3 font-medium">{admin.name}</td>
                  <td className="px-4 py-3 text-slate-600">{admin.email}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${admin.role === "SUPER_ADMIN" ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"}`}>
                      {admin.role.replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${admin.status === "ACTIVE" ? "bg-green-100 text-green-700" : admin.status === "PENDING" ? "bg-yellow-100 text-yellow-700" : "bg-red-100 text-red-700"}`}>
                      {admin.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {admin.status === "ACTIVE" && admin.role === "ADMIN" && <RevokeButton adminId={admin.id} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

function ApproveButton({ adminId }: { adminId: string }) {
  const [, action] = useActionState(approveAdmin, {})
  return (
    <button formAction={action} className="mr-2 text-green-600 hover:text-green-700" title="Approve">
      <Check className="h-5 w-5" />
    </button>
  )
}

function RejectButton({ adminId }: { adminId: string }) {
  const [, action] = useActionState(rejectAdmin, {})
  return (
    <button formAction={action} className="mr-2 text-red-600 hover:text-red-700" title="Reject">
      <X className="h-5 w-5" />
    </button>
  )
}

function RevokeButton({ adminId }: { adminId: string }) {
  const [, action] = useActionState(revokeAdmin, {})
  return (
    <button formAction={action} className="text-orange-600 hover:text-orange-700" title="Revoke access">
      <UserMinus className="h-5 w-5" />
    </button>
  )
}
```

---

## 10. Frontend: Layout Components

### `components/layout/Sidebar.tsx` (add Permissions link)

```tsx
// Inside navigation list, conditionally render:
{isSuperAdmin(admin) && (
  <Link
    href="/dashboard/permissions"
    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
      pathname === "/dashboard/permissions"
        ? "bg-blue-50 text-blue-600"
        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
    }`}
  >
    <Shield className="h-5 w-5" />
    Permissions
  </Link>
)}
```

### `components/layout/Topbar.tsx` (Super badge)

```tsx
// In the admin name area:
<div className="flex items-center gap-2">
  {adminImage ? (
    <img src={adminImage} alt={adminName} className="h-8 w-8 rounded-full" />
  ) : (
    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">
      {initials}
    </span>
  )}
  <span className="hidden text-sm font-medium text-slate-700 sm:inline">
    {adminName}
  </span>
  {isSuperAdmin(admin) && (
    <span className="inline-flex items-center rounded-full bg-purple-100 px-2 py-0.5 text-xs font-semibold text-purple-700">
      Super
    </span>
  )}
</div>
```

---

## 11. Seed Script: Clean Slate + Super Admin

### `prisma/seed.ts`

```ts
import { PrismaClient } from "@prisma/client"
import bcrypt from "bcryptjs"

const prisma = new PrismaClient()

async function main() {
  const SUPER_ADMIN_EMAIL = "muhammadmasood2433@gmail.com"

  // Delete ALL admins except Super Admin
  await prisma.admin.deleteMany({
    where: { email: { not: SUPER_ADMIN_EMAIL } }
  })

  // Upsert Super Admin
  const passwordHash = await bcrypt.hash("changeme123", 10) // set a strong password in env
  await prisma.admin.upsert({
    where: { email: SUPER_ADMIN_EMAIL },
    update: { role: "SUPER_ADMIN", status: "ACTIVE", passwordHash },
    create: {
      email: SUPER_ADMIN_EMAIL,
      name: "Muhammad Masood",
      passwordHash,
      role: "SUPER_ADMIN",
      status: "ACTIVE"
    }
  })

  console.log("✅ Seed complete: Super Admin ready")
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())
```

> Run: `npx prisma db push && pnpm seed`

---

## 12. Validation Schemas

### `lib/validations/admin.ts` (add)

```ts
import { z } from "zod"

export const requestAdminAccessSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  confirmPassword: z.string()
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"]
})

export type RequestAdminAccessInput = z.infer<typeof requestAdminAccessSchema>
```

---

## 13. Error Handling Reference

| Error | Where Caught | Handling |
|-------|--------------|----------|
| Pending user accesses `/dashboard/**` | Middleware | Redirect → `/request-sent` |
| Rejected user signs in | Middleware | Redirect → `/login?error=rejected` |
| Non-Super Admin accesses `/dashboard/permissions` | Middleware + Page guard | Redirect → `/dashboard` |
| Super Admin tries to modify self | Server Action | Return `{ error: "Cannot modify yourself" }` |
| Duplicate email on request | `requestAdminAccess` | Return `{ error: "Account already exists" }` |
| Super Admin not seeded | Build/Dev | Seed script creates on `pnpm seed` |

---

## 14. Navigation Map (Additions)

```
/login                          → existing
  → "Request Access" link       → /request-access

/request-access                 → NEW: public request form
  → submit                      → redirect /login

/request-sent                   → NEW: pending user landing
  → "Back to Sign In"           → /login

/dashboard/permissions          → NEW: Super Admin only
  → Approve/Reject/Revoke       → server actions, revalidate page
```

---

## 15. Design System Compliance

| Token | Value |
|-------|-------|
| Super badge | `bg-purple-100 text-purple-700 rounded-full px-2 py-0.5 text-xs font-semibold` |
| Role badges | SUPER_ADMIN: `bg-purple-100 text-purple-700`; ADMIN: `bg-blue-100 text-blue-700` |
| Status badges | ACTIVE: `bg-green-100 text-green-700`; PENDING: `bg-yellow-100 text-yellow-700`; REJECTED: `bg-red-100 text-red-700` |
| Request sent icon | Blue circle with checkmark (`bg-blue-100 text-blue-600`) |
| Permissions table | Same card style: `rounded-2xl border border-slate-200 bg-white` |

---

## 16. Out of Scope

- Multiple Super Admins (only one hardcoded email)
- Email notifications on approve/reject
- Audit log of permission changes
- Password reset flow for pending/rejected users
- Google OAuth for new admin requests (credentials only for now)
- Role granularity beyond SUPER_ADMIN / ADMIN

---

## 18. Recent Rule Updates (Post-RFC Implementation)

### 18.1 Block Sign-In for Non-Active Admins

**Problem:** Users with `PENDING` or `REJECTED` status could still sign in immediately after requesting access, before Super Admin approval.

**Solution:** Added status checks in `lib/auth.ts`:

- **Credentials provider (`authorize` callback):** Returns `null` (auth failure) if `admin.status !== "ACTIVE"`
- **Google provider (`signIn` callback):** Returns `false` (blocks sign-in) for:
  - Existing admins with non-ACTIVE status
  - Newly created Google accounts (which default to `PENDING`)

```ts
// lib/auth.ts - Credentials authorize callback
if (admin.status !== "ACTIVE") {
  return null; // Triggers "Invalid email or password" error
}

// lib/auth.ts - Google signIn callback
if (existingAdmin) {
  if (existingAdmin.status !== "ACTIVE") return false;
  // ... link Google
} else {
  await prisma.admin.create({ ... }); // Creates as PENDING
  return false; // Blocks sign-in until approved
}
```

**Result:** Users see "Invalid email or password" (credentials) or are redirected back to login (Google) until Super Admin approves them (`status: ACTIVE`).

---

### 18.2 Fixed Unique Constraint on `googleId`

**Problem:** The `@unique` on nullable `googleId` field created a non-sparse unique index in MongoDB, treating `null` as a real value. Multiple email/password admins (all with `googleId: null`) caused "Unique constraint failed on `Admin_googleId_key`".

**Solution:** Removed `@unique` from `googleId` field in `prisma/schema.prisma`:

```prisma
// Before (broken)
googleId String? @unique

// After (fixed)
googleId String?
```

**Database change:** Ran `npx prisma db push` which dropped the non-sparse unique index `Admin_googleId_key`. Google OAuth accounts still get unique `googleId` values naturally; email/password accounts simply omit the field.

---

## 17. Implementation Checklist

### Database & Seed
- [ ] Update `prisma/schema.prisma` with `Role` + `AdminStatus` enums
- [ ] Run `npx prisma db push`
- [ ] Update `prisma/seed.ts` to delete all except Super Admin + upsert Super Admin
- [ ] Run `pnpm seed`

### Backend
- [ ] Update `lib/auth.ts` callbacks to include `role`/`status` in JWT/session
- [ ] Update `lib/session.ts` with typed `SessionAdmin`, `isSuperAdmin()`, `isActiveAdmin()`
- [ ] Create `lib/middleware.ts` with route protection matrix
- [ ] Update `lib/actions/auth.ts` — remove `signUpWithCredentials`, add `requestAdminAccess`, `getPendingAdmins`, `getAllAdmins`, `approveAdmin`, `rejectAdmin`, `revokeAdmin`
- [ ] Add `requestAdminAccessSchema` to `lib/validations/admin.ts`

### Frontend (Auth)
- [ ] Create `app/(auth)/request-access/page.tsx`
- [ ] Create `app/(auth)/request-sent/page.tsx`
- [ ] Update `app/(auth)/login/page.tsx` — add link to Request Access

### Frontend (Dashboard)
- [ ] Create `app/dashboard/permissions/page.tsx`
- [ ] Update `components/layout/Sidebar.tsx` — conditional Permissions link
- [ ] Update `components/layout/Topbar.tsx` — Super badge

### Verification
- [ ] `muhammadmasood2433@gmail.com` can sign in → sees Super badge → sees Permissions in sidebar → can approve/reject/revoke
- [ ] New email submits request → sees `/request-sent` → cannot access `/dashboard`
- [ ] After approval → can sign in → accesses `/dashboard` → no Permissions link
- [ ] Rejected user → sees error on login
- [ ] Non-Super Admin accessing `/dashboard/permissions` → redirected to `/dashboard`
- [ ] `npx tsc --noEmit` — no errors
- [ ] `pnpm lint` — no errors
- [ ] `pnpm build` — succeeds

---

(End of RFC-006)