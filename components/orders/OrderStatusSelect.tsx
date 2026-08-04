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