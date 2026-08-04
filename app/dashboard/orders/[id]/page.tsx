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