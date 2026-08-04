# RFC-004: Order Management System

**Author:** Masood
**Status:** Draft
**Created:** August 2026
**Depends on:** RFC-001 (Auth) — `getCurrentAdmin()`, `middleware.ts`. RFC-002 (Products) — dashboard shell (`Sidebar`, `Topbar`, `DashboardShell`), `Product` model, table/badge/dialog patterns. RFC-003 (Categories + Images) — `getPrimaryImage()` helper, design tokens.
**Target:** Full-stack Next.js app (`app/`, `prisma/`, `lib/`)

---

## 1. Goal & Motivation

### Goals

- Give the admin a place to **track and fulfill customer orders**: a filterable, searchable list, and a detail view for each order.
- Let the admin **update an order's fulfillment status** (Pending → Processing → Shipped → Delivered, or Cancelled) directly from the detail page.
- Let the admin **export the order list to CSV** and **view/print an invoice** for a single order.
- Reuse the shell, table, badge, and dialog patterns already established in RFC-002/RFC-003 instead of inventing new ones — Orders should feel like the same app as Products and Categories, not a bolted-on module.

### Motivation

Order Management is the last of the three core admin features (Products, Categories, Orders) from the original project brief. Unlike Products and Categories, orders aren't something the admin authors from scratch in this project — they arrive from wherever a customer actually checks out. Since this project doesn't yet have a public storefront/checkout (that's out of scope — see Section 15), this RFC treats `Order` as a record the admin **views and manages**, not one they typically create by hand. A `createOrder()` Server Action is still included so orders can be seeded for development/testing now, and so a future storefront has something to call into later.

### Assumptions Carried From the Screenshots

- **"Sign out" moves to the sidebar footer** in both reference screenshots (it was previously a button on the RFC-001 dashboard overview page only). This is a small shared-shell consistency fix bundled into this RFC — see Section 9 — not a new "feature," just aligning `Sidebar` with what every other screenshot in this project now shows.
- The **"Invoice" button opens a printable page** rather than generating a downloadable PDF file server-side. Browser print-to-PDF covers the same need ("Save as PDF" in any print dialog) without adding a PDF-rendering dependency. If a true server-generated PDF becomes a hard requirement later, that's a small follow-up, not a redesign.
- There's no "Add order" button in the reference UI (only "Export"), consistent with orders being created externally rather than typed in by the admin.

---

## 2. Overview

### New Pages

| Screen File | Route | Purpose |
|---|---|---|
| `app/dashboard/orders/page.tsx` | `/dashboard/orders` | Order list — search, status filter tabs, table |
| `app/dashboard/orders/[id]/page.tsx` | `/dashboard/orders/[id]` | Order detail — items, totals, customer, shipping, payment, status control |
| `app/dashboard/orders/[id]/invoice/page.tsx` | `/dashboard/orders/[id]/invoice` | Printable invoice view |

### New Route Handlers

| File | Route | Purpose |
|---|---|---|
| `app/api/orders/export/route.ts` | `/api/orders/export` | Streams the (optionally filtered) order list as a CSV download |

### New Server Actions

| File | Purpose |
|---|---|
| `lib/actions/orders.ts` | `getOrders()`, `getOrderById()`, `updateOrderStatus()`, `createOrder()` (seed/internal use) |

### New Lib Files

| File | Purpose |
|---|---|
| `lib/validations/orders.ts` | Zod schemas — `orderStatusSchema`, `createOrderSchema` |
| `lib/utils/order.ts` | `computeOrderTotals()`, `generateOrderNumber()` |
| `lib/constants/order-status.ts` | Status → label/color map, shared by the badge, filter tabs, and status `<select>` |

### New Prisma Models

| Model | Purpose |
|---|---|
| `Order` | Order number, customer info, shipping address, line items, totals, status, payment status |

### Modified Files

| File | Change |
|---|---|
| `components/layout/Sidebar.tsx` (RFC-002) | Adds a "Sign out" button pinned to the bottom |
| `app/dashboard/page.tsx` (RFC-001) | Removes the now-redundant inline sign-out button (it lives in the sidebar everywhere now) |

---

## 3. Architecture Diagrams

### Order List: Filter + Search Flow

```mermaid
graph TD
    A["/dashboard/orders"] -->|"Click a status tab"| B["?status=processing"]
    A -->|"Type in search box"| C["?q=ava"]
    B --> D["getOrders({ status, q })"]
    C --> D
    D --> E["OrdersTable renders matching rows"]
    E -->|"Click a row"| F["/dashboard/orders/[id]"]
    A -->|"Click Export"| G["/api/orders/export (CSV download)"]
```

### Order Detail + Status Update Sequence

```mermaid
sequenceDiagram
    participant Admin
    participant Page as /dashboard/orders/[id]
    participant DB as MongoDB (Prisma)
    participant Select as OrderStatusSelect (client)
    participant Action as updateOrderStatus()

    Admin->>Page: Open an order from the list
    Page->>DB: getOrderById(id)
    DB-->>Page: Order { items, totals, customer, shippingAddress, status }
    Page-->>Admin: Render items card + summary cards + status control

    Admin->>Select: Change status dropdown (e.g. Processing → Shipped)
    Select->>Action: updateOrderStatus(orderId, "SHIPPED")
    Action->>DB: Order.update({ status: "SHIPPED" })
    DB-->>Action: updated Order
    Action-->>Select: revalidate → badge + dropdown reflect new status
```

### Invoice Print Flow

```mermaid
sequenceDiagram
    participant Admin
    participant DetailPage as /dashboard/orders/[id]
    participant InvoicePage as /dashboard/orders/[id]/invoice
    participant Browser

    Admin->>DetailPage: Click "Invoice"
    DetailPage->>InvoicePage: Open in new tab
    InvoicePage->>InvoicePage: Fetch order, render clean printable layout
    Admin->>Browser: Click "Print" (or Ctrl/Cmd+P)
    Browser-->>Admin: Print dialog — "Save as PDF" or send to printer
```

### CSV Export Flow

```mermaid
sequenceDiagram
    participant Admin
    participant Page as /dashboard/orders
    participant Route as /api/orders/export
    participant DB as MongoDB (Prisma)

    Admin->>Page: Click "Export" (current filters, if any, carried as query params)
    Page->>Route: GET /api/orders/export?status=...&q=...
    Route->>DB: getOrders(filters)
    DB-->>Route: matching orders
    Route->>Route: Build CSV (order #, customer, date, items, status, total)
    Route-->>Admin: File download — orders.csv
```

---

## 4. Folder Structure

Extends RFC-001–003 — new items marked `NEW`, changed items marked `MODIFIED`.

```text
app/
├── dashboard/
│   ├── page.tsx                          ← MODIFIED: inline sign-out button removed
│   └── orders/
│       ├── page.tsx                      ← NEW: order list
│       └── [id]/
│           ├── page.tsx                  ← NEW: order detail
│           └── invoice/
│               └── page.tsx              ← NEW: printable invoice
└── api/
    └── orders/
        └── export/
            └── route.ts                  ← NEW: CSV export

lib/
├── actions/
│   └── orders.ts                         ← NEW: getOrders, getOrderById, updateOrderStatus, createOrder
├── validations/
│   └── orders.ts                         ← NEW: orderStatusSchema, createOrderSchema
├── utils/
│   ├── product-image.ts                  (RFC-003, unchanged)
│   └── order.ts                          ← NEW: computeOrderTotals(), generateOrderNumber()
└── constants/
    ├── nav.ts                            (RFC-002, unchanged — /dashboard/orders now a real route)
    └── order-status.ts                   ← NEW: status label/color map

components/
├── layout/
│   └── Sidebar.tsx                       ← MODIFIED: adds "Sign out" footer button
└── orders/
    ├── OrdersTable.tsx                   ← NEW: desktop table / mobile card list
    ├── OrderStatusBadge.tsx              ← NEW
    ├── OrderStatusFilterTabs.tsx         ← NEW: segmented control (All/Pending/.../Cancelled)
    ├── OrderStatusSelect.tsx             ← NEW: client dropdown, updates status
    ├── OrderItemsCard.tsx                ← NEW: line items + subtotal/shipping/tax/total
    └── OrderSummarySidebar.tsx           ← NEW: Customer / Shipping address / Payment cards

prisma/
└── schema.prisma                         ← MODIFIED: add Order model, OrderStatus/PaymentStatus enums
```

---

## 5. Database Schema

### `prisma/schema.prisma` (additions)

```prisma
enum OrderStatus {
  PENDING
  PROCESSING
  SHIPPED
  DELIVERED
  CANCELLED
}

enum PaymentStatus {
  PAID
  UNPAID
  REFUNDED
}

type OrderItem {
  productId    String? @db.ObjectId // nullable — the referenced Product may be edited or deleted later
  productName  String                // snapshotted at order time, so edits to Product.name don't rewrite history
  productImage String?               // snapshotted primary image URL at order time
  unitPrice    Float                 // snapshotted price at order time
  quantity     Int
  lineTotal    Float
}

type ShippingAddress {
  line1   String
  city    String
  state   String
  zip     String
  country String @default("US")
}

model Order {
  id              String        @id @default(auto()) @map("_id") @db.ObjectId
  orderNumber     String        @unique // e.g. "ORD-2043"
  customerName    String
  customerEmail   String
  shippingAddress ShippingAddress
  items           OrderItem[]
  subtotal        Float
  shippingCost    Float
  taxRate         Float         @default(0.08)
  taxAmount       Float
  total           Float
  status          OrderStatus   @default(PENDING)
  paymentStatus   PaymentStatus @default(UNPAID)
  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt
}
```

> **Why order items are snapshotted, not just a reference to `Product`:** if an admin edits a product's name or price next month, an order placed today should still show what the customer actually bought and paid — not the product's current state. `productId` is kept as an optional reference for convenience (e.g. linking back to the product later), but every display value on the order comes from the snapshot fields.

> **Why there's no `Customer` model:** this project has no customer-facing storefront or customer accounts yet, so `customerName`/`customerEmail`/`shippingAddress` live directly on the `Order` — exactly what the reference screenshots show. If a storefront with real customer accounts gets built later, that's the point to introduce a `Customer` model and turn these into a relation; not needed today.

---

## 6. Environment Variables

None — this RFC introduces no new external services.

---

## 7. Validation Schemas

### `lib/validations/orders.ts`

```typescript
import { z } from "zod"

export const orderStatusSchema = z.enum(["PENDING", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"])
export type OrderStatusInput = z.infer<typeof orderStatusSchema>

const orderItemInputSchema = z.object({
  productId: z.string().optional(),
  productName: z.string().min(1),
  productImage: z.string().url().optional(),
  unitPrice: z.number().positive(),
  quantity: z.number().int().positive(),
})

export const createOrderSchema = z.object({
  customerName: z.string().min(2),
  customerEmail: z.string().email(),
  shippingAddress: z.object({
    line1: z.string().min(3),
    city: z.string().min(1),
    state: z.string().min(1),
    zip: z.string().min(3),
    country: z.string().default("US"),
  }),
  items: z.array(orderItemInputSchema).min(1),
  shippingCost: z.number().min(0).default(0),
  taxRate: z.number().min(0).max(1).default(0.08),
})

export type CreateOrderInput = z.infer<typeof createOrderSchema>
```

---

## 8. Backend: Order Actions

### `lib/constants/order-status.ts`

```typescript
export const ORDER_STATUSES = ["PENDING", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"] as const
export type OrderStatusValue = (typeof ORDER_STATUSES)[number]

export const ORDER_STATUS_STYLES: Record<OrderStatusValue, string> = {
  PENDING: "bg-orange-100 text-orange-700",
  PROCESSING: "bg-blue-100 text-blue-700",
  SHIPPED: "bg-cyan-100 text-cyan-700",
  DELIVERED: "bg-green-100 text-green-700",
  CANCELLED: "bg-slate-100 text-slate-500",
}

export const ORDER_STATUS_LABELS: Record<OrderStatusValue, string> = {
  PENDING: "Pending",
  PROCESSING: "Processing",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
}
```

### `lib/utils/order.ts`

```typescript
import { prisma } from "@/lib/prisma"

interface TotalsInput {
  items: { unitPrice: number; quantity: number }[]
  shippingCost: number
  taxRate: number
}

export function computeOrderTotals({ items, shippingCost, taxRate }: TotalsInput) {
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
  const taxAmount = Math.round(subtotal * taxRate * 100) / 100
  const total = Math.round((subtotal + shippingCost + taxAmount) * 100) / 100
  return { subtotal, taxAmount, total }
}

export async function generateOrderNumber() {
  const count = await prisma.order.count()
  return `ORD-${2041 + count}` // cosmetic starting point to match the reference screenshots — adjust freely
}
```

### `lib/actions/orders.ts`

```typescript
"use server"

import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { getCurrentAdmin } from "@/lib/session"
import { orderStatusSchema, createOrderSchema, type CreateOrderInput, type OrderStatusInput } from "@/lib/validations/orders"
import { computeOrderTotals, generateOrderNumber } from "@/lib/utils/order"

export interface OrderFilters {
  status?: string
  q?: string
}

export async function getOrders(filters: OrderFilters = {}) {
  const { status, q } = filters

  return prisma.order.findMany({
    where: {
      ...(status && status !== "all" ? { status: status.toUpperCase() as never } : {}),
      ...(q
        ? {
            OR: [
              { orderNumber: { contains: q, mode: "insensitive" } },
              { customerName: { contains: q, mode: "insensitive" } },
              { customerEmail: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
  })
}

export async function getOrderById(id: string) {
  return prisma.order.findUnique({ where: { id } })
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatusInput,
): Promise<{ error?: string }> {
  const admin = await getCurrentAdmin()
  if (!admin) return { error: "Unauthorized" }

  const parsed = orderStatusSchema.safeParse(status)
  if (!parsed.success) return { error: "Invalid status" }

  await prisma.order.update({ where: { id: orderId }, data: { status: parsed.data } })

  revalidatePath(`/dashboard/orders/${orderId}`)
  revalidatePath("/dashboard/orders")
  return {}
}

/**
 * Not wired to any UI in this RFC — no storefront exists yet to call it.
 * Included so orders can be seeded for development, and so a future
 * storefront checkout has a ready-made entry point.
 */
export async function createOrder(input: CreateOrderInput) {
  const parsed = createOrderSchema.parse(input)

  const items = parsed.items.map((item) => ({
    ...item,
    lineTotal: Math.round(item.unitPrice * item.quantity * 100) / 100,
  }))

  const { subtotal, taxAmount, total } = computeOrderTotals({
    items: parsed.items,
    shippingCost: parsed.shippingCost,
    taxRate: parsed.taxRate,
  })

  const orderNumber = await generateOrderNumber()

  return prisma.order.create({
    data: {
      orderNumber,
      customerName: parsed.customerName,
      customerEmail: parsed.customerEmail,
      shippingAddress: parsed.shippingAddress,
      items,
      subtotal,
      shippingCost: parsed.shippingCost,
      taxRate: parsed.taxRate,
      taxAmount,
      total,
      status: "PENDING",
      paymentStatus: "UNPAID",
    },
  })
}
```

### `app/api/orders/export/route.ts`

```typescript
import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { getOrders } from "@/lib/actions/orders"

function toCsvValue(value: string | number) {
  const str = String(value)
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str
}

export async function GET(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const orders = await getOrders({
    status: searchParams.get("status") ?? undefined,
    q: searchParams.get("q") ?? undefined,
  })

  const header = ["Order", "Customer", "Email", "Date", "Items", "Status", "Total"]
  const rows = orders.map((order) => [
    order.orderNumber,
    order.customerName,
    order.customerEmail,
    order.createdAt.toISOString().slice(0, 10),
    order.items.reduce((sum, item) => sum + item.quantity, 0),
    order.status,
    order.total.toFixed(2),
  ])

  const csv = [header, ...rows].map((row) => row.map(toCsvValue).join(",")).join("\n")

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": 'attachment; filename="orders.csv"',
    },
  })
}
```

---

## 9. Shell Update: Sign-Out in Sidebar

### `components/layout/Sidebar.tsx` (change)

Adds a footer sign-out button; everything above it is unchanged from RFC-002.

```tsx
"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Box, LogOut } from "lucide-react"
import { NAV_ITEMS } from "@/lib/constants/nav"
import { signOutAdmin } from "@/lib/actions/auth"

export function Sidebar() {
  const pathname = usePathname()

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
          const isActive = href === "/dashboard" ? pathname === href : pathname.startsWith(href)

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
          )
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        <form action={signOutAdmin}>
          <button
            type="submit"
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-white/5 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </form>
      </div>
    </aside>
  )
}
```

### `app/dashboard/page.tsx` (change)

Remove the header's sign-out button and form — it's now in the sidebar on every page, so the overview page just drops it:

```tsx
import { getCurrentAdmin } from "@/lib/session"

export default async function DashboardPage() {
  const admin = await getCurrentAdmin()

  return (
    <div>
      <header className="flex items-center gap-3">
        {admin?.image && (
          <img src={admin.image} alt={admin.name} className="h-10 w-10 rounded-full" />
        )}
        <div>
          <p className="text-sm font-medium text-slate-900">{admin?.name}</p>
          <p className="text-xs text-slate-500">{admin?.email}</p>
        </div>
      </header>

      <main className="mt-10">
        <h1 className="text-xl font-semibold text-slate-900">Dashboard</h1>
        <p className="mt-1 text-sm text-slate-500">
          Analytics and stat cards land here in a later RFC.
        </p>
      </main>
    </div>
  )
}
```

---

## 10. Frontend: Order List

### `components/orders/OrderStatusBadge.tsx`

```tsx
import { ORDER_STATUS_STYLES, ORDER_STATUS_LABELS, type OrderStatusValue } from "@/lib/constants/order-status"

export function OrderStatusBadge({ status }: { status: OrderStatusValue }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${ORDER_STATUS_STYLES[status]}`}>
      {ORDER_STATUS_LABELS[status]}
    </span>
  )
}
```

### `components/orders/OrderStatusFilterTabs.tsx`

```tsx
import Link from "next/link"
import { ORDER_STATUSES, ORDER_STATUS_LABELS } from "@/lib/constants/order-status"

export function OrderStatusFilterTabs({ active, q }: { active: string; q?: string }) {
  const tabs = [{ value: "all", label: "All" }, ...ORDER_STATUSES.map((s) => ({ value: s.toLowerCase(), label: ORDER_STATUS_LABELS[s] }))]

  return (
    <div className="flex gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1">
      {tabs.map((tab) => {
        const isActive = active === tab.value
        const href = `?status=${tab.value}${q ? `&q=${encodeURIComponent(q)}` : ""}`

        return (
          <Link
            key={tab.value}
            href={href}
            className={`shrink-0 rounded-md px-4 py-1.5 text-sm font-medium transition ${
              isActive ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
            }`}
          >
            {tab.label}
          </Link>
        )
      })}
    </div>
  )
}
```

### `components/orders/OrdersTable.tsx`

```tsx
import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { OrderStatusBadge } from "./OrderStatusBadge"
import type { OrderStatusValue } from "@/lib/constants/order-status"

interface OrderRow {
  id: string
  orderNumber: string
  customerName: string
  customerEmail: string
  createdAt: Date
  items: { quantity: number }[]
  status: OrderStatusValue
  total: number
}

export function OrdersTable({ orders }: { orders: OrderRow[] }) {
  if (orders.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        No orders match these filters.
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {/* Desktop table */}
      <table className="hidden w-full text-left text-sm md:table">
        <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3 font-medium">Order</th>
            <th className="px-4 py-3 font-medium">Customer</th>
            <th className="px-4 py-3 font-medium">Date</th>
            <th className="px-4 py-3 font-medium">Items</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 font-medium text-right">Total</th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {orders.map((order) => (
            <tr key={order.id}>
              <td className="px-4 py-4 font-medium text-slate-900">{order.orderNumber}</td>
              <td className="px-4 py-4">
                <p className="font-medium text-slate-800">{order.customerName}</p>
                <p className="text-xs text-slate-500">{order.customerEmail}</p>
              </td>
              <td className="px-4 py-4 text-slate-600">{order.createdAt.toISOString().slice(0, 10)}</td>
              <td className="px-4 py-4 text-slate-600">
                {order.items.reduce((sum, item) => sum + item.quantity, 0)}
              </td>
              <td className="px-4 py-4">
                <OrderStatusBadge status={order.status} />
              </td>
              <td className="px-4 py-4 text-right font-medium text-slate-900">${order.total.toFixed(0)}</td>
              <td className="px-4 py-4 text-right">
                <Link href={`/dashboard/orders/${order.id}`} className="text-slate-400 hover:text-slate-600">
                  <ChevronRight className="h-4 w-4" />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Mobile card list */}
      <div className="divide-y divide-slate-100 md:hidden">
        {orders.map((order) => (
          <Link
            key={order.id}
            href={`/dashboard/orders/${order.id}`}
            className="flex items-center justify-between gap-3 p-4"
          >
            <div className="min-w-0">
              <p className="font-medium text-slate-900">{order.orderNumber}</p>
              <p className="truncate text-sm text-slate-600">{order.customerName}</p>
              <p className="text-xs text-slate-500">{order.createdAt.toISOString().slice(0, 10)}</p>
              <div className="mt-1">
                <OrderStatusBadge status={order.status} />
              </div>
            </div>
            <div className="shrink-0 text-right">
              <p className="font-semibold text-slate-900">${order.total.toFixed(0)}</p>
              <ChevronRight className="ml-auto mt-1 h-4 w-4 text-slate-400" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
```

### `app/dashboard/orders/page.tsx`

```tsx
import { Download, Search } from "lucide-react"
import { getOrders } from "@/lib/actions/orders"
import { OrdersTable } from "@/components/orders/OrdersTable"
import { OrderStatusFilterTabs } from "@/components/orders/OrderStatusFilterTabs"

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>
}) {
  const { status = "all", q } = await searchParams
  const orders = await getOrders({ status, q })

  const exportHref = `/api/orders/export?status=${status}${q ? `&q=${encodeURIComponent(q)}` : ""}`

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Orders</h1>
          <p className="mt-1 text-sm text-slate-500">Track and fulfill customer orders.</p>
        </div>
        <a
          href={exportHref}
          className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <Download className="h-4 w-4" />
          Export
        </a>
      </div>

      <div className="mt-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
        <form className="flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            type="text"
            name="q"
            defaultValue={q}
            placeholder="Search by order ID, customer or email..."
            className="w-full bg-transparent text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
          />
          <input type="hidden" name="status" value={status} />
        </form>

        <OrderStatusFilterTabs active={status} q={q} />
      </div>

      <div className="mt-6">
        <OrdersTable orders={orders} />
      </div>
    </div>
  )
}
```

> **Search UX note:** the search input is a plain GET form (submits on Enter), consistent with `ProductsPage`'s `?q=` pattern from RFC-002 — no client-side JS needed for the basic case. Wiring it to submit-as-you-type would mean converting it to a client component with debouncing; not necessary for this RFC.

---

## 11. Frontend: Order Detail

### `components/orders/OrderStatusSelect.tsx`

```tsx
"use client"

import { useTransition } from "react"
import { updateOrderStatus } from "@/lib/actions/orders"
import { ORDER_STATUSES, ORDER_STATUS_LABELS, type OrderStatusValue } from "@/lib/constants/order-status"

export function OrderStatusSelect({ orderId, status }: { orderId: string; status: OrderStatusValue }) {
  const [pending, startTransition] = useTransition()

  function handleChange(next: OrderStatusValue) {
    startTransition(() => {
      updateOrderStatus(orderId, next)
    })
  }

  return (
    <select
      value={status}
      disabled={pending}
      onChange={(e) => handleChange(e.target.value as OrderStatusValue)}
      className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-60"
    >
      {ORDER_STATUSES.map((value) => (
        <option key={value} value={value}>
          {ORDER_STATUS_LABELS[value]}
        </option>
      ))}
    </select>
  )
}
```

### `components/orders/OrderItemsCard.tsx`

```tsx
interface OrderItemRow {
  productName: string
  productImage?: string | null
  unitPrice: number
  quantity: number
  lineTotal: number
}

interface OrderItemsCardProps {
  items: OrderItemRow[]
  subtotal: number
  shippingCost: number
  taxRate: number
  taxAmount: number
  total: number
}

export function OrderItemsCard({ items, subtotal, shippingCost, taxRate, taxAmount, total }: OrderItemsCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold text-slate-900">Order items</h2>

      <div className="mt-4 divide-y divide-slate-100">
        {items.map((item, index) => (
          <div key={index} className="flex items-center gap-3 py-3">
            <img
              src={item.productImage ?? undefined}
              alt=""
              className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 bg-slate-100 object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="font-medium text-slate-800">{item.productName}</p>
              <p className="text-sm text-slate-500">
                ${item.unitPrice.toFixed(0)} × {item.quantity}
              </p>
            </div>
            <p className="font-medium text-slate-900">${item.lineTotal.toFixed(0)}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-4 text-sm">
        <div className="flex justify-between text-slate-500">
          <span>Subtotal</span>
          <span>${subtotal.toFixed(0)}</span>
        </div>
        <div className="flex justify-between text-slate-500">
          <span>Shipping</span>
          <span>${shippingCost.toFixed(0)}</span>
        </div>
        <div className="flex justify-between text-slate-500">
          <span>Tax ({Math.round(taxRate * 100)}%)</span>
          <span>${taxAmount.toFixed(0)}</span>
        </div>
        <div className="flex justify-between border-t border-slate-100 pt-2 font-semibold text-slate-900">
          <span>Total</span>
          <span>${total.toFixed(0)}</span>
        </div>
      </div>
    </div>
  )
}
```

### `components/orders/OrderSummarySidebar.tsx`

```tsx
import { User, MapPin, CreditCard } from "lucide-react"

interface OrderSummarySidebarProps {
  customerName: string
  customerEmail: string
  shippingAddress: { line1: string; city: string; state: string; zip: string }
  paymentStatus: string
}

function SummaryCard({ icon: Icon, title, children }: { icon: typeof User; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
        <Icon className="h-4 w-4 text-slate-400" />
        {title}
      </div>
      <div className="mt-3">{children}</div>
    </div>
  )
}

export function OrderSummarySidebar({
  customerName,
  customerEmail,
  shippingAddress,
  paymentStatus,
}: OrderSummarySidebarProps) {
  return (
    <div className="space-y-4">
      <SummaryCard icon={User} title="Customer">
        <p className="font-medium text-slate-800">{customerName}</p>
        <p className="text-sm text-slate-500">{customerEmail}</p>
      </SummaryCard>

      <SummaryCard icon={MapPin} title="Shipping address">
        <p className="text-sm text-slate-600">
          {shippingAddress.line1}, {shippingAddress.city}, {shippingAddress.state} {shippingAddress.zip}
        </p>
      </SummaryCard>

      <SummaryCard icon={CreditCard} title="Payment">
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-500">Status</span>
          <span className="font-medium text-slate-800">
            {paymentStatus.charAt(0) + paymentStatus.slice(1).toLowerCase()}
          </span>
        </div>
      </SummaryCard>
    </div>
  )
}
```

### `app/dashboard/orders/[id]/page.tsx`

```tsx
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, Printer } from "lucide-react"
import { getOrderById } from "@/lib/actions/orders"
import { OrderStatusBadge } from "@/components/orders/OrderStatusBadge"
import { OrderStatusSelect } from "@/components/orders/OrderStatusSelect"
import { OrderItemsCard } from "@/components/orders/OrderItemsCard"
import { OrderSummarySidebar } from "@/components/orders/OrderSummarySidebar"

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const order = await getOrderById(id)
  if (!order) notFound()

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <Link
            href="/dashboard/orders"
            className="mt-1 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Back to orders"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">{order.orderNumber}</h1>
              <OrderStatusBadge status={order.status} />
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Placed on {order.createdAt.toISOString().slice(0, 10)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <OrderStatusSelect orderId={order.id} status={order.status} />
          <Link
            href={`/dashboard/orders/${order.id}/invoice`}
            target="_blank"
            className="flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            Invoice
          </Link>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <OrderItemsCard
            items={order.items}
            subtotal={order.subtotal}
            shippingCost={order.shippingCost}
            taxRate={order.taxRate}
            taxAmount={order.taxAmount}
            total={order.total}
          />
        </div>

        <OrderSummarySidebar
          customerName={order.customerName}
          customerEmail={order.customerEmail}
          shippingAddress={order.shippingAddress}
          paymentStatus={order.paymentStatus}
        />
      </div>
    </div>
  )
}
```

### `app/dashboard/orders/[id]/invoice/page.tsx`

A standalone, unstyled-by-the-shell page (it doesn't render inside `app/dashboard/layout.tsx`'s sidebar/topbar — invoices should print cleanly, without admin chrome).

```tsx
import { notFound } from "next/navigation"
import { getOrderById } from "@/lib/actions/orders"
import { PrintButton } from "./PrintButton"

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const order = await getOrderById(id)
  if (!order) notFound()

  return (
    <div className="mx-auto max-w-2xl p-8">
      <div className="mb-6 flex justify-end print:hidden">
        <PrintButton />
      </div>

      <div className="rounded-2xl border border-slate-200 p-8">
        <div className="flex items-start justify-between border-b border-slate-200 pb-6">
          <div>
            <h1 className="text-lg font-bold text-slate-900">OrderFlow</h1>
            <p className="text-sm text-slate-500">Invoice for {order.orderNumber}</p>
          </div>
          <div className="text-right text-sm text-slate-500">
            <p>Placed on {order.createdAt.toISOString().slice(0, 10)}</p>
            <p>Status: {order.status}</p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-6 text-sm">
          <div>
            <p className="font-medium text-slate-700">Billed to</p>
            <p className="mt-1 text-slate-600">{order.customerName}</p>
            <p className="text-slate-500">{order.customerEmail}</p>
          </div>
          <div>
            <p className="font-medium text-slate-700">Shipping address</p>
            <p className="mt-1 text-slate-600">
              {order.shippingAddress.line1}, {order.shippingAddress.city}, {order.shippingAddress.state}{" "}
              {order.shippingAddress.zip}
            </p>
          </div>
        </div>

        <table className="mt-8 w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-slate-500">
            <tr>
              <th className="py-2 font-medium">Item</th>
              <th className="py-2 font-medium">Price</th>
              <th className="py-2 font-medium">Qty</th>
              <th className="py-2 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {order.items.map((item, index) => (
              <tr key={index}>
                <td className="py-2">{item.productName}</td>
                <td className="py-2">${item.unitPrice.toFixed(2)}</td>
                <td className="py-2">{item.quantity}</td>
                <td className="py-2 text-right">${item.lineTotal.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-6 ml-auto max-w-xs space-y-1.5 text-sm">
          <div className="flex justify-between text-slate-500">
            <span>Subtotal</span>
            <span>${order.subtotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-slate-500">
            <span>Shipping</span>
            <span>${order.shippingCost.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-slate-500">
            <span>Tax ({Math.round(order.taxRate * 100)}%)</span>
            <span>${order.taxAmount.toFixed(2)}</span>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold text-slate-900">
            <span>Total</span>
            <span>${order.total.toFixed(2)}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
```

### `app/dashboard/orders/[id]/invoice/PrintButton.tsx`

```tsx
"use client"

import { Printer } from "lucide-react"

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
    >
      <Printer className="h-4 w-4" />
      Print
    </button>
  )
}
```

> **Why the invoice route sits outside `app/dashboard/layout.tsx`'s reach visually:** it's still under `app/dashboard/` (so RFC-001's `middleware.ts` matcher `["/dashboard/:path*"]` protects it), but its own JSX renders a clean, self-contained page rather than relying on the dashboard shell — the `print:hidden` class on the print button's wrapper means only the invoice itself appears in the actual printed/PDF output.

---

## 12. Error Handling Reference

| Error | Where It's Caught | Handling |
|---|---|---|
| Invalid status passed to `updateOrderStatus` | `orderStatusSchema.safeParse` | Returns `{ error: "Invalid status" }`; the `<select>` only ever offers valid values, so this only fires on a malformed direct call |
| `/dashboard/orders/[id]` for a non-existent order | `getOrderById` returns `null` → `notFound()` | Next.js renders the not-found boundary |
| `/dashboard/orders/[id]/invoice` for a non-existent order | Same as above | Same handling — invoice page checks existence independently of the detail page |
| `/api/orders/export` called without a session | Route Handler | `401 Unauthorized` |
| Order search with no matches | `OrdersTable` | "No orders match these filters." empty state, same pattern as `ProductsTable` |
| `createOrder()` called with invalid input (seed scripts, future storefront) | `createOrderSchema.parse` (throws) | Not caught internally — this action isn't behind end-user input yet, so a thrown `ZodError` is the correct behavior until a real caller needs graceful handling |

---

## 13. Navigation Map

```
/dashboard/orders                        → app/dashboard/orders/page.tsx
  → status tab click                     → ?status=<tab> (server re-render)
  → search submit                        → ?q=<term> (server re-render)
  → "Export" link                        → /api/orders/export?status=...&q=... (file download)
  → row click / chevron                  → /dashboard/orders/[id]

/dashboard/orders/[id]                    → app/dashboard/orders/[id]/page.tsx
  → back arrow                           → /dashboard/orders
  → status <select> change               → updateOrderStatus() → badge + dropdown update in place
  → "Invoice" link                       → /dashboard/orders/[id]/invoice (new tab)

/dashboard/orders/[id]/invoice            → app/dashboard/orders/[id]/invoice/page.tsx
  → "Print" button                       → window.print()

Sidebar → "Sign out" (now on every /dashboard/* page) → signOutAdmin() → redirect('/login')
```

---

## 14. Design System Compliance

Reuses every token from RFC-001–003. New additions:

| Token | Value |
|---|---|
| Status — Pending | `bg-orange-100 text-orange-700` |
| Status — Processing | `bg-blue-100 text-blue-700` |
| Status — Shipped | `bg-cyan-100 text-cyan-700` |
| Status — Delivered | `bg-green-100 text-green-700` |
| Status — Cancelled | `bg-slate-100 text-slate-500` |
| Filter tabs (inactive track) | `bg-slate-100`, `rounded-lg`, `p-1` |
| Filter tab (active) | `bg-white text-slate-900 shadow-sm`, `rounded-md` |
| Filter tab (inactive) | `text-slate-500 hover:text-slate-700` |
| Detail page grid | `grid-cols-1 lg:grid-cols-3` — items card spans `lg:col-span-2`, summary cards form the third column |
| Summary card | Same `bg-white border-slate-200 rounded-2xl p-5` as `CategoryCard`/product form cards |
| Export/Invoice buttons | Same secondary-button style as `GoogleButton` from RFC-001: `border-slate-300`, `hover:bg-slate-50` |
| Print-only visibility | `print:hidden` on any control that shouldn't appear in the printed invoice |
| Responsive breakpoint | `md` (768px) for the orders table → card list, same as `ProductsTable`; `lg` (1024px) for the detail page's two-column layout |

---

## 15. Out of Scope (This RFC)

- **A public storefront / checkout flow** — there is no customer-facing site yet, so orders can't currently be placed by an actual customer. `createOrder()` exists for seeding/testing and as a future integration point, but building the storefront itself is a separate, much larger project.
- **Customer accounts** — no `Customer` model or customer login; customer identity lives only as snapshotted fields on each `Order`.
- **Real payment processing** — `paymentStatus` is a simple enum set at order creation; there's no Stripe/payment-gateway integration or refund workflow here.
- **Editing an order's items/address after creation** — only `status` is editable from the admin UI. Correcting a shipping address or item list would need its own flow (and probably a payment-provider reconciliation step), which is out of scope.
- **Automatic status transitions** (e.g. auto-marking "Shipped" when a tracking number is added) — status changes are manual only.
- **Server-generated PDF invoices** — the invoice page is designed to be printed/saved-as-PDF by the browser; a true server-rendered PDF file (e.g. via a PDF library, emailed automatically) is a reasonable future enhancement, not built here.
- **Bulk status updates or bulk export selection** — export always exports the current filtered view, not a selected subset of rows.

---

## 16. Implementation Checklist

### Database
- [ ] Add `Order` model, `OrderItem`/`ShippingAddress` composite types, `OrderStatus`/`PaymentStatus` enums to `prisma/schema.prisma`
- [ ] Run `npx prisma generate` and `npx prisma db push`
- [ ] Seed a handful of test orders (via `createOrder()` in a one-off script, or directly in Prisma Studio) to verify the UI against real data

### Backend
- [ ] Create `lib/validations/orders.ts` — `orderStatusSchema`, `createOrderSchema`
- [ ] Create `lib/utils/order.ts` — `computeOrderTotals()`, `generateOrderNumber()`
- [ ] Create `lib/constants/order-status.ts` — labels + colors
- [ ] Create `lib/actions/orders.ts` — `getOrders()`, `getOrderById()`, `updateOrderStatus()`, `createOrder()`
- [ ] Create `app/api/orders/export/route.ts`

### Frontend
- [ ] Create `components/orders/OrderStatusBadge.tsx`
- [ ] Create `components/orders/OrderStatusFilterTabs.tsx`
- [ ] Create `components/orders/OrdersTable.tsx`
- [ ] Create `components/orders/OrderStatusSelect.tsx`
- [ ] Create `components/orders/OrderItemsCard.tsx`
- [ ] Create `components/orders/OrderSummarySidebar.tsx`
- [ ] Create `app/dashboard/orders/page.tsx`
- [ ] Create `app/dashboard/orders/[id]/page.tsx`
- [ ] Create `app/dashboard/orders/[id]/invoice/page.tsx` + `PrintButton.tsx`

### Shell Update
- [ ] Update `components/layout/Sidebar.tsx` — add sign-out footer button
- [ ] Update `app/dashboard/page.tsx` — remove the now-redundant inline sign-out button

### Verification
- [ ] `/dashboard/orders` lists all seeded orders, newest first
- [ ] Clicking a status tab filters the list; "All" shows everything again
- [ ] Searching by order number, customer name, or email filters correctly (case-insensitive)
- [ ] Clicking "Export" downloads a `orders.csv` reflecting the currently active filter/search
- [ ] Clicking a row opens `/dashboard/orders/[id]` with matching items, totals, customer, and address
- [ ] Changing the status dropdown updates the badge on both the detail page and back on the list page
- [ ] Clicking "Invoice" opens a clean printable page in a new tab; the "Print" button isn't present in the browser's print preview
- [ ] Visiting an order ID that doesn't exist shows the not-found page, not a crash
- [ ] `/dashboard/orders` on a phone-width viewport (< 768px): table becomes a stacked card list, filter tabs scroll horizontally without wrapping awkwardly
- [ ] `/dashboard/orders/[id]` on a phone-width viewport (< 1024px): summary cards stack below the items card instead of sitting beside it
- [ ] "Sign out" appears in the sidebar on every `/dashboard/*` page, including Orders
- [ ] `npx tsc --noEmit` — no type errors
- [ ] `npm run lint` — no warnings
