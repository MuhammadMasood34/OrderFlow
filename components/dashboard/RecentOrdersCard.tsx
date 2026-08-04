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