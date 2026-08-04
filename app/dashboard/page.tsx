import Link from "next/link"
import { Plus, DollarSign, ShoppingCart, Users, TrendingUp } from "lucide-react"
import { getDashboardStats, getRevenueOverview, getSalesByCategory } from "@/lib/actions/dashboard"
import { getOrders } from "@/lib/actions/orders"
import { getCurrentAdmin } from "@/lib/session"
import { formatCurrency } from "@/lib/utils/dashboard"
import { StatCard } from "@/components/dashboard/StatCard"
import { RevenueChart } from "@/components/dashboard/RevenueChart"
import { SalesByCategoryChart } from "@/components/dashboard/SalesByCategoryChart"
import { RecentOrdersCard } from "@/components/dashboard/RecentOrdersCard"

export default async function DashboardPage() {
  const [admin, stats, revenue, categorySales, recentOrders] = await Promise.all([
    getCurrentAdmin(),
    getDashboardStats(),
    getRevenueOverview(),
    getSalesByCategory(),
    getOrders().then((orders) => orders.slice(0, 5)),
  ])

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">
            Welcome back, {admin?.name.split(" ")[0]}. Here&apos;s what&apos;s happening today.
          </p>
        </div>
        <Link
          href="/dashboard/products/new"
          className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Add product
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total Revenue" value={formatCurrency(stats.totalRevenue)} change={stats.totalRevenueChange} icon={DollarSign} />
        <StatCard label="Orders" value={stats.ordersCount.toLocaleString()} change={stats.ordersCountChange} icon={ShoppingCart} />
        <StatCard label="Customers" value={stats.customers.toLocaleString()} change={stats.customersChange} icon={Users} />
        <StatCard label="Avg. Order Value" value={formatCurrency(stats.avgOrderValue)} change={stats.avgOrderValueChange} icon={TrendingUp} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <RevenueChart data={revenue} />
        </div>
        <SalesByCategoryChart data={categorySales} />
      </div>

      <div className="mt-6">
        <RecentOrdersCard orders={recentOrders} />
      </div>
    </div>
  )
}