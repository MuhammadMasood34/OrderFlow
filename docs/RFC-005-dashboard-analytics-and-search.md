# RFC-005: Dashboard Analytics and Search & Filter Functionality

**Author:** Masood
**Status:** Draft
**Created:** August 2026
**Depends on:** RFC-001 (Auth), RFC-002 (Products + shell), RFC-003 (Categories + primary image), RFC-004 (Orders) — this RFC is purely additive derived-data on top of the `Product`, `Category`, and `Order` models. No new Prisma models.
**Target:** Full-stack Next.js app (`app/`, `prisma/`, `lib/`)

---

## 1. Goal & Motivation

### Goals

1. **Replace the placeholder `/dashboard` overview page** (RFC-001's stub, still empty as of RFC-004) with the real dashboard: 4 stat cards (Total Revenue, Orders, Customers, Avg. Order Value) with month-over-month change indicators, a 6-month revenue chart, a sales-by-category breakdown, and a recent-orders list.
2. **Ship the two remaining "Search and filter" gaps** flagged as out of scope in earlier RFCs:
   - The topbar's "Search products, orders, customers..." box — currently a static input with no behavior — becomes a real global search with results dropdown.
   - The Products page gets a visible search bar plus category and status filter dropdowns (RFC-002's `getProducts()` already accepted a search term internally, but the page never rendered an input for it, and category/status filtering never existed).

### Motivation

This closes out the last two items from the original project brief — "Dashboard with analytics (charts, stats)" and "Search and filter functionality" — using only data that already exists (`Product`, `Category`, `Order`). No new Prisma models are needed; every number on the dashboard is derived at request time from records the previous four RFCs already created.

### Assumptions

- **No dedicated `Customer` model exists** (established in RFC-004) — "Customers" on the dashboard means **distinct customer emails seen across orders**, not registered accounts. This is a reasonable proxy given the current data model, but it's worth knowing it's a proxy, not a hard customer count.
- **Month-over-month comparisons use calendar months** (1st of this month vs. the entirety of last month), not a rolling 30-day window. This is the simplest, most explainable version of "vs last month" and matches what the reference screenshot implies.
- **Analytics are computed live on every request**, not cached or pre-aggregated. Fine at this project's scale; if the order volume grows large enough for this to matter, a nightly aggregation job/materialized stats collection is the natural next step — not built here.
- **New dependency required:** the revenue chart needs a charting library. This RFC uses `recharts`. Per `AGENTS.md`'s "do not install new dependencies without explicit approval" rule, this is flagged explicitly in Section 2 and the checklist rather than silently assumed.

---

## 2. Overview

### ⚠️ New Dependency (Needs Approval)

| Package | Why |
|---|---|
| `recharts` | Renders the "Revenue overview" area chart. Nothing else in this RFC needs a charting library — the "Sales by category" bars are plain styled `<div>`s, no library required. |

### Modified Pages

| File | Change |
|---|---|
| `app/dashboard/page.tsx` (RFC-004) | Replaced entirely — real dashboard: stat cards, charts, recent orders |
| `app/dashboard/products/page.tsx` (RFC-002) | Adds a visible search bar + category/status filter dropdowns |

### Modified Components

| File | Change |
|---|---|
| `components/layout/Topbar.tsx` (RFC-002) | Search input replaced with `<GlobalSearch />` |

### Modified Server Actions

| File | Change |
|---|---|
| `lib/actions/products.ts` (RFC-002) | `getProducts()` signature changes from `(searchTerm?)` to `(filters: { q?, categoryId?, status? })` |

### New Server Actions

| File | Purpose |
|---|---|
| `lib/actions/dashboard.ts` | `getDashboardStats()`, `getRevenueOverview()`, `getSalesByCategory()` |
| `lib/actions/search.ts` | `globalSearch(query)` — combined Products + Orders search for the topbar |

### New Lib Files

| File | Purpose |
|---|---|
| `lib/utils/dashboard.ts` | `getMonthRange()`, `percentChange()`, `formatCurrency()` |

### New Components

| File | Purpose |
|---|---|
| `components/dashboard/StatCard.tsx` | One metric — label, value, vs-last-month delta |
| `components/dashboard/RevenueChart.tsx` | 6-month revenue area chart (`recharts`, client component) |
| `components/dashboard/SalesByCategoryChart.tsx` | Horizontal bar breakdown by category, current month |
| `components/dashboard/RecentOrdersCard.tsx` | Latest orders, "View all" link to `/dashboard/orders` |
| `components/layout/GlobalSearch.tsx` | Debounced topbar search with a results dropdown |
| `components/products/ProductFilters.tsx` | Search input + category/status `<select>`s for the Products page |

---

## 3. Architecture Diagrams

### Dashboard Data Flow

```mermaid
graph TD
    A["/dashboard (page.tsx)"] --> B["getDashboardStats()"]
    A --> C["getRevenueOverview()"]
    A --> D["getSalesByCategory()"]
    A --> E["getOrders() — take 5, newest first (RFC-004)"]

    B --> F["Order.findMany — this month vs last month"]
    C --> G["Order.findMany — last 6 months, bucketed by month"]
    D --> H["Order.findMany (this month) + Product.findMany (categoryId lookup) + Category.findMany (names)"]

    F --> I["4 StatCards"]
    G --> J["RevenueChart"]
    H --> K["SalesByCategoryChart"]
    E --> L["RecentOrdersCard"]
```

### Global Search Sequence

```mermaid
sequenceDiagram
    participant Admin
    participant Search as GlobalSearch (client)
    participant Action as globalSearch()
    participant DB as MongoDB (Prisma)

    Admin->>Search: Type "sneak" in topbar search
    Search->>Search: Debounce 300ms
    Search->>Action: globalSearch("sneak")
    Action->>DB: Product.findMany (name contains, take 5)
    Action->>DB: Order.findMany (orderNumber/customer contains, take 5)
    DB-->>Action: matches
    Action-->>Search: { products: [...], orders: [...] }
    Search-->>Admin: Dropdown panel — "Products" section, "Orders" section

    Admin->>Search: Click a product result
    Search->>Admin: Navigate to /dashboard/products/[id]/edit
```

### Product Filters Flow

```mermaid
graph TD
    A["/dashboard/products"] --> B["ProductFilters (client)"]
    B -->|"Type in search"| C["?q=..."]
    B -->|"Select category"| D["?categoryId=..."]
    B -->|"Select status"| E["?status=..."]
    C --> F["getProducts({ q, categoryId, status })"]
    D --> F
    E --> F
    F --> G["ProductsTable renders filtered rows"]
```

---

## 4. Folder Structure

Extends RFC-001–004 — new items marked `NEW`, changed items marked `MODIFIED`.

```text
app/
└── dashboard/
    ├── page.tsx                          ← MODIFIED: real dashboard (stats, charts, recent orders)
    └── products/
        └── page.tsx                      ← MODIFIED: adds ProductFilters

lib/
├── actions/
│   ├── products.ts                       ← MODIFIED: getProducts() takes a filters object
│   ├── dashboard.ts                      ← NEW: getDashboardStats, getRevenueOverview, getSalesByCategory
│   └── search.ts                         ← NEW: globalSearch()
└── utils/
    ├── product-image.ts                  (RFC-003, unchanged)
    ├── order.ts                          (RFC-004, unchanged)
    └── dashboard.ts                      ← NEW: getMonthRange(), percentChange(), formatCurrency()

components/
├── layout/
│   ├── Topbar.tsx                        ← MODIFIED: uses <GlobalSearch />
│   └── GlobalSearch.tsx                  ← NEW
├── products/
│   └── ProductFilters.tsx                ← NEW
└── dashboard/
    ├── StatCard.tsx                      ← NEW
    ├── RevenueChart.tsx                  ← NEW
    ├── SalesByCategoryChart.tsx          ← NEW
    └── RecentOrdersCard.tsx              ← NEW
```

No `prisma/schema.prisma` changes — this RFC is read-only against existing models.

---

## 5. Backend: Shared Utilities

### `lib/utils/dashboard.ts`

```typescript
export function getMonthRange(monthsAgo: number) {
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth() - monthsAgo, 1)
  const end = new Date(now.getFullYear(), now.getMonth() - monthsAgo + 1, 1)
  return { start, end }
}

export function percentChange(current: number, previous: number): number {
  if (previous === 0) return current === 0 ? 0 : 100
  return Math.round(((current - previous) / previous) * 1000) / 10
}

export function formatCurrency(value: number): string {
  return `$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`
}

export const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
```

### `lib/actions/dashboard.ts`

```typescript
"use server"

import { prisma } from "@/lib/prisma"
import { getMonthRange, percentChange, MONTH_LABELS } from "@/lib/utils/dashboard"

export async function getDashboardStats() {
  const { start: currentStart } = getMonthRange(0)
  const { start: lastStart, end: lastEnd } = getMonthRange(1)

  const [currentOrders, lastOrders] = await Promise.all([
    prisma.order.findMany({ where: { createdAt: { gte: currentStart } } }),
    prisma.order.findMany({ where: { createdAt: { gte: lastStart, lt: lastEnd } } }),
  ])

  const totalRevenue = currentOrders.reduce((sum, o) => sum + o.total, 0)
  const lastRevenue = lastOrders.reduce((sum, o) => sum + o.total, 0)

  const ordersCount = currentOrders.length
  const lastOrdersCount = lastOrders.length

  const customers = new Set(currentOrders.map((o) => o.customerEmail)).size
  const lastCustomers = new Set(lastOrders.map((o) => o.customerEmail)).size

  const avgOrderValue = ordersCount ? totalRevenue / ordersCount : 0
  const lastAvgOrderValue = lastOrdersCount ? lastRevenue / lastOrdersCount : 0

  return {
    totalRevenue,
    totalRevenueChange: percentChange(totalRevenue, lastRevenue),
    ordersCount,
    ordersCountChange: percentChange(ordersCount, lastOrdersCount),
    customers,
    customersChange: percentChange(customers, lastCustomers),
    avgOrderValue,
    avgOrderValueChange: percentChange(avgOrderValue, lastAvgOrderValue),
  }
}

export async function getRevenueOverview() {
  const { start } = getMonthRange(5) // 6 months of data, including the current month
  const orders = await prisma.order.findMany({
    where: { createdAt: { gte: start } },
    select: { total: true, createdAt: true },
  })

  const buckets = new Map<string, number>()
  for (let i = 5; i >= 0; i--) {
    const { start: monthStart } = getMonthRange(i)
    buckets.set(`${monthStart.getFullYear()}-${monthStart.getMonth()}`, 0)
  }

  for (const order of orders) {
    const key = `${order.createdAt.getFullYear()}-${order.createdAt.getMonth()}`
    if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + order.total)
  }

  return Array.from(buckets.entries()).map(([key, revenue]) => {
    const [, month] = key.split("-").map(Number)
    return { month: MONTH_LABELS[month], revenue: Math.round(revenue) }
  })
}

export async function getSalesByCategory() {
  const { start } = getMonthRange(0)
  const orders = await prisma.order.findMany({
    where: { createdAt: { gte: start } },
    select: { items: true },
  })

  const productIds = [
    ...new Set(orders.flatMap((o) => o.items.map((i) => i.productId).filter((id): id is string => !!id))),
  ]

  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    select: { id: true, categoryId: true },
  })
  const productToCategory = new Map(products.map((p) => [p.id, p.categoryId]))

  const revenueByCategory = new Map<string, number>()
  for (const order of orders) {
    for (const item of order.items) {
      const categoryId = item.productId ? productToCategory.get(item.productId) : null
      if (!categoryId) continue
      revenueByCategory.set(categoryId, (revenueByCategory.get(categoryId) ?? 0) + item.lineTotal)
    }
  }

  const categories = await prisma.category.findMany({
    where: { id: { in: [...revenueByCategory.keys()] } },
    select: { id: true, name: true },
  })

  return categories
    .map((category) => ({ name: category.name, revenue: Math.round(revenueByCategory.get(category.id) ?? 0) }))
    .sort((a, b) => b.revenue - a.revenue)
}
```

> **Why `getSalesByCategory` does two extra queries instead of a single aggregation:** `items` is an embedded array on `Order`, and category membership lives on `Product`, not on the order item itself (an order item only snapshots `productId`). MongoDB/Prisma can't join through an embedded array in one query, so this does the join in application code: fetch this month's orders → collect the distinct product IDs referenced → look up each product's category → sum. At this project's order volume that's a handful of queries and negligible cost; if this ever becomes a bottleneck, denormalizing `categoryId` onto `OrderItem` at order-creation time would remove the join entirely.

### `lib/actions/search.ts`

```typescript
"use server"

import { prisma } from "@/lib/prisma"
import { getPrimaryImage } from "@/lib/utils/product-image"

export interface GlobalSearchResult {
  products: { id: string; name: string; image?: string }[]
  orders: { id: string; orderNumber: string; customerName: string }[]
}

export async function globalSearch(query: string): Promise<GlobalSearchResult> {
  const q = query.trim()
  if (q.length < 2) return { products: [], orders: [] }

  const [products, orders] = await Promise.all([
    prisma.product.findMany({
      where: { name: { contains: q, mode: "insensitive" } },
      take: 5,
      select: { id: true, name: true, images: true },
    }),
    prisma.order.findMany({
      where: {
        OR: [
          { orderNumber: { contains: q, mode: "insensitive" } },
          { customerName: { contains: q, mode: "insensitive" } },
          { customerEmail: { contains: q, mode: "insensitive" } },
        ],
      },
      take: 5,
      select: { id: true, orderNumber: true, customerName: true },
    }),
  ])

  return {
    products: products.map((p) => ({ id: p.id, name: p.name, image: getPrimaryImage(p.images) })),
    orders: orders.map((o) => ({ id: o.id, orderNumber: o.orderNumber, customerName: o.customerName })),
  }
}
```

> **Customers aren't part of `globalSearch`'s results** even though the placeholder text says "Search products, orders, customers..." — there's no `Customer` model to search (per the RFC-004 assumption). Searching by customer name/email already surfaces the matching **orders** for that customer, which covers the practical use case; a literal customer directory search will make sense once/if a `Customer` model exists.

### `lib/actions/products.ts` (change)

Only `getProducts()` changes — everything else from RFC-002/RFC-003 is untouched.

```typescript
export interface ProductFilters {
  q?: string
  categoryId?: string
  status?: string
}

export async function getProducts(filters: ProductFilters = {}) {
  const { q, categoryId, status } = filters

  return prisma.product.findMany({
    where: {
      ...(q ? { name: { contains: q, mode: "insensitive" } } : {}),
      ...(categoryId && categoryId !== "all" ? { categoryId } : {}),
      ...(status && status !== "all" ? { status: status.toUpperCase() as never } : {}),
    },
    include: { category: true },
    orderBy: { createdAt: "desc" },
  })
}
```

---

## 6. Frontend: Dashboard

### `components/dashboard/StatCard.tsx`

```tsx
import { ArrowUpRight, ArrowDownRight, type LucideIcon } from "lucide-react"

interface StatCardProps {
  label: string
  value: string
  change: number
  icon: LucideIcon
}

export function StatCard({ label, value, change, icon: Icon }: StatCardProps) {
  const isPositive = change >= 0

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between">
        <p className="text-sm text-slate-500">{label}</p>
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
          <Icon className="h-4 w-4" />
        </span>
      </div>

      <p className="mt-3 text-2xl font-bold text-slate-900">{value}</p>

      <p className={`mt-1 flex items-center gap-1 text-xs font-medium ${isPositive ? "text-green-600" : "text-red-600"}`}>
        {isPositive ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
        {Math.abs(change)}% vs last month
      </p>
    </div>
  )
}
```

### `components/dashboard/RevenueChart.tsx`

```tsx
"use client"

import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"

interface RevenuePoint {
  month: string
  revenue: number
}

export function RevenueChart({ data }: { data: RevenuePoint[] }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold text-slate-900">Revenue overview</h2>
      <p className="text-sm text-slate-500">Monthly revenue for the last 6 months</p>

      <div className="mt-4 h-64">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ left: -20 }}>
            <defs>
              <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563eb" stopOpacity={0.25} />
                <stop offset="100%" stopColor="#2563eb" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#94a3b8" }} />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 12, fill: "#94a3b8" }}
              tickFormatter={(value) => `$${value / 1000}k`}
            />
            <Tooltip formatter={(value: number) => [`$${value.toLocaleString()}`, "Revenue"]} />
            <Area type="monotone" dataKey="revenue" stroke="#2563eb" strokeWidth={2} fill="url(#revenueFill)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
```

### `components/dashboard/SalesByCategoryChart.tsx`

Plain styled bars — no charting library needed for a simple horizontal breakdown.

```tsx
interface CategorySales {
  name: string
  revenue: number
}

export function SalesByCategoryChart({ data }: { data: CategorySales[] }) {
  const max = Math.max(...data.map((d) => d.revenue), 1)

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold text-slate-900">Sales by category</h2>
      <p className="text-sm text-slate-500">Revenue distribution this month</p>

      <div className="mt-6 space-y-4">
        {data.length === 0 && <p className="text-sm text-slate-400">No sales recorded this month yet.</p>}

        {data.map((category) => (
          <div key={category.name} className="flex items-center gap-3">
            <span className="w-20 shrink-0 truncate text-sm text-slate-600">{category.name}</span>
            <div className="h-2.5 flex-1 rounded-full bg-slate-100">
              <div
                className="h-2.5 rounded-full bg-blue-600"
                style={{ width: `${Math.max((category.revenue / max) * 100, 4)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
```

### `components/dashboard/RecentOrdersCard.tsx`

```tsx
import Link from "next/link"
import { OrderStatusBadge } from "@/components/orders/OrderStatusBadge"
import type { OrderStatusValue } from "@/lib/constants/order-status"

interface RecentOrder {
  id: string
  orderNumber: string
  customerName: string
  createdAt: Date
  status: OrderStatusValue
  total: number
}

export function RecentOrdersCard({ orders }: { orders: RecentOrder[] }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-semibold text-slate-900">Recent orders</h2>
          <p className="text-sm text-slate-500">Latest activity from your store</p>
        </div>
        <Link href="/dashboard/orders" className="text-sm font-medium text-blue-600 hover:text-blue-700">
          View all
        </Link>
      </div>

      <div className="mt-4 divide-y divide-slate-100">
        {orders.length === 0 && <p className="py-6 text-center text-sm text-slate-400">No orders yet.</p>}

        {orders.map((order) => (
          <Link
            key={order.id}
            href={`/dashboard/orders/${order.id}`}
            className="flex items-center justify-between gap-3 py-3"
          >
            <div className="min-w-0">
              <p className="font-medium text-slate-800">{order.orderNumber}</p>
              <p className="truncate text-sm text-slate-500">{order.customerName}</p>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <OrderStatusBadge status={order.status} />
              <span className="w-14 text-right text-sm font-medium text-slate-900">${order.total.toFixed(0)}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
```

### `app/dashboard/page.tsx` (real dashboard)

```tsx
import Link from "next/link"
import { Plus, DollarSign, ShoppingCart, Users, TrendingUp } from "lucide-react"
import { getDashboardStats, getRevenueOverview, getSalesByCategory } from "@/lib/actions/dashboard"
import { getOrders } from "@/lib/actions/orders"
import { getCurrentAdmin } from "@/lib/session"
import { formatCurrency } from "@/lib/utils/dashboard"
import { StatCard } from "@/components/dashboard/StatCard"
import { RevenueChart } from "@/components/dashboard/RevenueChart"
import { SalesByCategoryChart } from "@/components/dashboard/SalesByCategoryChart"
import { RecentOrdersCard } from "@/components/dashboard/RecentOrdersCard"

export default async function DashboardPage() {
  const [admin, stats, revenue, categorySales, recentOrders] = await Promise.all([
    getCurrentAdmin(),
    getDashboardStats(),
    getRevenueOverview(),
    getSalesByCategory(),
    getOrders().then((orders) => orders.slice(0, 5)),
  ])

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">
            Welcome back, {admin?.name.split(" ")[0]}. Here&apos;s what&apos;s happening today.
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

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total Revenue" value={formatCurrency(stats.totalRevenue)} change={stats.totalRevenueChange} icon={DollarSign} />
        <StatCard label="Orders" value={stats.ordersCount.toLocaleString()} change={stats.ordersCountChange} icon={ShoppingCart} />
        <StatCard label="Customers" value={stats.customers.toLocaleString()} change={stats.customersChange} icon={Users} />
        <StatCard label="Avg. Order Value" value={formatCurrency(stats.avgOrderValue)} change={stats.avgOrderValueChange} icon={TrendingUp} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <RevenueChart data={revenue} />
        </div>
        <SalesByCategoryChart data={categorySales} />
      </div>

      <div className="mt-6">
        <RecentOrdersCard orders={recentOrders} />
      </div>
    </div>
  )
}
```

> **Stat card grid on mobile:** `grid-cols-2` (two per row) rather than stacking all four in one column — four single-column cards on a phone pushes everything else too far down; two-up keeps the dashboard scannable on small screens while still fitting comfortably. At `lg` it becomes the reference screenshot's 4-across layout.

---

## 7. Frontend: Global Search

### `components/layout/GlobalSearch.tsx`

```tsx
"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Search, Package, ShoppingCart, Loader2 } from "lucide-react"
import { globalSearch, type GlobalSearchResult } from "@/lib/actions/search"

const emptyResults: GlobalSearchResult = { products: [], orders: [] }

export function GlobalSearch() {
  const router = useRouter()
  const containerRef = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState("")
  const [results, setResults] = useState<GlobalSearchResult>(emptyResults)
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults(emptyResults)
      return
    }

    setLoading(true)
    const timeout = setTimeout(async () => {
      const data = await globalSearch(query)
      setResults(data)
      setLoading(false)
    }, 300)

    return () => clearTimeout(timeout)
  }, [query])

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  function goTo(href: string) {
    setOpen(false)
    setQuery("")
    router.push(href)
  }

  const hasResults = results.products.length > 0 || results.orders.length > 0
  const showDropdown = open && query.trim().length >= 2

  return (
    <div ref={containerRef} className="relative flex-1 max-w-md">
      <div className="flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2">
        <Search className="h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          placeholder="Search products, orders, customers..."
          className="w-full bg-transparent text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
        />
        {loading && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
      </div>

      {showDropdown && (
        <div className="absolute left-0 right-0 top-full z-30 mt-2 max-h-96 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
          {!loading && !hasResults && (
            <p className="p-4 text-sm text-slate-400">No results for &quot;{query}&quot;</p>
          )}

          {results.products.length > 0 && (
            <div className="border-b border-slate-100 p-2">
              <p className="px-2 py-1 text-xs font-medium uppercase tracking-wide text-slate-400">Products</p>
              {results.products.map((product) => (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => goTo(`/dashboard/products/${product.id}/edit`)}
                  className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-slate-50"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                    {product.image ? (
                      <img src={product.image} alt="" className="h-8 w-8 rounded-lg object-cover" />
                    ) : (
                      <Package className="h-4 w-4" />
                    )}
                  </span>
                  <span className="truncate text-sm text-slate-700">{product.name}</span>
                </button>
              ))}
            </div>
          )}

          {results.orders.length > 0 && (
            <div className="p-2">
              <p className="px-2 py-1 text-xs font-medium uppercase tracking-wide text-slate-400">Orders</p>
              {results.orders.map((order) => (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => goTo(`/dashboard/orders/${order.id}`)}
                  className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-slate-50"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                    <ShoppingCart className="h-4 w-4" />
                  </span>
                  <span className="truncate text-sm text-slate-700">
                    {order.orderNumber} — {order.customerName}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
```

### `components/layout/Topbar.tsx` (change)

Only the search block changes — the rest of RFC-002's Topbar (mobile menu button, notification bell, admin avatar) is unchanged.

```tsx
import { GlobalSearch } from "./GlobalSearch"

// ...replacing the old inline search markup:
<div className="hidden sm:block sm:flex-1 sm:max-w-md">
  <GlobalSearch />
</div>
```

---

## 8. Frontend: Product Filters

### `components/products/ProductFilters.tsx`

```tsx
"use client"

import { useRouter, useSearchParams, usePathname } from "next/navigation"
import { Search } from "lucide-react"

interface CategoryOption {
  id: string
  name: string
}

export function ProductFilters({ categories }: { categories: CategoryOption[] }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  function updateParam(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString())
    if (value && value !== "all") params.set(key, value)
    else params.delete(key)
    router.push(`${pathname}?${params.toString()}`)
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <div className="flex flex-1 items-center gap-2 rounded-lg border border-slate-300 px-3 py-2">
        <Search className="h-4 w-4 text-slate-400" />
        <input
          type="text"
          defaultValue={searchParams.get("q") ?? ""}
          onChange={(e) => updateParam("q", e.target.value)}
          placeholder="Search by name..."
          className="w-full bg-transparent text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
        />
      </div>

      <select
        defaultValue={searchParams.get("categoryId") ?? "all"}
        onChange={(e) => updateParam("categoryId", e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
      >
        <option value="all">All categories</option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
      </select>

      <select
        defaultValue={searchParams.get("status") ?? "all"}
        onChange={(e) => updateParam("status", e.target.value)}
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
      >
        <option value="all">All statuses</option>
        <option value="ACTIVE">Active</option>
        <option value="DRAFT">Draft</option>
        <option value="ARCHIVED">Archived</option>
      </select>
    </div>
  )
}
```

> **Why the search input updates on every keystroke without a debounce:** it edits the URL via `router.push`, and Next.js only re-fetches the server component when the URL actually changes — typing fast still triggers a request per keystroke here, which is fine at this data size. If the product catalog grows large enough for that to feel laggy, add the same 300ms debounce pattern used in `GlobalSearch`.

### `app/dashboard/products/page.tsx` (change)

```tsx
import Link from "next/link"
import { Plus } from "lucide-react"
import { getProducts } from "@/lib/actions/products"
import { getCategories } from "@/lib/actions/categories"
import { ProductsTable } from "@/components/products/ProductsTable"
import { ProductFilters } from "@/components/products/ProductFilters"

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; categoryId?: string; status?: string }>
}) {
  const { q, categoryId, status } = await searchParams
  const [products, categories] = await Promise.all([
    getProducts({ q, categoryId, status }),
    getCategories(),
  ])

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Products</h1>
          <p className="mt-1 text-sm text-slate-500">Manage your catalog, pricing and inventory.</p>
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
        <ProductFilters categories={categories} />
      </div>

      <div className="mt-4">
        <ProductsTable products={products} />
      </div>
    </div>
  )
}
```

---

## 9. Error Handling Reference

| Error | Where It's Caught | Handling |
|---|---|---|
| `globalSearch()` called with < 2 characters | `globalSearch()`'s early return | Returns empty results — dropdown doesn't open (`showDropdown` requires `query.trim().length >= 2`) |
| No dashboard data yet (fresh install, zero orders) | `getDashboardStats`/`getRevenueOverview`/`getSalesByCategory` | All default to zeroed/empty results — stat cards show `$0`/`0`, revenue chart shows a flat line at $0, category chart shows "No sales recorded this month yet." |
| `getSalesByCategory` product/category lookups return nothing (all order items reference deleted products) | Falls through the `if (!categoryId) continue` guard | Those items are simply excluded from the breakdown rather than erroring |
| Product filter combination matches nothing | `ProductsTable`'s existing empty state (RFC-002) | "No products yet..." message — same component, no new empty state needed |
| `recharts` not installed | Build/runtime error on `RevenueChart` | Caught at build time via `pnpm typecheck`/`pnpm build`, not a runtime concern — flagged in the checklist below |

---

## 10. Navigation Map (Additions)

```
/dashboard                          → app/dashboard/page.tsx (now the real dashboard, not a placeholder)
  → "Add product" button            → /dashboard/products/new
  → stat cards, charts              → informational only, no navigation
  → "Recent orders" row click       → /dashboard/orders/[id]
  → "View all" (Recent orders)      → /dashboard/orders

Topbar → GlobalSearch
  → type 2+ characters              → results dropdown (Products, Orders)
  → click a product result          → /dashboard/products/[id]/edit
  → click an order result           → /dashboard/orders/[id]
  → click outside                   → dropdown closes

/dashboard/products                 → ProductFilters added above the table
  → type in search                  → ?q=...
  → change category dropdown        → ?categoryId=...
  → change status dropdown          → ?status=...
```

---

## 11. Design System Compliance

Reuses every token established in RFC-001–004. New additions:

| Token | Value |
|---|---|
| Stat card icon chip | `bg-blue-100 text-blue-600`, `rounded-lg`, `h-9 w-9` — same chip style as `CategoryCard`'s icon |
| Positive change indicator | `text-green-600` with `ArrowUpRight` |
| Negative change indicator | `text-red-600` with `ArrowDownRight` |
| Chart card | Same `bg-white border-slate-200 rounded-2xl p-5` as every other dashboard card |
| Revenue chart line/fill | `#2563eb` (Tailwind `blue-600`) — matches the primary button color used everywhere else |
| Category bar | `bg-blue-600` fill on `bg-slate-100` track, `rounded-full` |
| Search results dropdown | `bg-white border-slate-200 rounded-lg shadow-lg`, section labels `text-xs uppercase tracking-wide text-slate-400` |
| Stat card grid | `grid-cols-2` (mobile) → `lg:grid-cols-4` (desktop) |
| Dashboard charts grid | `grid-cols-1` (mobile) → `lg:grid-cols-3`, revenue chart `lg:col-span-2` |

---

## 12. Out of Scope (This RFC)

- **A dedicated `Customer` model / customer directory search** — "Customers" stays a derived count from order emails; searching by customer surfaces their orders, not a customer profile page.
- **Custom date-range selection for the dashboard** (e.g. "last 30 days" vs "last quarter" toggle) — fixed to calendar month-over-month and a fixed 6-month revenue window.
- **Exporting dashboard charts/stats** — CSV export exists for the Orders list (RFC-004) only.
- **Real-time updates** (e.g. dashboard numbers updating live via websockets as new orders come in) — every number is computed fresh on page load/navigation, not pushed.
- **Saved searches or search history** in the global search dropdown.
- **Fuzzy/typo-tolerant search** — matching is a case-insensitive substring (`contains`), not fuzzy; "sneaker" won't match a search for "sneeker."
- **Pre-aggregated/cached analytics** — acceptable at current scale; noted in Section 1 as a future optimization if order volume grows significantly.

---

## 13. Implementation Checklist

### ⚠️ Dependency Approval
- [ ] Confirm `recharts` is approved to add (per `AGENTS.md`'s no-new-dependencies-without-approval rule), then `pnpm add recharts`

### Backend
- [ ] Create `lib/utils/dashboard.ts` — `getMonthRange()`, `percentChange()`, `formatCurrency()`, `MONTH_LABELS`
- [ ] Create `lib/actions/dashboard.ts` — `getDashboardStats()`, `getRevenueOverview()`, `getSalesByCategory()`
- [ ] Create `lib/actions/search.ts` — `globalSearch()`
- [ ] Update `lib/actions/products.ts` — `getProducts()` takes a `ProductFilters` object instead of a single string

### Frontend — Dashboard
- [ ] Create `components/dashboard/StatCard.tsx`
- [ ] Create `components/dashboard/RevenueChart.tsx`
- [ ] Create `components/dashboard/SalesByCategoryChart.tsx`
- [ ] Create `components/dashboard/RecentOrdersCard.tsx`
- [ ] Replace `app/dashboard/page.tsx` with the real dashboard

### Frontend — Search & Filters
- [ ] Create `components/layout/GlobalSearch.tsx`
- [ ] Update `components/layout/Topbar.tsx` to render `<GlobalSearch />`
- [ ] Create `components/products/ProductFilters.tsx`
- [ ] Update `app/dashboard/products/page.tsx` to render `<ProductFilters />` and pass the new filter object to `getProducts()`

### Verification
- [ ] `/dashboard` stat cards show correct totals for the current calendar month, with a plausible vs-last-month percentage (verify against Prisma Studio data)
- [ ] Revenue chart shows 6 months of data, including $0 months with no orders
- [ ] Sales-by-category chart reflects only the current month's order items, sorted highest revenue first
- [ ] "Recent orders" shows the 5 most recent orders, links to the correct detail pages, "View all" goes to `/dashboard/orders`
- [ ] Typing 2+ characters in the topbar search shows matching products and orders within ~300ms; fewer than 2 characters shows nothing
- [ ] Clicking a search result navigates correctly and closes the dropdown; clicking outside also closes it
- [ ] `/dashboard/products` search input filters by name; category and status dropdowns filter correctly; all three combine (e.g. search + category together)
- [ ] Dashboard on a phone-width viewport (< 1024px): stat cards are 2-across, charts stack to a single column
- [ ] `npx tsc --noEmit` — no type errors
- [ ] `npm run lint` — no warnings
