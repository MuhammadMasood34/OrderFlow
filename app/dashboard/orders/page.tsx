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