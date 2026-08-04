import { ORDER_STATUS_STYLES, ORDER_STATUS_LABELS, type OrderStatusValue } from "@/lib/constants/order-status"

export function OrderStatusBadge({ status }: { status: OrderStatusValue }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${ORDER_STATUS_STYLES[status]}`}>
      {ORDER_STATUS_LABELS[status]}
    </span>
  )
}