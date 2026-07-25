# OrderFlow Admin Dashboard - Agent Guidelines

## Project Overview

OrderFlow is a **single full-stack Next.js application** — a command-center admin dashboard for an e-commerce store (product management, categories, orders, analytics). There is no separate backend service; the Next.js app itself is both frontend and backend.

| Layer              | Path                  | Description                                                           |
| ------------------ | --------------------- | --------------------------------------------------------------------- |
| **App Router**     | `app/`                | Pages, layouts, and Route Handlers (`app/api/`)                       |
| **Server Actions** | `lib/actions/`        | All mutations and form submissions — one file per feature             |
| **Validation**     | `lib/validations/`    | Zod schemas, one file per feature, shared by Server Actions and forms |
| **Database**       | `prisma/`             | Prisma schema, MongoDB models, migrations                             |
| **Shared**         | `lib/`, `components/` | Prisma client, auth config, session helper, shared UI                 |

### Tech Stack

- **Framework:** Next.js (App Router)
- **Database:** MongoDB via Prisma
- **Validation:** Zod
- **Mutations:** Server Actions (no separate REST/GraphQL API layer for internal CRUD)
- **Auth:** Auth.js (Credentials + Google providers)
- **Styling:** Tailwind CSS
- **Image uploads:** ImageKit

## Backend Location

**There is no separate backend app.** All server-side logic lives inside this same Next.js project:

- Mutations (create/update/delete, auth, uploads) → **Server Actions** in `lib/actions/`
- Anything that genuinely needs an HTTP endpoint (webhooks, third-party callbacks, Auth.js) → **Route Handlers** in `app/api/`
- Do not introduce a separate Express/NestJS server for this project — everything belongs in this app.

---

## Coding Principles

### DRY (Don't Repeat Yourself)

- **Avoid duplicate code at all costs.** Extract shared logic into utility functions, hooks, or Server Actions.
- If two features validate, format, or fetch data the same way, extract it into `lib/` rather than copy-pasting.
- Shared types (e.g. `Admin`, `Product`) should live in a shared `types/` or be inferred from Prisma/Zod — not redefined per feature.

### Functional Programming Only

- **Use functional components only.** No class-based components anywhere in the codebase.
- **Avoid Object-Oriented Programming (OOP) patterns** — no classes for business logic, no inheritance hierarchies, no `this` keyword usage.
- Prefer pure functions, composition, and hooks (`useActionState`, `useState`, custom hooks) over stateful objects.
- Server Actions are plain async functions — not methods on a class/service object.

### TypeScript Strictness

- **Never use `any` type.** Always provide proper, explicit types.
- **Never use `unknown` type.** Always provide proper types.
- Every Server Action's input **must** be validated with a Zod schema before touching Prisma — never trust `FormData` or client input directly.
- Derive types from Zod (`z.infer<typeof schema>`) or Prisma (`Prisma.AdminGetPayload<...>`) instead of hand-writing duplicate interfaces.
- Avoid `@ts-ignore` and `@ts-expect-error` — fix the type issue instead.
- Ensure all code passes the `typecheck` command without errors.

### Server Actions Conventions

- Every Server Action starts with `"use server"` and validates its input with Zod as the first line of logic.
- Return a typed state object (e.g. `{ error?: string; fieldErrors?: Record<string, string> }`) for form actions used with `useActionState` — do not throw raw errors back to the client.
- Only rethrow errors that are `AuthError` (or similarly expected) after logging; unexpected errors should `throw` so Next.js error boundaries can handle them — never swallow an error silently.
- Keep one Server Action file per feature (`lib/actions/auth.ts`, `lib/actions/products.ts`, etc.) — do not create one giant `actions.ts`.

### Prisma Conventions

- Use the single shared client from `lib/prisma.ts` — never instantiate `new PrismaClient()` elsewhere.
- No raw MongoDB queries unless Prisma genuinely cannot express the query — prefer Prisma's query API.
- Schema changes go through `prisma/schema.prisma` + `npx prisma db push` (or `migrate` once the project is further along) — never edit data shape by hand in MongoDB Atlas.

---

## Commands

| Command               | Purpose                                            |
| --------------------- | -------------------------------------------------- |
| `pnpm dev`            | Start the Next.js app in dev mode                  |
| `pnpm build`          | Build the app for production                       |
| `pnpm lint`           | Run ESLint across the project                      |
| `pnpm format`         | Check Prettier formatting across all files         |
| `pnpm typecheck`      | Run `tsc --noEmit`                                 |
| `npx prisma generate` | Regenerate the Prisma client after a schema change |
| `npx prisma db push`  | Push schema changes to MongoDB (dev)               |
| `npx prisma studio`   | Browse/edit MongoDB data visually                  |

---

## CI Checks

Before pushing code or marking a task as done, ensure the following pass:

1. **`pnpm typecheck`** — No TypeScript errors. No `any` types, no unresolved types.
2. **`pnpm lint`** — No ESLint warnings or errors.
3. **`pnpm format`** — All files are formatted according to Prettier config.

If any of these fail, **fix the issue before proceeding**. Do not suppress errors or add workarounds that bypass these checks.

---

## Architecture — Plug & Play Features

- **Every feature must be self-contained and independent.** Auth, Products, Categories, Orders, and Analytics should each be removable by deleting their folder/module with minimal tweaks elsewhere.
- A feature owns its own:
  - Server Actions (`lib/actions/<feature>.ts`)
  - Validation schemas (`lib/validations/<feature>.ts`)
  - Components (`components/<feature>/`)
  - Pages (`app/(dashboard)/<feature>/`)
- Avoid tight coupling between features — Products should not import directly from Orders, and vice versa.
- Shared dependencies (Prisma client, Auth.js config, session helper, ImageKit client, shared UI like buttons/inputs) live in `lib/` or `components/ui/` — not inside any specific feature folder.
- If a feature needs data from another (e.g. Orders needs Product names), go through a well-defined function (e.g. `getProductById()`) or the database directly — not by importing another feature's internal components or actions.
- When adding a new feature, ask: _"Can I remove this entire folder later without breaking unrelated parts of the app?"_ If not, refactor.

---

## General Rules

- Always read existing code in the relevant area before making changes — check how the Auth feature (`lib/actions/auth.ts`, `lib/validations/admin.ts`) is structured before adding a new feature, and follow the same pattern.
- Follow the existing patterns and conventions already in the codebase.
- Keep functions small and focused — single responsibility principle.
- Write self-documenting code with clear variable and function names.
- Prefer named exports over default exports (except for Next.js page/layout components, which Next.js requires as default exports).
- Do not install new dependencies without explicit approval.
- Match the existing Tailwind design tokens (see the relevant feature's RFC "Design System Compliance" section) instead of inventing new colors/spacing ad hoc.
