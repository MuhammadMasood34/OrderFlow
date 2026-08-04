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