import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { getOrders } from "@/lib/actions/orders"

function toCsvValue(value: string | number) {
  const str = String(value)
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str
}

export async function GET(request: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const orders = await getOrders({
    status: searchParams.get("status") ?? undefined,
    q: searchParams.get("q") ?? undefined,
  })

  const header = ["Order", "Customer", "Email", "Date", "Items", "Status", "Total"]
  const rows = orders.map((order) => [
    order.orderNumber,
    order.customerName,
    order.customerEmail,
    order.createdAt.toISOString().slice(0, 10),
    order.items.reduce((sum, item) => sum + item.quantity, 0),
    order.status,
    order.total.toFixed(2),
  ])

  const csv = [header, ...rows].map((row) => row.map(toCsvValue).join(",")).join("\n")

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": 'attachment; filename="orders.csv"',
    },
  })
}