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