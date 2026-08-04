interface CategorySales {
  name: string
  revenue: number
}

export function SalesByCategoryChart({ data }: { data: CategorySales[] }) {
  const max = Math.max(...data.map((d) => d.revenue), 1)

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold text-slate-900">Sales by category</h2>
      <p className="text-sm text-slate-500">Revenue distribution this month</p>

      <div className="mt-6 space-y-4">
        {data.length === 0 && <p className="text-sm text-slate-400">No sales recorded this month yet.</p>}

        {data.map((category) => (
          <div key={category.name} className="flex items-center gap-3">
            <span className="w-20 shrink-0 truncate text-sm text-slate-600">{category.name}</span>
            <div className="h-2.5 flex-1 rounded-full bg-slate-100">
              <div
                className="h-2.5 rounded-full bg-blue-600"
                style={{ width: `${Math.max((category.revenue / max) * 100, 4)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}