# RFC-003: Product Image Upload (Fix + Multi-Image + Primary Image) and Category Management

**Author:** Masood
**Status:** Draft
**Created:** July 2026
**Depends on:** RFC-001 (Admin Authentication) — `getCurrentAdmin()`, `middleware.ts`. RFC-002 (Product Management) — `ProductForm`, `ProductsTable`, `lib/actions/products.ts`, the minimal `Category` model, and the dashboard shell (`Sidebar`, `Topbar`, `DashboardShell`).
**Target:** Full-stack Next.js app (`app/`, `prisma/`, `lib/`)

---

## 1. Goal & Motivation

### Goals

1. **Fix the image upload error** introduced in RFC-002, and extend it to support:
   - Uploading **multiple images** per product (already partially there, but broken).
   - Marking **one image as primary** — the image shown as the product's thumbnail in `ProductsTable`, matching the reference product listing screenshot where each row shows a single representative photo.
2. **Build full category management** — a dedicated `/dashboard/categories` page where an admin can create, edit, and delete categories, replacing RFC-002's placeholder `Category` model (name only) with the real one (name, slug, description, product count) shown in the reference screenshot.

### Motivation

RFC-002 shipped Product CRUD with a `Category` model that was intentionally bare — just enough to unblock the product form's dropdown. It also shipped an image uploader that, per your report, currently errors on upload. Both gaps block the dashboard from matching the two reference screenshots: the Categories page (card grid with name, slug, description, product count) and the Products page (each row showing one clean thumbnail, category names resolving to real categories instead of placeholders).

### Assumptions and Scope Boundaries

This RFC covers exactly the two features named: **image upload (fix + multi-image + primary image)** and **category management**. The reference product-listing screenshot also shows a few things that are _not_ part of either feature and are intentionally left out — called out here so nothing is silently skipped:

- SKU codes under each product name (e.g. `AUD-HP-001`) — no SKU field exists on `Product` yet.
- The "Search by name or SKU..." bar and the two `all` filter dropdowns above the table.
- The row actions column showing a `···` kebab menu instead of RFC-002's separate edit/delete icons.
- "Sign out" living in the sidebar footer instead of the topbar.

These are all reasonable next steps but belong to a future product-search/table-polish RFC — see Section 15 (Out of Scope).

---

## 2. Overview

### New Pages

| Screen File                         | Route                   | Purpose                                                                             |
| ----------------------------------- | ----------------------- | ----------------------------------------------------------------------------------- |
| `app/dashboard/categories/page.tsx` | `/dashboard/categories` | Category grid — cards with name, slug, description, product count, "+ New category" |

### Modified Pages

| File                                        | Change                                                                         |
| ------------------------------------------- | ------------------------------------------------------------------------------ |
| `app/dashboard/products/page.tsx` (RFC-002) | Thumbnail now resolves each product's **primary** image instead of `images[0]` |

### Modified Route Handlers

| File                                     | Change                                                                                                                                                           |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/api/upload-auth/route.ts` (RFC-002) | Fixed to generate auth params with the SDK that actually matches the client `upload()` call — this is the root cause of the current error (details in Section 3) |

### Modified Server Actions

| File                                  | Change                                                                                                                                                                                            |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lib/actions/categories.ts` (RFC-002) | Expanded from `createCategory()`/`getCategories()` (name only) to full CRUD: `createCategory()`, `updateCategory()`, `deleteCategory()`, `getCategories()` (now returns product counts and slugs) |
| `lib/actions/products.ts` (RFC-002)   | No signature change — `productSchema` now validates `isPrimary` on each image, which flows through unchanged                                                                                      |

### New Server Actions

None beyond the category CRUD additions above.

### Modified Lib / Config Files

| File                        | Change                                                                                      |
| --------------------------- | ------------------------------------------------------------------------------------------- |
| `lib/imagekit.ts` (RFC-002) | Auth-param generation switched to `@imagekit/next/server`'s `getUploadAuthParams` (bug fix) |

### New Components

| File                                             | Purpose                                                                                                          |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `components/categories/CategoryCard.tsx`         | Single category card — icon, name, slug, description, product count, hover edit/delete                           |
| `components/categories/CategoryFormDialog.tsx`   | Modal form shared by "New category" and "Edit category"                                                          |
| `components/categories/DeleteCategoryDialog.tsx` | Confirm-before-delete modal                                                                                      |
| `lib/utils/product-image.ts`                     | `getPrimaryImage()` helper — shared by `ProductsTable` and anywhere else a single representative image is needed |

### Modified Components

| File                                              | Change                                                              |
| ------------------------------------------------- | ------------------------------------------------------------------- |
| `components/products/ImageUploader.tsx` (RFC-002) | Fixed upload call; added a "make primary" control on each thumbnail |
| `components/products/ProductsTable.tsx` (RFC-002) | Uses `getPrimaryImage()` instead of `images[0]`                     |

### Modified Prisma Models

| Model                           | Change                                                                          |
| ------------------------------- | ------------------------------------------------------------------------------- |
| `Category`                      | RFC-002's `{ name }` only → `{ name, slug, description, createdAt, updatedAt }` |
| `ProductImage` (composite type) | Adds `isPrimary: Boolean`                                                       |

---

## 3. Bug Fix: Image Upload Error

### Root Cause

RFC-002's `lib/imagekit.ts` generated upload auth parameters using the general-purpose **`imagekit`** Node.js SDK's `getAuthenticationParameters()`, while `ImageUploader.tsx` uploads using **`@imagekit/next`**'s client-side `upload()` function. These are two different SDKs with different expectations around how the signature is generated — mixing them is what's producing the invalid-signature/upload error. The fix is to generate the auth params with `@imagekit/next/server`'s own `getUploadAuthParams`, which is built specifically to pair with `@imagekit/next`'s client `upload()`.

### `lib/imagekit.ts` (corrected)

```typescript
import ImageKit from "imagekit"; // server SDK — kept only for delete/list operations
import { getUploadAuthParams } from "@imagekit/next/server";

// Used by deleteProduct() in lib/actions/products.ts to remove files from ImageKit
export const imagekit = new ImageKit({
  publicKey: process.env.IMAGEKIT_PUBLIC_KEY!,
  privateKey: process.env.IMAGEKIT_PRIVATE_KEY!,
  urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT!,
});

// Used by /api/upload-auth — matches @imagekit/next's client upload() function
export function getImageKitUploadAuth() {
  return getUploadAuthParams({
    privateKey: process.env.IMAGEKIT_PRIVATE_KEY!,
    publicKey: process.env.IMAGEKIT_PUBLIC_KEY!,
  });
}
```

### `app/api/upload-auth/route.ts` (corrected)

```typescript
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getImageKitUploadAuth } from "@/lib/imagekit";

export async function GET() {
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { token, expire, signature } = getImageKitUploadAuth();

  return NextResponse.json({
    token,
    expire,
    signature,
    publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
  });
}
```

> **If the upload still fails after this fix**, check these in order: (1) `IMAGEKIT_PRIVATE_KEY` and `IMAGEKIT_PUBLIC_KEY` in `.env` match the same ImageKit account/app, (2) `NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY` in `.env` is the exact same value as `IMAGEKIT_PUBLIC_KEY`, (3) the dev server was restarted after editing `.env` — Next.js only reads env files at startup.

---

## 4. Architecture Diagrams

### Multi-Image Upload + Primary Selection Sequence

```mermaid
sequenceDiagram
    participant Admin
    participant Uploader as ImageUploader (client)
    participant AuthRoute as /api/upload-auth
    participant ImageKit as ImageKit CDN
    participant Form as ProductForm

    Admin->>Uploader: Select multiple image files
    Uploader->>AuthRoute: GET auth params
    AuthRoute-->>Uploader: { token, expire, signature, publicKey }

    loop each file
        Uploader->>ImageKit: upload(file, fileName, token, expire, signature, publicKey)
        ImageKit-->>Uploader: { url, fileId }
    end

    Uploader->>Uploader: First image ever added defaults isPrimary: true
    Uploader-->>Form: images[] now includes new uploads

    Admin->>Uploader: Click star icon on a different thumbnail
    Uploader->>Uploader: Set that image isPrimary: true, all others false
    Uploader-->>Form: images[] updated with new primary

    Admin->>Form: Click "Save product"
    Form->>Form: createProduct()/updateProduct() with images[] (including isPrimary flags)
```

### Category Management Flow

```mermaid
sequenceDiagram
    participant Admin
    participant Page as /dashboard/categories
    participant Dialog as CategoryFormDialog
    participant Action as createCategory() / updateCategory()
    participant DB as MongoDB (Prisma)

    Admin->>Page: Click "+ New category" (or edit icon on a card)
    Page->>Dialog: Open modal (empty for create, pre-filled for edit)
    Admin->>Dialog: Enter name — slug auto-fills, editable
    Admin->>Dialog: Enter description
    Admin->>Dialog: Click "Save"
    Dialog->>Action: submit with { name, slug, description }
    Action->>Action: Zod-validate categorySchema

    alt Slug or name already taken
        Action-->>Dialog: { error: "A category with this name/slug already exists." }
    else Valid
        Action->>DB: Category.create() or Category.update()
        DB-->>Action: Category record
        Action-->>Page: revalidate → card grid updates
    end
```

### Delete Category Sequence

```mermaid
sequenceDiagram
    participant Admin
    participant Card as CategoryCard
    participant Dialog as DeleteCategoryDialog
    participant Action as deleteCategory()
    participant DB as MongoDB (Prisma)

    Admin->>Card: Click delete icon
    Card->>Dialog: Open confirm dialog, showing product count
    Admin->>Dialog: Confirm
    Dialog->>Action: submit with categoryId
    Action->>DB: count products with this categoryId

    alt Products still assigned to this category
        DB-->>Action: count > 0
        Action->>DB: Product.updateMany({ categoryId: null }) — unassign, don't delete products
    end

    Action->>DB: Category.delete({ where: { id } })
    DB-->>Action: deleted
    Action-->>Card: revalidate → card removed from grid
```

### Page / Route Flow (Updated)

```mermaid
graph TD
    A["Sidebar"] -->|"Categories"| B["/dashboard/categories"]
    B -->|"+ New category"| C["CategoryFormDialog (create)"]
    B -->|"Edit icon on card"| D["CategoryFormDialog (edit)"]
    B -->|"Delete icon on card"| E["DeleteCategoryDialog"]

    C --> F["createCategory()"]
    D --> G["updateCategory()"]
    E --> H["deleteCategory()"]
    F --> B
    G --> B
    H --> B

    I["/dashboard/products/new or /edit"] -->|"category select"| B
    I -->|"upload images"| J["ImageUploader — multi-image + primary select"]
    J -->|"save"| K["createProduct() / updateProduct()"]
    K --> L["/dashboard/products — thumbnail = primary image"]
```

---

## 5. Folder Structure

Extends RFC-001/RFC-002 — new items marked `NEW`, changed items marked `MODIFIED`.

```text
app/
├── dashboard/
│   ├── categories/
│   │   └── page.tsx                      ← NEW: category grid
│   └── products/
│       └── page.tsx                      ← MODIFIED: thumbnail uses getPrimaryImage()
└── api/
    └── upload-auth/
        └── route.ts                      ← MODIFIED: fixed auth-param generation

lib/
├── imagekit.ts                           ← MODIFIED: getImageKitUploadAuth() via @imagekit/next/server
├── actions/
│   └── categories.ts                     ← MODIFIED: full CRUD (create/update/delete/get)
├── validations/
│   └── products.ts                       ← MODIFIED: categorySchema gains slug + description,
│                                             productImageSchema gains isPrimary
└── utils/
    └── product-image.ts                  ← NEW: getPrimaryImage() helper

components/
├── products/
│   ├── ImageUploader.tsx                 ← MODIFIED: fixed upload, primary-image control
│   └── ProductsTable.tsx                 ← MODIFIED: uses getPrimaryImage()
└── categories/
    ├── CategoryCard.tsx                  ← NEW
    ├── CategoryFormDialog.tsx            ← NEW
    └── DeleteCategoryDialog.tsx          ← NEW

prisma/
└── schema.prisma                         ← MODIFIED: Category expanded, ProductImage gains isPrimary
```

---

## 6. Database Schema

### `prisma/schema.prisma` (changes)

```prisma
type ProductImage {
  url       String
  fileId    String
  isPrimary Boolean @default(false)   // NEW — exactly one image per product should be true
}

model Category {
  id          String    @id @default(auto()) @map("_id") @db.ObjectId
  name        String    @unique
  slug        String    @unique        // NEW — e.g. "audio", shown as "/audio" in the UI
  description String?                  // NEW
  products    Product[]
  createdAt   DateTime  @default(now()) // NEW
  updatedAt   DateTime  @updatedAt      // NEW
}
```

> **Migrating existing data:** products created under RFC-002 won't have `isPrimary` set on any image (it defaults to `false` for all of them). Rather than writing a one-off migration script, `getPrimaryImage()` (Section 8) falls back to the first image in the array when none is flagged primary — so old products keep working with no manual data fix needed. The same logic applies to RFC-002's placeholder categories: they'll need a `slug` filled in (auto-derived from `name`) the first time they're edited, since `slug` is now `@unique` and required going forward. If you seeded categories directly in RFC-002, either re-run `npx prisma db push` and edit each one once through the new `/dashboard/categories` UI, or drop and recreate them — there are only a handful.

---

## 7. Validation Schema

### `lib/validations/products.ts` (changes)

```typescript
import { z } from "zod";

export const productImageSchema = z.object({
  url: z.string().url(),
  fileId: z.string().min(1),
  isPrimary: z.boolean().default(false), // NEW
});

export const productSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(120),
  description: z.string().min(10, "Description must be at least 10 characters"),
  price: z.coerce.number().positive("Price must be greater than 0"),
  stock: z.coerce.number().int().min(0, "Stock can't be negative"),
  categoryId: z.string().min(1, "Select a category"),
  images: z
    .array(productImageSchema)
    .min(1, "Add at least one product image")
    .refine((images) => images.filter((img) => img.isPrimary).length <= 1, {
      message: "Only one image can be marked as primary",
    }),
  status: z.enum(["ACTIVE", "DRAFT", "ARCHIVED"]).default("ACTIVE"),
});

export type ProductInput = z.infer<typeof productSchema>;

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export const categorySchema = z.object({
  name: z
    .string()
    .min(2, "Category name must be at least 2 characters")
    .max(60),
  slug: z
    .string()
    .min(2, "Slug must be at least 2 characters")
    .max(60)
    .transform(slugify),
  description: z
    .string()
    .max(200, "Keep the description under 200 characters")
    .optional(),
});

export type CategoryInput = z.infer<typeof categorySchema>;

export { slugify };
```

---

## 8. Backend: Category Actions + Image Helper

### `lib/actions/categories.ts` (full rewrite)

```typescript
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/session";
import {
  categorySchema,
  slugify,
  type CategoryInput,
} from "@/lib/validations/products";

export interface CategoryActionState {
  error?: string;
  fieldErrors?: Record<string, string>;
}

export async function getCategories() {
  const categories = await prisma.category.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { products: true } } },
  });

  return categories.map((category) => ({
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description,
    productCount: category._count.products,
  }));
}

export async function createCategory(
  _prevState: CategoryActionState,
  input: { name: string; slug: string; description?: string },
): Promise<CategoryActionState> {
  const admin = await getCurrentAdmin();
  if (!admin) return { error: "Unauthorized" };

  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[issue.path[0] as string] = issue.message;
    return { fieldErrors };
  }

  const conflict = await prisma.category.findFirst({
    where: { OR: [{ name: parsed.data.name }, { slug: parsed.data.slug }] },
  });
  if (conflict)
    return { error: "A category with this name or slug already exists." };

  await prisma.category.create({ data: parsed.data });
  revalidatePath("/dashboard/categories");
  return {};
}

export async function updateCategory(
  categoryId: string,
  _prevState: CategoryActionState,
  input: CategoryInput,
): Promise<CategoryActionState> {
  const admin = await getCurrentAdmin();
  if (!admin) return { error: "Unauthorized" };

  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[issue.path[0] as string] = issue.message;
    return { fieldErrors };
  }

  const conflict = await prisma.category.findFirst({
    where: {
      id: { not: categoryId },
      OR: [{ name: parsed.data.name }, { slug: parsed.data.slug }],
    },
  });
  if (conflict)
    return { error: "A category with this name or slug already exists." };

  await prisma.category.update({
    where: { id: categoryId },
    data: parsed.data,
  });
  revalidatePath("/dashboard/categories");
  revalidatePath("/dashboard/products");
  return {};
}

export async function deleteCategory(
  categoryId: string,
): Promise<{ error?: string }> {
  const admin = await getCurrentAdmin();
  if (!admin) return { error: "Unauthorized" };

  // Unassign rather than cascade-delete — a category disappearing shouldn't take products with it
  await prisma.product.updateMany({
    where: { categoryId },
    data: { categoryId: null },
  });

  await prisma.category.delete({ where: { id: categoryId } });

  revalidatePath("/dashboard/categories");
  revalidatePath("/dashboard/products");
  return {};
}
```

> **Auto-generating the slug helper (used client-side too):** `slugify()` is exported from `lib/validations/products.ts` so `CategoryFormDialog` can preview the slug as the admin types the name, without duplicating the logic.

### `lib/utils/product-image.ts`

```typescript
interface ProductImageLike {
  url: string;
  isPrimary?: boolean;
}

export function getPrimaryImage(
  images: ProductImageLike[],
): string | undefined {
  return images.find((image) => image.isPrimary)?.url ?? images[0]?.url;
}
```

---

## 9. Frontend: Fixed Image Uploader (Multi-Image + Primary Selection)

### `components/products/ImageUploader.tsx` (updated)

```tsx
"use client";

import { useRef, useState } from "react";
import { upload } from "@imagekit/next";
import { X, Upload, Loader2, Star } from "lucide-react";

export interface UploadedImage {
  url: string;
  fileId: string;
  isPrimary: boolean;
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
          publicKey: auth.publicKey,
          signature: auth.signature,
          token: auth.token,
          expire: auth.expire,
          urlEndpoint: process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT,
        });
        uploaded.push({
          url: result.url!,
          fileId: result.fileId!,
          isPrimary: false,
        });
      }

      const combined = [...images, ...uploaded];
      // If nothing is primary yet (first upload ever), default the first image to primary
      if (!combined.some((image) => image.isPrimary) && combined.length > 0) {
        combined[0].isPrimary = true;
      }
      onChange(combined);
    } catch {
      setError("Upload failed. Please try again.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function removeImage(fileId: string) {
    const remaining = images.filter((image) => image.fileId !== fileId);
    // If the removed image was primary, promote the next one so there's always a primary
    if (remaining.length > 0 && !remaining.some((image) => image.isPrimary)) {
      remaining[0].isPrimary = true;
    }
    onChange(remaining);
  }

  function makePrimary(fileId: string) {
    onChange(
      images.map((image) => ({ ...image, isPrimary: image.fileId === fileId })),
    );
  }

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        {images.map((image) => (
          <div
            key={image.fileId}
            className={`group relative h-20 w-20 overflow-hidden rounded-lg border ${
              image.isPrimary
                ? "border-blue-500 ring-2 ring-blue-200"
                : "border-slate-200"
            }`}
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

            <button
              type="button"
              onClick={() => makePrimary(image.fileId)}
              className={`absolute bottom-1 left-1 rounded-full p-1 transition ${
                image.isPrimary
                  ? "bg-blue-600 text-white"
                  : "bg-black/60 text-white opacity-0 group-hover:opacity-100"
              }`}
              aria-label={
                image.isPrimary ? "Primary image" : "Make primary image"
              }
              title={
                image.isPrimary
                  ? "Primary image — shown in product listings"
                  : "Make primary"
              }
            >
              <Star
                className="h-3 w-3"
                fill={image.isPrimary ? "currentColor" : "none"}
              />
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

      <p className="mt-2 text-xs text-slate-400">
        Click the star on an image to set it as the primary photo shown in your
        product list.
      </p>

      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}
```

> **What changed vs. RFC-002:** (1) the upload call now sends `publicKey`, `signature`, `token`, and `expire` straight from the `/api/upload-auth` response instead of mixing in `process.env.NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY` separately — one source of truth for auth params; (2) every thumbnail has a star toggle to mark it primary, with a blue ring highlighting the current primary image; (3) the first image ever added, and the next image after a primary one is removed, auto-become primary so a product is never left without one.

### `components/products/ProductsTable.tsx` (change)

Only the thumbnail line changes — everything else from RFC-002 is unchanged.

```tsx
import { getPrimaryImage } from "@/lib/utils/product-image";

// ...inside the component, replacing `product.images[0]?.url`:
<img
  src={getPrimaryImage(product.images)}
  alt=""
  className="h-10 w-10 rounded-lg border border-slate-200 object-cover"
/>;
```

(and the equivalent line in the mobile card list, same replacement)

---

## 10. Frontend: Category Management

### `components/categories/CategoryCard.tsx`

```tsx
"use client";

import { useState } from "react";
import { Tag, Pencil } from "lucide-react";
import { CategoryFormDialog } from "./CategoryFormDialog";
import { DeleteCategoryDialog } from "./DeleteCategoryDialog";

interface CategoryCardProps {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  productCount: number;
}

export function CategoryCard({
  id,
  name,
  slug,
  description,
  productCount,
}: CategoryCardProps) {
  const [editing, setEditing] = useState(false);

  return (
    <div className="group relative rounded-2xl border border-slate-200 bg-white p-5">
      <div className="absolute right-4 top-4 hidden gap-1 group-hover:flex">
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          aria-label={`Edit ${name}`}
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <DeleteCategoryDialog
          categoryId={id}
          categoryName={name}
          productCount={productCount}
        />
      </div>

      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
          <Tag className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="font-semibold text-slate-900">{name}</p>
          <p className="text-sm text-slate-400">/{slug}</p>
        </div>
      </div>

      {description && (
        <p className="mt-4 text-sm text-slate-500">{description}</p>
      )}

      <span className="mt-4 inline-block rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
        {productCount} {productCount === 1 ? "product" : "products"}
      </span>

      {editing && (
        <CategoryFormDialog
          mode="edit"
          categoryId={id}
          initialValues={{ name, slug, description: description ?? "" }}
          onClose={() => setEditing(false)}
        />
      )}
    </div>
  );
}
```

### `components/categories/CategoryFormDialog.tsx`

```tsx
"use client";

import { useState, useTransition } from "react";
import { X } from "lucide-react";
import {
  createCategory,
  updateCategory,
  type CategoryActionState,
} from "@/lib/actions/categories";
import { slugify } from "@/lib/validations/products";

interface CategoryFormDialogProps {
  mode: "create" | "edit";
  categoryId?: string;
  initialValues?: { name: string; slug: string; description: string };
  onClose: () => void;
  trigger?: React.ReactNode;
}

const emptyState: CategoryActionState = {};

export function CategoryFormDialog({
  mode,
  categoryId,
  initialValues,
  onClose,
}: CategoryFormDialogProps) {
  const [name, setName] = useState(initialValues?.name ?? "");
  const [slug, setSlug] = useState(initialValues?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(mode === "edit");
  const [description, setDescription] = useState(
    initialValues?.description ?? "",
  );
  const [state, setState] = useState<CategoryActionState>(emptyState);
  const [pending, startTransition] = useTransition();

  function handleNameChange(value: string) {
    setName(value);
    if (!slugTouched) setSlug(slugify(value));
  }

  function handleSubmit() {
    const input = { name, slug, description: description || undefined };

    startTransition(async () => {
      const result =
        mode === "edit" && categoryId
          ? await updateCategory(categoryId, emptyState, input as never)
          : await createCategory(emptyState, input);

      if (result.error || result.fieldErrors) {
        setState(result);
      } else {
        onClose();
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-sm rounded-2xl bg-white p-6 shadow-lg">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 text-slate-400 hover:text-slate-600"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        <h3 className="text-base font-semibold text-slate-900">
          {mode === "edit" ? "Edit category" : "New category"}
        </h3>

        <div className="mt-4 space-y-4">
          <div>
            <label className="text-sm font-medium text-slate-700">Name</label>
            <input
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            {state.fieldErrors?.name && (
              <p className="mt-1 text-xs text-red-600">
                {state.fieldErrors.name}
              </p>
            )}
          </div>

          <div>
            <label className="text-sm font-medium text-slate-700">Slug</label>
            <input
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            {state.fieldErrors?.slug && (
              <p className="mt-1 text-xs text-red-600">
                {state.fieldErrors.slug}
              </p>
            )}
          </div>

          <div>
            <label className="text-sm font-medium text-slate-700">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {state.error && <p className="text-sm text-red-600">{state.error}</p>}
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={pending}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {pending ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
```

### `components/categories/DeleteCategoryDialog.tsx`

```tsx
"use client";

import { useState, useTransition } from "react";
import { Trash2, X } from "lucide-react";
import { deleteCategory } from "@/lib/actions/categories";

interface DeleteCategoryDialogProps {
  categoryId: string;
  categoryName: string;
  productCount: number;
}

export function DeleteCategoryDialog({
  categoryId,
  categoryName,
  productCount,
}: DeleteCategoryDialogProps) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleConfirm() {
    startTransition(async () => {
      await deleteCategory(categoryId);
      setOpen(false);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
        aria-label={`Delete ${categoryName}`}
      >
        <Trash2 className="h-3.5 w-3.5" />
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
              Delete category
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              Delete{" "}
              <span className="font-medium text-slate-700">{categoryName}</span>
              ?
              {productCount > 0 &&
                ` ${productCount} ${productCount === 1 ? "product is" : "products are"} currently in this category — they won't be deleted, just unassigned.`}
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

### `app/dashboard/categories/page.tsx`

```tsx
"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { getCategories } from "@/lib/actions/categories";
import { CategoryCard } from "@/components/categories/CategoryCard";
import { CategoryFormDialog } from "@/components/categories/CategoryFormDialog";

interface CategoryData {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  productCount: number;
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState<CategoryData[]>([]);
  const [creating, setCreating] = useState(false);

  async function refresh() {
    setCategories(await getCategories());
  }

  useEffect(() => {
    refresh();
  }, []);

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Categories</h1>
          <p className="mt-1 text-sm text-slate-500">
            Organize your products into browsable categories.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          New category
        </button>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((category) => (
          <CategoryCard key={category.id} {...category} />
        ))}
      </div>

      {creating && (
        <CategoryFormDialog
          mode="create"
          onClose={() => {
            setCreating(false);
            refresh();
          }}
        />
      )}
    </div>
  );
}
```

> **Why this page is a client component fetching on mount** (rather than an `async` server component like `ProductsPage`): `CategoryCard` needs to open `CategoryFormDialog`/`DeleteCategoryDialog` and see the grid update immediately after create/edit/delete without a full page reload. `refresh()` re-fetches after every mutation. This is a reasonable trade-off for a grid this size; if the category list grows into the hundreds, switch to the server-component + `revalidatePath()` pattern `ProductsPage` already uses, with the dialogs closing via `router.refresh()` instead of local state.

### `app/dashboard/products/new/page.tsx` and `[id]/edit/page.tsx` (no change)

These already call `getCategories()` from RFC-002 and render a `<select>` — they keep working unchanged, since `getCategories()`'s new return shape (`{ id, name, slug, description, productCount }`) is a superset of what `ProductForm`'s `categories` prop (`{ id, name }`) needs.

---

## 11. Error Handling Reference

| Error                                                                                     | Where It's Caught                 | Handling                                                                                                                                                                       |
| ----------------------------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Image upload fails (bad/mismatched auth params)                                           | `ImageUploader`'s `try/catch`     | Inline "Upload failed. Please try again." — this RFC's fix (Section 3) addresses the root cause, but the message stays generic for any transient network failure too           |
| Category name or slug already exists                                                      | `createCategory`/`updateCategory` | `{ error: "A category with this name or slug already exists." }` shown in the dialog                                                                                           |
| Category field validation fails (short name, bad slug)                                    | `categorySchema.safeParse`        | Field-level error under the relevant input                                                                                                                                     |
| Deleting a category still assigned to products                                            | `deleteCategory`                  | Not blocked — products are unassigned (`categoryId: null`) first, then the category is deleted. Dialog copy warns the admin how many products are affected before they confirm |
| More than one image marked primary (shouldn't happen via the UI, but defensively checked) | `productSchema`'s `.refine()`     | Validation fails with "Only one image can be marked as primary"                                                                                                                |
| Product created/edited under RFC-002 with no `isPrimary` set on any image                 | `getPrimaryImage()`               | Falls back to `images[0]` — no error, no data migration required                                                                                                               |

---

## 12. Navigation Map (Additions)

```
/dashboard/categories               → app/dashboard/categories/page.tsx
  → "New category" button           → CategoryFormDialog (create) → createCategory() → grid refreshes
  → card edit icon (on hover)       → CategoryFormDialog (edit) → updateCategory() → grid refreshes
  → card delete icon (on hover)     → DeleteCategoryDialog → deleteCategory() → grid refreshes

/dashboard/products                 → thumbnail now resolves via getPrimaryImage(), unchanged otherwise
/dashboard/products/new, [id]/edit  → ImageUploader now supports multi-image + primary selection
```

---

## 13. Design System Compliance

Reuses every token from RFC-001/RFC-002. New additions:

| Token                       | Value                                                                                                                                               |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Category icon chip          | `bg-blue-100 text-blue-600`, `rounded-lg`, `h-10 w-10` (matches the reference screenshot's light-blue tag icon)                                     |
| Category card               | `bg-white`, `border-slate-200`, `rounded-2xl`, `p-5`                                                                                                |
| Category slug text          | `text-slate-400`, shown as `/{slug}`                                                                                                                |
| Category product-count pill | `bg-slate-100 text-slate-600`, `rounded-full`, `text-xs`                                                                                            |
| Card hover actions          | `hidden group-hover:flex` — edit/delete icons only appear on hover, keeping the grid visually clean like the reference                              |
| Primary image indicator     | Selected thumbnail: `border-blue-500 ring-2 ring-blue-200`; star icon filled `bg-blue-600 text-white` when active, `bg-black/60` on hover otherwise |
| Responsive category grid    | `grid-cols-1` (mobile) → `sm:grid-cols-2` → `lg:grid-cols-3`, matching the 3-per-row layout in the reference screenshot on desktop                  |

---

## 14. Out of Scope (This RFC)

- SKU codes, the products search/filter bar (name+SKU search, status/category dropdown filters), and the `···` kebab row-actions menu seen in the reference product listing — these are table/search polish for a future RFC, not part of "image upload" or "category management."
- Moving "Sign out" into the sidebar footer — purely cosmetic, unrelated to either feature; RFC-001's topbar sign-out still works as-is.
- Nested/hierarchical categories (sub-categories) — flat list only, matching the reference screenshot.
- Reordering categories (drag-and-drop) — alphabetical by name for now.
- Custom per-category icons or colors — every category uses the same tag icon/blue chip, matching the reference.
- Image cropping/editing in the uploader (e.g. a crop tool before upload) — files upload as-is.
- Automatically deleting a category's product-linked images from ImageKit when the category (not the product) is deleted — deleting a category never deletes products or their images, only unassigns them, so this doesn't apply.

---

## 15. Implementation Checklist

### Bug Fix

- [ ] Confirm `@imagekit/next` is installed (it should be from RFC-002) and update to a version that exports `@imagekit/next/server`
- [ ] Replace `lib/imagekit.ts`'s auth generation with `getImageKitUploadAuth()` via `@imagekit/next/server`
- [ ] Update `app/api/upload-auth/route.ts` to return `publicKey` alongside `token`/`expire`/`signature`
- [ ] Restart the dev server after any `.env` changes and re-test an upload

### Database

- [ ] Add `isPrimary` to the `ProductImage` composite type in `prisma/schema.prisma`
- [ ] Expand `Category` model with `slug`, `description`, `createdAt`, `updatedAt`
- [ ] Run `npx prisma generate` and `npx prisma db push`
- [ ] If any categories exist from RFC-002 testing, edit each once through the new UI to fill in a `slug`

### Backend

- [ ] Update `lib/validations/products.ts` — `productImageSchema` gains `isPrimary`, `categorySchema` gains `slug` + `description`, export `slugify`
- [ ] Rewrite `lib/actions/categories.ts` — `getCategories()` (with counts), `createCategory()`, `updateCategory()`, `deleteCategory()`
- [ ] Create `lib/utils/product-image.ts` — `getPrimaryImage()`

### Frontend

- [ ] Update `components/products/ImageUploader.tsx` — fixed upload call, star/primary control, auto-promote logic
- [ ] Update `components/products/ProductsTable.tsx` — use `getPrimaryImage()` for both desktop and mobile thumbnails
- [ ] Create `components/categories/CategoryCard.tsx`
- [ ] Create `components/categories/CategoryFormDialog.tsx`
- [ ] Create `components/categories/DeleteCategoryDialog.tsx`
- [ ] Create `app/dashboard/categories/page.tsx`

### Verification

- [ ] Uploading an image on `/dashboard/products/new` succeeds with no error
- [ ] Uploading multiple images in one selection adds all of them, first one auto-marked primary
- [ ] Clicking the star on a different thumbnail moves the primary flag to it (only one active at a time)
- [ ] Removing the primary image auto-promotes the next remaining image to primary
- [ ] `/dashboard/products` list thumbnail shows each product's primary image, not just the first uploaded
- [ ] `/dashboard/categories` renders a card per category with name, `/slug`, description, and correct product count
- [ ] Creating a category with a name/slug that already exists shows an inline error, no duplicate created
- [ ] Editing a category updates its card in place and updates the category name shown on `/dashboard/products`
- [ ] Deleting a category that has products unassigns those products' `categoryId` (verify in Prisma Studio) rather than deleting the products
- [ ] `/dashboard/categories` grid on mobile (< 640px): single column, cards full-width, no horizontal scroll
- [ ] `npx tsc --noEmit` — no type errors
- [ ] `npm run lint` — no warnings
