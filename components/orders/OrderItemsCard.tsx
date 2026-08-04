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