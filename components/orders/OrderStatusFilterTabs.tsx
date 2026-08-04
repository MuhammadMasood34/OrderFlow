import Link from "next/link"
import { ORDER_STATUSES, ORDER_STATUS_LABELS } from "@/lib/constants/order-status"

export function OrderStatusFilterTabs({ active, q }: { active: string; q?: string }) {
  const tabs = [{ value: "all", label: "All" }, ...ORDER_STATUSES.map((s) => ({ value: s.toLowerCase(), label: ORDER_STATUS_LABELS[s] }))]

  return (
    <div className="flex gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1">
      {tabs.map((tab) => {
        const isActive = active === tab.value
        const href = `?status=${tab.value}${q ? `&q=${encodeURIComponent(q)}` : ""}`

        return (
          <Link
            key={tab.value}
            href={href}
            className={`shrink-0 rounded-md px-4 py-1.5 text-sm font-medium transition ${
              isActive ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
            }`}
          >
            {tab.label}
          </Link>
        )
      })}
    </div>
  )
}