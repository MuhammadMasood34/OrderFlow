# RFC-002: Product Management (Add / Edit / Delete Products)

**Author:** Masood
**Status:** Draft
**Created:** July 2026
**Depends on:** RFC-001 (Admin Authentication) — reuses `getCurrentAdmin()`, `middleware.ts`, the `Admin` model, `lib/prisma.ts`, and the Tailwind design tokens established there.
**Target:** Full-stack Next.js app (`app/`, `prisma/`, `lib/`)

---

## 1. Goal & Motivation

### Goals

- Let a signed-in admin **add, edit, and delete products** — the second feature from the project's feature list, and the first one to actually live behind the `/dashboard` wall built in RFC-001.
- Support **multiple product images per product**, uploaded directly to ImageKit from the browser (not proxied through the server), matching the stack decision from the kickoff.
- Introduce the **shared dashboard shell** (sidebar + topbar) shown in the reference screenshot — this isn't Products-specific, but Products is the first feature that needs somewhere to live, so it's built here as a shared layer per `AGENTS.md`'s "shared dependencies live in a shared layer" rule.
- Keep the feature **self-contained and pluggable**: everything Products-specific lives under `lib/actions/products.ts`, `lib/validations/products.ts`, and `components/products/`, per the Plug & Play Architecture rule in `AGENTS.md`.

### Motivation

Product CRUD is the core of the admin dashboard — every other planned feature (categories, orders, analytics) either depends on Products existing (orders reference products, analytics aggregates product sales) or sits alongside it in the same shell. Building the dashboard shell now, rather than per-feature, means Categories and Orders (future RFCs) just add a nav item and a route — they don't rebuild the sidebar.

### Assumptions Carried From the Screenshot

- The sidebar in the reference UI shows **Dashboard, Products, Categories, Orders**. Only **Products** is implemented in this RFC. Categories and Orders nav items are included now for visual consistency with the design, but their routes don't exist yet — they'll be built in later RFCs. Clicking them before then will 404; that's expected during active development, not a bug to fix here.
- The topbar's global search ("Search products, orders, customers...") is part of the shared shell, but full cross-entity search is out of scope for this RFC — see Section 15.

---

## 2. Overview

### New Pages

| Screen File                                 | Route                           | Purpose                                                                    |
| ------------------------------------------- | ------------------------------- | -------------------------------------------------------------------------- |
| `app/dashboard/products/page.tsx`           | `/dashboard/products`           | Product list — table of all products, search, add/edit/delete entry points |
| `app/dashboard/products/new/page.tsx`       | `/dashboard/products/new`       | Add product form                                                           |
| `app/dashboard/products/[id]/edit/page.tsx` | `/dashboard/products/[id]/edit` | Edit product form, pre-filled                                              |

### Modified Pages

| File                                    | Change                                                                                                    |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `app/dashboard/page.tsx` (from RFC-001) | No content change — now renders **inside** the new `app/dashboard/layout.tsx` shell instead of standalone |

### New Route Handlers

| File                           | Route              | Purpose                                                                                        |
| ------------------------------ | ------------------ | ---------------------------------------------------------------------------------------------- |
| `app/api/upload-auth/route.ts` | `/api/upload-auth` | Returns short-lived ImageKit auth params so the browser can upload images directly to ImageKit |

### New Server Actions

| File                        | Purpose                                                                                                                             |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `lib/actions/products.ts`   | `createProduct()`, `updateProduct()`, `deleteProduct()`, `getProducts()`, `getProductById()`                                        |
| `lib/actions/categories.ts` | `createCategory()`, `getCategories()` — minimal, just enough for the product form's category picker (full Category CRUD is RFC-003) |

### New Lib / Config Files

| File                   | Purpose                                                                                    |
| ---------------------- | ------------------------------------------------------------------------------------------ |
| `lib/imagekit.ts`      | Server-side ImageKit instance + auth-params helper                                         |
| `lib/constants/nav.ts` | Sidebar nav items (icon, label, href) — shared, extended by every future dashboard feature |

### New Prisma Models

| Model      | Purpose                                                                                                     |
| ---------- | ----------------------------------------------------------------------------------------------------------- |
| `Product`  | name, slug, description, price, stock, images, category, status                                             |
| `Category` | Minimal — `name` only. Full management is RFC-003; this RFC just needs something for products to belong to. |

### New Validation Schema

| File                          | Purpose                                        |
| ----------------------------- | ---------------------------------------------- |
| `lib/validations/products.ts` | `productSchema` — Zod schema for create/update |

---

## 3. Architecture Diagrams

### Page / Route Flow

```mermaid
graph TD
    A["/dashboard (layout.tsx)"] --> B["Sidebar: Dashboard / Products / Categories / Orders"]
    B -->|"Products"| C["/dashboard/products"]

    C -->|"Add product"| D["/dashboard/products/new"]
    C -->|"Edit icon on row"| E["/dashboard/products/[id]/edit"]
    C -->|"Delete icon on row"| F["DeleteProductDialog (confirm)"]

    D -->|"Submit"| G["createProduct() Server Action"]
    E -->|"Submit"| H["updateProduct() Server Action"]
    F -->|"Confirm"| I["deleteProduct() Server Action"]

    G --> C
    H --> C
    I --> C
```

### Create Product Sequence (Direct-to-ImageKit Upload)

Images upload straight from the browser to ImageKit — they never pass through a Server Action's body, which avoids Next.js's request body size limits and gives real upload progress.

```mermaid
sequenceDiagram
    participant Admin
    participant Form as ProductForm (client)
    participant Uploader as ImageUploader (client)
    participant AuthRoute as /api/upload-auth
    participant ImageKit as ImageKit CDN
    participant Action as createProduct()
    participant DB as MongoDB (Prisma)

    Admin->>Form: Fill name, price, stock, description, category
    Admin->>Uploader: Select image file(s)
    Uploader->>AuthRoute: GET auth params
    AuthRoute-->>Uploader: { signature, token, expire, publicKey }
    Uploader->>ImageKit: Upload file directly (with auth params)
    ImageKit-->>Uploader: { url, fileId }
    Uploader-->>Form: Add { url, fileId } to images[]

    Admin->>Form: Click "Save product"
    Form->>Action: submit (Server Action) with fields + images[]
    Action->>Action: Zod-validate productSchema
    Action->>DB: Product.create({ ...fields, images })
    DB-->>Action: new Product
    Action-->>Form: redirect('/dashboard/products')
```

### Edit Product Sequence

```mermaid
sequenceDiagram
    participant Admin
    participant EditPage as /dashboard/products/[id]/edit
    participant DB as MongoDB (Prisma)
    participant Form as ProductForm (client, pre-filled)
    participant Action as updateProduct()

    Admin->>EditPage: Navigate to edit a product
    EditPage->>DB: getProductById(id)
    DB-->>EditPage: Product record
    EditPage->>Form: Render pre-filled with existing values + images

    Admin->>Form: Change fields / add or remove images
    Admin->>Form: Click "Save changes"
    Form->>Action: submit (Server Action) with id + updated fields
    Action->>Action: Zod-validate productSchema
    Action->>DB: Product.update({ where: { id }, data })
    DB-->>Action: updated Product
    Action-->>Form: redirect('/dashboard/products')
```

### Delete Product Sequence

```mermaid
sequenceDiagram
    participant Admin
    participant Table as ProductsTable
    participant Dialog as DeleteProductDialog
    participant Action as deleteProduct()
    participant ImageKit as ImageKit CDN
    participant DB as MongoDB (Prisma)

    Admin->>Table: Click delete icon on a row
    Table->>Dialog: Open confirm dialog with product name
    Admin->>Dialog: Confirm delete
    Dialog->>Action: submit (Server Action) with productId

    Action->>DB: findUnique({ id }) — get image fileIds
    DB-->>Action: Product { images: [{ fileId }, ...] }
    loop each image
        Action->>ImageKit: deleteFile(fileId) — best-effort, errors logged not thrown
    end
    Action->>DB: Product.delete({ where: { id } })
    DB-->>Action: deleted
    Action-->>Table: revalidate → row removed from list
```

---

## 4. Folder Structure

Extends the RFC-001 structure — new items marked `NEW`, one modified item marked `MODIFIED`.

```text
app/
├── login/                                (RFC-001)
├── signup/                               (RFC-001)
├── dashboard/
│   ├── layout.tsx                        ← NEW: shared shell — Sidebar + Topbar, wraps every /dashboard/* route
│   ├── page.tsx                          ← MODIFIED (RFC-001): unchanged content, now renders inside the shell
│   └── products/
│       ├── page.tsx                      ← NEW: product list/table
│       ├── new/
│       │   └── page.tsx                  ← NEW: add product form
│       └── [id]/
│           └── edit/
│               └── page.tsx              ← NEW: edit product form
└── api/
    ├── auth/[...nextauth]/route.ts       (RFC-001)
    └── upload-auth/
        └── route.ts                      ← NEW: ImageKit auth params endpoint

lib/
├── auth.ts, prisma.ts, session.ts        (RFC-001, unchanged)
├── imagekit.ts                           ← NEW: server-side ImageKit instance
├── actions/
│   ├── auth.ts                           (RFC-001)
│   ├── products.ts                       ← NEW: product CRUD Server Actions
│   └── categories.ts                     ← NEW: minimal createCategory()/getCategories()
├── validations/
│   ├── admin.ts                          (RFC-001)
│   └── products.ts                       ← NEW: productSchema
└── constants/
    ├── brand.ts                          (RFC-001)
    └── nav.ts                            ← NEW: sidebar nav item list

components/
├── auth/                                 (RFC-001: BrandPanel, GoogleButton, LoginForm, SignUpForm)
├── layout/
│   ├── DashboardShell.tsx                ← NEW: client wrapper — holds mobile sidebar open/close state
│   ├── Sidebar.tsx                       ← NEW: nav list, active-route highlighting
│   └── Topbar.tsx                        ← NEW: search bar, notifications, admin avatar, mobile menu button
└── products/
    ├── ProductsTable.tsx                 ← NEW: desktop table / mobile card list
    ├── ProductForm.tsx                   ← NEW: shared by Add and Edit pages
    ├── ImageUploader.tsx                 ← NEW: direct-to-ImageKit multi-image upload
    ├── DeleteProductDialog.tsx           ← NEW: confirm-before-delete modal
    └── ProductStatusBadge.tsx            ← NEW: small colored status pill

prisma/
└── schema.prisma                         ← MODIFIED: add Product, Category models
```

---

## 5. Database Schema

### `prisma/schema.prisma` (additions)

```prisma
// --- Admin and Role already defined in RFC-001, unchanged ---

type ProductImage {
  url    String
  fileId String // ImageKit's file id — required to delete the file later
}

enum ProductStatus {
  ACTIVE
  DRAFT
  ARCHIVED
}

model Product {
  id          String        @id @default(auto()) @map("_id") @db.ObjectId
  name        String
  slug        String        @unique
  description String
  price       Float
  stock       Int
  images      ProductImage[]
  categoryId  String?       @db.ObjectId
  category    Category?     @relation(fields: [categoryId], references: [id])
  status      ProductStatus @default(ACTIVE)
  createdAt   DateTime      @default(now())
  updatedAt   DateTime      @updatedAt
}

model Category {
  id       String    @id @default(auto()) @map("_id") @db.ObjectId
  name     String    @unique
  products Product[]
}
```

> **Why `images` is `ProductImage[]` and not `String[]`:** deleting a product should also clean up its files on ImageKit, and ImageKit's delete API needs the `fileId`, not just the URL. Storing both as an embedded object (MongoDB handles this natively via Prisma's `type`) means `deleteProduct()` doesn't need a second lookup or a separate mapping table.

> **Why `Category` is minimal here:** Products need _something_ to belong to, but building full category management (reordering, images, nested categories) is its own RFC. This RFC only adds `createCategory()` and `getCategories()` — just enough for an inline "+ New category" option in the product form.

---

## 6. Environment Variables

```
# Existing from RFC-001
DATABASE_URL="..."
AUTH_SECRET="..."
AUTH_URL="..."
AUTH_GOOGLE_ID="..."
AUTH_GOOGLE_SECRET="..."

# New — ImageKit (from your ImageKit dashboard)
IMAGEKIT_PUBLIC_KEY="public_xxxxxxxxxxxxxxxxxxxx"
IMAGEKIT_PRIVATE_KEY="private_xxxxxxxxxxxxxxxxxxxx"
IMAGEKIT_URL_ENDPOINT="https://ik.imagekit.io/your_imagekit_id"


```

> `IMAGEKIT_PRIVATE_KEY` is server-only — it's what signs the upload auth params in `lib/imagekit.ts`. It must never be prefixed `NEXT_PUBLIC_` or shipped to the client.

---

## 7. Validation Schema

### `lib/validations/products.ts`

```typescript
import { z } from "zod";

export const productImageSchema = z.object({
  url: z.string().url(),
  fileId: z.string().min(1),
});

export const productSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(120),
  description: z.string().min(10, "Description must be at least 10 characters"),
  price: z.coerce.number().positive("Price must be greater than 0"),
  stock: z.coerce.number().int().min(0, "Stock can't be negative"),
  categoryId: z.string().min(1, "Select a category"),
  images: z.array(productImageSchema).min(1, "Add at least one product image"),
  status: z.enum(["ACTIVE", "DRAFT", "ARCHIVED"]).default("ACTIVE"),
});

export type ProductInput = z.infer<typeof productSchema>;

export const categorySchema = z.object({
  name: z
    .string()
    .min(2, "Category name must be at least 2 characters")
    .max(60),
});

export type CategoryInput = z.infer<typeof categorySchema>;
```

---

## 8. Backend: ImageKit + Server Actions

### `lib/imagekit.ts`

```typescript
import ImageKit from "imagekit";

export const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY!,
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY!,
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT!,
});

export function getUploadAuthParams() {
  // Short-lived signature — safe to expose, expires in a few minutes
  return imagekit.getAuthenticationParameters();
}
```

### `app/api/upload-auth/route.ts`

A Route Handler (not a Server Action) because the ImageKit browser SDK expects to `fetch()` this from an `authenticator` callback.

```typescript
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getUploadAuthParams } from "@/lib/imagekit";

export async function GET() {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const params = getUploadAuthParams();
  return NextResponse.json(params);
}
```

### `lib/actions/categories.ts`

```typescript
"use server";

import { prisma } from "@/lib/prisma";
import { categorySchema } from "@/lib/validations/products";
import { getCurrentAdmin } from "@/lib/session";

export async function getCategories() {
  return prisma.category.findMany({ orderBy: { name: "asc" } });
}

export async function createCategory(name: string) {
  const admin = await getCurrentAdmin();
  if (!admin) throw new Error("Unauthorized");

  const parsed = categorySchema.safeParse({ name });
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid category name",
    };
  }

  const category = await prisma.category.create({
    data: { name: parsed.data.name },
  });
  return { category };
}
```

### `lib/actions/products.ts`

```typescript
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { imagekit } from "@/lib/imagekit";
import { getCurrentAdmin } from "@/lib/session";
import { productSchema, type ProductInput } from "@/lib/validations/products";

function slugify(name: string) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export interface ProductActionState {
  error?: string;
  fieldErrors?: Record<string, string>;
}

export async function getProducts(searchTerm?: string) {
  return prisma.product.findMany({
    where: searchTerm
      ? { name: { contains: searchTerm, mode: "insensitive" } }
      : undefined,
    include: { category: true },
    orderBy: { createdAt: "desc" },
  });
}

export async function getProductById(id: string) {
  return prisma.product.findUnique({
    where: { id },
    include: { category: true },
  });
}

export async function createProduct(
  _prevState: ProductActionState,
  input: ProductInput,
): Promise<ProductActionState> {
  const admin = await getCurrentAdmin();
  if (!admin) return { error: "Unauthorized" };

  const parsed = productSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[issue.path[0] as string] = issue.message;
    return { fieldErrors };
  }

  const baseSlug = slugify(parsed.data.name);
  const existing = await prisma.product.findFirst({
    where: { slug: baseSlug },
  });
  const slug = existing ? `${baseSlug}-${Date.now()}` : baseSlug;

  await prisma.product.create({
    data: { ...parsed.data, slug },
  });

  revalidatePath("/dashboard/products");
  redirect("/dashboard/products");
}

export async function updateProduct(
  productId: string,
  _prevState: ProductActionState,
  input: ProductInput,
): Promise<ProductActionState> {
  const admin = await getCurrentAdmin();
  if (!admin) return { error: "Unauthorized" };

  const parsed = productSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[issue.path[0] as string] = issue.message;
    return { fieldErrors };
  }

  await prisma.product.update({
    where: { id: productId },
    data: parsed.data,
  });

  revalidatePath("/dashboard/products");
  redirect("/dashboard/products");
}

export async function deleteProduct(
  productId: string,
): Promise<{ error?: string }> {
  const admin = await getCurrentAdmin();
  if (!admin) return { error: "Unauthorized" };

  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) return { error: "Product not found" };

  // Best-effort cleanup — a failed ImageKit delete should never block removing the product record
  await Promise.allSettled(
    product.images.map((image) => imagekit.deleteFile(image.fileId)),
  );

  await prisma.product.delete({ where: { id: productId } });

  revalidatePath("/dashboard/products");
  return {};
}
```

> **Note on `createProduct`/`updateProduct` signatures:** they take the parsed object directly (not `FormData`) because `ProductForm` builds the `images[]` array client-side as files upload — a plain `FormData` can't hold nested objects like `{ url, fileId }`. They're still `"use server"` Server Actions, just invoked with `startTransition(() => createProduct(state, data))` from the client (see `ProductForm` below) instead of a raw `<form action={...}>`.

---

## 9. Frontend: Shared Dashboard Shell

### `lib/constants/nav.ts`

```typescript
import {
  LayoutGrid,
  Package,
  Tag,
  ShoppingCart,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutGrid },
  { label: "Products", href: "/dashboard/products", icon: Package },
  { label: "Categories", href: "/dashboard/categories", icon: Tag },
  { label: "Orders", href: "/dashboard/orders", icon: ShoppingCart },
];
```

### `components/layout/Sidebar.tsx`

```tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Box } from "lucide-react";
import { NAV_ITEMS } from "@/lib/constants/nav";

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex h-full w-64 flex-col bg-slate-950 text-white">
      <div className="flex items-center gap-3 px-6 py-6">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600">
          <Box className="h-5 w-5" />
        </span>
        <div>
          <p className="text-sm font-semibold leading-tight">OrderFlow</p>
          <p className="text-xs text-slate-400">Admin Console</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {NAV_ITEMS.map(({ label, href, icon: Icon }) => {
          const isActive =
            href === "/dashboard"
              ? pathname === href
              : pathname.startsWith(href);

          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? "bg-blue-600 text-white"
                  : "text-slate-300 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
```

### `components/layout/Topbar.tsx`

```tsx
"use client";

import { Bell, Menu, Search } from "lucide-react";

interface TopbarProps {
  adminName: string;
  adminImage: string | null;
  onMenuClick: () => void;
}

export function Topbar({ adminName, adminImage, onMenuClick }: TopbarProps) {
  const initials = adminName
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <header className="flex items-center gap-4 border-b border-slate-200 bg-white px-4 py-3 lg:px-6">
      <button
        type="button"
        onClick={onMenuClick}
        className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
        aria-label="Open menu"
      >
        <Menu className="h-5 w-5" />
      </button>

      <div className="hidden flex-1 items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 sm:flex sm:max-w-md">
        <Search className="h-4 w-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search products, orders, customers..."
          className="w-full bg-transparent text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
        />
      </div>

      <div className="ml-auto flex items-center gap-4">
        <button
          type="button"
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          aria-label="Notifications"
        >
          <Bell className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2">
          {adminImage ? (
            <img
              src={adminImage}
              alt={adminName}
              className="h-8 w-8 rounded-full"
            />
          ) : (
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">
              {initials}
            </span>
          )}
          <span className="hidden text-sm font-medium text-slate-700 sm:inline">
            {adminName}
          </span>
        </div>
      </div>
    </header>
  );
}
```

### `components/layout/DashboardShell.tsx`

The sidebar needs open/close state on mobile, so this thin client wrapper sits between the server `layout.tsx` and the two presentational components above.

```tsx
"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

interface DashboardShellProps {
  adminName: string;
  adminImage: string | null;
  children: React.ReactNode;
}

export function DashboardShell({
  adminName,
  adminImage,
  children,
}: DashboardShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <div className="hidden lg:block">
        <Sidebar />
      </div>

      {/* Mobile sidebar — slide-in drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative flex h-full w-64">
            <Sidebar />
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="absolute right-3 top-6 rounded-lg p-1 text-white/70 hover:text-white"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          adminName={adminName}
          adminImage={adminImage}
          onMenuClick={() => setMobileNavOpen(true)}
        />
        <main className="flex-1 overflow-x-hidden p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
```

### `app/dashboard/layout.tsx`

```tsx
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/session";
import { DashboardShell } from "@/components/layout/DashboardShell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/login"); // belt-and-suspenders — middleware already covers this

  return (
    <DashboardShell adminName={admin.name} adminImage={admin.image}>
      {children}
    </DashboardShell>
  );
}
```

> **Responsive behavior:** the sidebar is `hidden lg:block` (permanently visible ≥1024px) and becomes a slide-in drawer below that, toggled by the hamburger button in `Topbar`. The topbar's search input hides below the `sm` breakpoint to leave room for the menu button and avatar on narrow phones. `main` uses `overflow-x-hidden` so a wide table can't force the whole page to scroll horizontally — the table itself scrolls instead (see `ProductsTable` below).

---

## 10. Frontend: Products Feature

### `components/products/ProductStatusBadge.tsx`

```tsx
const STATUS_STYLES: Record<string, string> = {
  ACTIVE: "bg-green-100 text-green-700",
  DRAFT: "bg-slate-100 text-slate-600",
  ARCHIVED: "bg-red-100 text-red-700",
};

export function ProductStatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[status]}`}
    >
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  );
}
```

### `components/products/ImageUploader.tsx`

```tsx
"use client";

import { useRef, useState } from "react";
import { upload } from "@imagekit/next";
import { X, Upload, Loader2 } from "lucide-react";

export interface UploadedImage {
  url: string;
  fileId: string;
}

interface ImageUploaderProps {
  images: UploadedImage[];
  onChange: (images: UploadedImage[]) => void;
}

export function ImageUploader({ images, onChange }: ImageUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError(null);

    try {
      const authRes = await fetch("/api/upload-auth");
      if (!authRes.ok) throw new Error("Could not authorize upload");
      const auth = await authRes.json();

      const uploaded: UploadedImage[] = [];
      for (const file of Array.from(files)) {
        const result = await upload({
          file,
          fileName: file.name,
          folder: "/products",
          publicKey: process.env.NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY!,
          signature: auth.signature,
          token: auth.token,
          expire: auth.expire,
        });
        uploaded.push({ url: result.url!, fileId: result.fileId! });
      }

      onChange([...images, ...uploaded]);
    } catch {
      setError("Upload failed. Please try again.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function removeImage(fileId: string) {
    onChange(images.filter((image) => image.fileId !== fileId));
  }

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        {images.map((image) => (
          <div
            key={image.fileId}
            className="group relative h-20 w-20 overflow-hidden rounded-lg border border-slate-200"
          >
            <img
              src={image.url}
              alt=""
              className="h-full w-full object-cover"
            />
            <button
              type="button"
              onClick={() => removeImage(image.fileId)}
              className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white opacity-0 transition group-hover:opacity-100"
              aria-label="Remove image"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 text-slate-400 hover:border-blue-400 hover:text-blue-500 disabled:cursor-not-allowed"
        >
          {uploading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Upload className="h-5 w-5" />
          )}
          <span className="text-xs">{uploading ? "Uploading" : "Add"}</span>
        </button>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}
```

### `components/products/ProductForm.tsx`

Shared by the Add and Edit pages — the only difference is whether `initialValues`/`productId` are passed in.

```tsx
"use client";

import { useState, useTransition } from "react";
import {
  createProduct,
  updateProduct,
  type ProductActionState,
} from "@/lib/actions/products";
import { ImageUploader, type UploadedImage } from "./ImageUploader";

interface CategoryOption {
  id: string;
  name: string;
}

interface ProductFormProps {
  productId?: string;
  categories: CategoryOption[];
  initialValues?: {
    name: string;
    description: string;
    price: number;
    stock: number;
    categoryId: string;
    images: UploadedImage[];
    status: "ACTIVE" | "DRAFT" | "ARCHIVED";
  };
}

const emptyState: ProductActionState = {};

export function ProductForm({
  productId,
  categories,
  initialValues,
}: ProductFormProps) {
  const [images, setImages] = useState<UploadedImage[]>(
    initialValues?.images ?? [],
  );
  const [state, setState] = useState<ProductActionState>(emptyState);
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    const input = {
      name: formData.get("name") as string,
      description: formData.get("description") as string,
      price: formData.get("price") as string,
      stock: formData.get("stock") as string,
      categoryId: formData.get("categoryId") as string,
      status: formData.get("status") as "ACTIVE" | "DRAFT" | "ARCHIVED",
      images,
    };

    startTransition(async () => {
      const result = productId
        ? await updateProduct(productId, emptyState, input as never)
        : await createProduct(emptyState, input as never);
      if (result) setState(result);
    });
  }

  return (
    <form action={handleSubmit} className="max-w-2xl space-y-6">
      <div>
        <label className="text-sm font-medium text-slate-700">
          Product images
        </label>
        <div className="mt-2">
          <ImageUploader images={images} onChange={setImages} />
        </div>
        {state.fieldErrors?.images && (
          <p className="mt-1 text-xs text-red-600">
            {state.fieldErrors.images}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="name" className="text-sm font-medium text-slate-700">
          Name
        </label>
        <input
          id="name"
          name="name"
          defaultValue={initialValues?.name}
          required
          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        {state.fieldErrors?.name && (
          <p className="mt-1 text-xs text-red-600">{state.fieldErrors.name}</p>
        )}
      </div>

      <div>
        <label
          htmlFor="description"
          className="text-sm font-medium text-slate-700"
        >
          Description
        </label>
        <textarea
          id="description"
          name="description"
          rows={4}
          defaultValue={initialValues?.description}
          required
          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        {state.fieldErrors?.description && (
          <p className="mt-1 text-xs text-red-600">
            {state.fieldErrors.description}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="price" className="text-sm font-medium text-slate-700">
            Price
          </label>
          <input
            id="price"
            name="price"
            type="number"
            step="0.01"
            min="0"
            defaultValue={initialValues?.price}
            required
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          {state.fieldErrors?.price && (
            <p className="mt-1 text-xs text-red-600">
              {state.fieldErrors.price}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="stock" className="text-sm font-medium text-slate-700">
            Stock
          </label>
          <input
            id="stock"
            name="stock"
            type="number"
            min="0"
            defaultValue={initialValues?.stock}
            required
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          {state.fieldErrors?.stock && (
            <p className="mt-1 text-xs text-red-600">
              {state.fieldErrors.stock}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="categoryId"
            className="text-sm font-medium text-slate-700"
          >
            Category
          </label>
          <select
            id="categoryId"
            name="categoryId"
            defaultValue={initialValues?.categoryId}
            required
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="">Select a category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          {state.fieldErrors?.categoryId && (
            <p className="mt-1 text-xs text-red-600">
              {state.fieldErrors.categoryId}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="status"
            className="text-sm font-medium text-slate-700"
          >
            Status
          </label>
          <select
            id="status"
            name="status"
            defaultValue={initialValues?.status ?? "ACTIVE"}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="ACTIVE">Active</option>
            <option value="DRAFT">Draft</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </div>
      </div>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Saving…" : productId ? "Save changes" : "Save product"}
      </button>
    </form>
  );
}
```

### `components/products/DeleteProductDialog.tsx`

```tsx
"use client";

import { useState, useTransition } from "react";
import { Trash2, X } from "lucide-react";
import { deleteProduct } from "@/lib/actions/products";

export function DeleteProductDialog({
  productId,
  productName,
}: {
  productId: string;
  productName: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleConfirm() {
    startTransition(async () => {
      await deleteProduct(productId);
      setOpen(false);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
        aria-label={`Delete ${productName}`}
      >
        <Trash2 className="h-4 w-4" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setOpen(false)}
          />
          <div className="relative w-full max-w-sm rounded-2xl bg-white p-6 shadow-lg">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>

            <h3 className="text-base font-semibold text-slate-900">
              Delete product
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              Are you sure you want to delete{" "}
              <span className="font-medium text-slate-700">{productName}</span>?
              This can't be undone.
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={pending}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {pending ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
```

### `components/products/ProductsTable.tsx`

Renders as a real table on larger screens and a stacked card list on small ones — the same data, two layouts, so nothing scrolls off-screen on a phone.

```tsx
import Link from "next/link";
import { Pencil } from "lucide-react";
import { ProductStatusBadge } from "./ProductStatusBadge";
import { DeleteProductDialog } from "./DeleteProductDialog";

interface ProductRow {
  id: string;
  name: string;
  images: { url: string }[];
  category: { name: string } | null;
  price: number;
  stock: number;
  status: string;
}

export function ProductsTable({ products }: { products: ProductRow[] }) {
  if (products.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        No products yet. Click "Add product" to create your first one.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {/* Desktop table */}
      <table className="hidden w-full text-left text-sm md:table">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3 font-medium">Product</th>
            <th className="px-4 py-3 font-medium">Category</th>
            <th className="px-4 py-3 font-medium">Price</th>
            <th className="px-4 py-3 font-medium">Stock</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 font-medium text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {products.map((product) => (
            <tr key={product.id}>
              <td className="flex items-center gap-3 px-4 py-3">
                <img
                  src={product.images[0]?.url}
                  alt=""
                  className="h-10 w-10 rounded-lg border border-slate-200 object-cover"
                />
                <span className="font-medium text-slate-800">
                  {product.name}
                </span>
              </td>
              <td className="px-4 py-3 text-slate-600">
                {product.category?.name ?? "—"}
              </td>
              <td className="px-4 py-3 text-slate-600">
                ${product.price.toFixed(2)}
              </td>
              <td className="px-4 py-3 text-slate-600">{product.stock}</td>
              <td className="px-4 py-3">
                <ProductStatusBadge status={product.status} />
              </td>
              <td className="px-4 py-3">
                <div className="flex justify-end gap-1">
                  <Link
                    href={`/dashboard/products/${product.id}/edit`}
                    className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    aria-label={`Edit ${product.name}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </Link>
                  <DeleteProductDialog
                    productId={product.id}
                    productName={product.name}
                  />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Mobile card list */}
      <div className="divide-y divide-slate-100 md:hidden">
        {products.map((product) => (
          <div key={product.id} className="flex items-center gap-3 p-4">
            <img
              src={product.images[0]?.url}
              alt=""
              className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-slate-800">
                {product.name}
              </p>
              <p className="text-xs text-slate-500">
                {product.category?.name ?? "—"} · ${product.price.toFixed(2)} ·{" "}
                {product.stock} in stock
              </p>
              <div className="mt-1">
                <ProductStatusBadge status={product.status} />
              </div>
            </div>
            <div className="flex shrink-0 gap-1">
              <Link
                href={`/dashboard/products/${product.id}/edit`}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label={`Edit ${product.name}`}
              >
                <Pencil className="h-4 w-4" />
              </Link>
              <DeleteProductDialog
                productId={product.id}
                productName={product.name}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
```

### `app/dashboard/products/page.tsx`

```tsx
import Link from "next/link";
import { Plus } from "lucide-react";
import { getProducts } from "@/lib/actions/products";
import { ProductsTable } from "@/components/products/ProductsTable";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const products = await getProducts(q);

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Products</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your product catalog.
          </p>
        </div>
        <Link
          href="/dashboard/products/new"
          className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Add product
        </Link>
      </div>

      <div className="mt-6">
        <ProductsTable products={products} />
      </div>
    </div>
  );
}
```

### `app/dashboard/products/new/page.tsx`

```tsx
import { getCategories } from "@/lib/actions/categories";
import { ProductForm } from "@/components/products/ProductForm";

export default async function NewProductPage() {
  const categories = await getCategories();

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900">Add product</h1>
      <p className="mt-1 text-sm text-slate-500">
        Fill in the details below to add a new product.
      </p>

      <div className="mt-6">
        <ProductForm categories={categories} />
      </div>
    </div>
  );
}
```

### `app/dashboard/products/[id]/edit/page.tsx`

```tsx
import { notFound } from "next/navigation";
import { getProductById } from "@/lib/actions/products";
import { getCategories } from "@/lib/actions/categories";
import { ProductForm } from "@/components/products/ProductForm";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [product, categories] = await Promise.all([
    getProductById(id),
    getCategories(),
  ]);

  if (!product) notFound();

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900">Edit product</h1>
      <p className="mt-1 text-sm text-slate-500">
        Update the details for {product.name}.
      </p>

      <div className="mt-6">
        <ProductForm
          productId={product.id}
          categories={categories}
          initialValues={{
            name: product.name,
            description: product.description,
            price: product.price,
            stock: product.stock,
            categoryId: product.categoryId ?? "",
            images: product.images,
            status: product.status,
          }}
        />
      </div>
    </div>
  );
}
```

---

## 11. Error Handling Reference

| Error                                                                   | Where It's Caught                                            | Handling                                                                                                                                                                                 |
| ----------------------------------------------------------------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Product field validation fails (short name, bad price, no images, etc.) | `productSchema.safeParse` in `createProduct`/`updateProduct` | Field-level error shown under the relevant input via `ProductForm`'s local state                                                                                                         |
| Image upload fails                                                      | `ImageUploader`'s `try/catch`                                | Inline "Upload failed. Please try again." message; other successfully uploaded images are kept                                                                                           |
| `/api/upload-auth` called without a session                             | Route Handler                                                | `401 Unauthorized` — the uploader's fetch will fail and show the generic upload error                                                                                                    |
| Duplicate product slug                                                  | `createProduct`                                              | Slug is disambiguated automatically with a timestamp suffix — never surfaced as an error to the admin                                                                                    |
| Deleting a product whose ImageKit files are already gone                | `deleteProduct`'s `Promise.allSettled`                       | Individual file-delete failures are swallowed — the product record is still deleted; no partial-failure state is shown to the admin                                                      |
| Editing/deleting a product that no longer exists                        | `getProductById` returns `null` → `notFound()`               | Next.js renders the `not-found` boundary                                                                                                                                                 |
| Category dropdown empty (no categories yet)                             | `ProductForm`                                                | `<select>` shows only the "Select a category" placeholder — creating the first category is expected to happen via RFC-003, or ad hoc via `createCategory()` if wired into the form later |

---

## 12. Navigation Map

```
/dashboard                          → app/dashboard/page.tsx (RFC-001 placeholder, now inside the shell)
/dashboard/products                 → app/dashboard/products/page.tsx
  → "Add product" button            → /dashboard/products/new
  → row edit icon                   → /dashboard/products/[id]/edit
  → row delete icon                 → DeleteProductDialog → deleteProduct() → stays on /dashboard/products
/dashboard/products/new             → app/dashboard/products/new/page.tsx
  → submit                          → createProduct() → redirect('/dashboard/products')
/dashboard/products/[id]/edit       → app/dashboard/products/[id]/edit/page.tsx
  → submit                          → updateProduct() → redirect('/dashboard/products')
/dashboard/categories               → not yet implemented (RFC-003) — sidebar link present, route 404s for now
/dashboard/orders                   → not yet implemented (future RFC) — sidebar link present, route 404s for now
```

---

## 13. Design System Compliance

Reuses every token from RFC-001 (`bg-blue-600` primary, `text-slate-900`/`text-slate-500` text, `rounded-lg` radius, `border-slate-300` inputs with `focus:ring-blue-500`) and adds:

| Token                          | Value                                                                                                 |
| ------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Sidebar background             | `bg-slate-950` (same as the auth branding panel)                                                      |
| Sidebar active link            | `bg-blue-600 text-white`                                                                              |
| Sidebar inactive link          | `text-slate-300`, hover `hover:bg-white/5 hover:text-white`                                           |
| Page background (inside shell) | `bg-slate-50`                                                                                         |
| Card / table background        | `bg-white`, `border-slate-200`, `rounded-2xl`                                                         |
| Status badge — Active          | `bg-green-100 text-green-700`                                                                         |
| Status badge — Draft           | `bg-slate-100 text-slate-600`                                                                         |
| Status badge — Archived        | `bg-red-100 text-red-700`                                                                             |
| Destructive action             | `bg-red-600` → `hover:bg-red-700` (delete confirm button only)                                        |
| Image upload tile              | `border-dashed border-slate-300`, hover `hover:border-blue-400 hover:text-blue-500`                   |
| Responsive table breakpoint    | `md` (768px) — table below `md` becomes a stacked card list                                           |
| Responsive sidebar breakpoint  | `lg` (1024px) — same breakpoint as the auth split-screen from RFC-001, kept consistent across the app |

**Component reuse:** `Sidebar`, `Topbar`, and `DashboardShell` are shared infrastructure — Categories and Orders (future RFCs) plug into the same shell by adding a route under `app/dashboard/` and a nav item in `lib/constants/nav.ts`, nothing else changes.

---

## 14. Out of Scope (This RFC)

- **Full category management** (create/edit/delete/reorder categories from a dedicated page) — this RFC only adds the minimal `Category` model and `createCategory()`/`getCategories()` needed to unblock the product form. Full CRUD is RFC-003.
- **Global search** ("Search products, orders, customers...") — the topbar search input is rendered for visual consistency with the shell but isn't wired to a real search yet.
- **Product filters** beyond the simple name search on the Products page (e.g. filter by category, status, or stock level) — noted as a later enhancement to `getProducts()`.
- **Bulk actions** (bulk delete, bulk status change) — single-row actions only for now.
- **Order management, analytics, dashboard stat cards/charts** — separate future RFCs, even though they appear in the reference screenshot's overview page.
- **Soft-delete / archive-before-delete workflow** — deleting a product is permanent; `ARCHIVED` status exists for admins who want to hide a product without deleting it, but nothing currently prevents deleting an `ACTIVE` product with existing orders (order-linkage safeguards belong in the Orders RFC).

---

## 15. Implementation Checklist

### Database

- [ ] Add `Product`, `Category`, `ProductImage` (composite type), and `ProductStatus` enum to `prisma/schema.prisma`
- [ ] Run `npx prisma generate` and `npx prisma db push`

### Config

- [ ] Create an ImageKit account/app, grab public key, private key, URL endpoint
- [ ] Add `IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_PRIVATE_KEY`, `IMAGEKIT_URL_ENDPOINT`, `NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY`, `NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT` to `.env`
- [ ] Install `imagekit` (server SDK) and `@imagekit/next` (browser upload helper), plus `lucide-react` if not already installed from RFC-001

### Backend

- [ ] Create `lib/imagekit.ts`
- [ ] Create `app/api/upload-auth/route.ts`
- [ ] Create `lib/validations/products.ts` — `productSchema`, `categorySchema`
- [ ] Create `lib/actions/categories.ts` — `getCategories()`, `createCategory()`
- [ ] Create `lib/actions/products.ts` — `getProducts()`, `getProductById()`, `createProduct()`, `updateProduct()`, `deleteProduct()`

### Frontend — Shared Shell

- [ ] Create `lib/constants/nav.ts`
- [ ] Create `components/layout/Sidebar.tsx`
- [ ] Create `components/layout/Topbar.tsx`
- [ ] Create `components/layout/DashboardShell.tsx`
- [ ] Create `app/dashboard/layout.tsx` — wraps existing `app/dashboard/page.tsx` from RFC-001

### Frontend — Products

- [ ] Create `components/products/ProductStatusBadge.tsx`
- [ ] Create `components/products/ImageUploader.tsx`
- [ ] Create `components/products/ProductForm.tsx`
- [ ] Create `components/products/DeleteProductDialog.tsx`
- [ ] Create `components/products/ProductsTable.tsx`
- [ ] Create `app/dashboard/products/page.tsx`
- [ ] Create `app/dashboard/products/new/page.tsx`
- [ ] Create `app/dashboard/products/[id]/edit/page.tsx`

### Verification

- [ ] Adding a product with 1+ images creates a `Product` row with matching `images[]` (`url` + `fileId` each)
- [ ] Editing a product updates its fields and reflects immediately on `/dashboard/products` (via `revalidatePath`)
- [ ] Deleting a product removes it from the list and best-effort deletes its files from ImageKit
- [ ] Product list search (`?q=`) filters by name, case-insensitive
- [ ] Submitting the Add/Edit form with missing/invalid fields shows field-level errors, not a blank failure
- [ ] `/dashboard/products` on a phone-width viewport (< 768px): table becomes a stacked card list, no horizontal scroll on the page
- [ ] `/dashboard` shell on a phone-width viewport (< 1024px): sidebar is hidden by default, opens as a drawer via the topbar's menu button, closes on backdrop click
- [ ] `/dashboard` shell on desktop (≥ 1024px): sidebar permanently visible, topbar search visible
- [ ] Visiting `/dashboard/products` while signed out redirects to `/login` (via RFC-001's `middleware.ts`)
- [ ] `npx tsc --noEmit` — no type errors
- [ ] `npm run lint` — no warnings
