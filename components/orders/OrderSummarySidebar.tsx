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