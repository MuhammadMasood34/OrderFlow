"use server"

import { prisma } from "@/lib/prisma"
import { getCurrentAdmin } from "@/lib/session"
import { getMonthRange, percentChange, MONTH_LABELS } from "@/lib/utils/dashboard"

export async function getDashboardStats() {
  const admin = await getCurrentAdmin()
  if (!admin || !admin.orderFlowId) {
    return {
      totalRevenue: 0,
      totalRevenueChange: 0,
      ordersCount: 0,
      ordersCountChange: 0,
      customers: 0,
      customersChange: 0,
      avgOrderValue: 0,
      avgOrderValueChange: 0,
    }
  }

  const { start: currentStart } = getMonthRange(0)
  const { start: lastStart, end: lastEnd } = getMonthRange(1)

  const [currentOrders, lastOrders] = await Promise.all([
    prisma.order.findMany({ 
      where: { 
        orderFlowId: admin.orderFlowId,
        createdAt: { gte: currentStart } 
      } 
    }),
    prisma.order.findMany({ 
      where: { 
        orderFlowId: admin.orderFlowId,
        createdAt: { gte: lastStart, lt: lastEnd } 
      } 
    }),
  ])

  const totalRevenue = currentOrders.reduce((sum, o) => sum + o.total, 0)
  const lastRevenue = lastOrders.reduce((sum, o) => sum + o.total, 0)

  const ordersCount = currentOrders.length
  const lastOrdersCount = lastOrders.length

  const customers = new Set(currentOrders.map((o) => o.customerEmail)).size
  const lastCustomers = new Set(lastOrders.map((o) => o.customerEmail)).size

  const avgOrderValue = ordersCount ? totalRevenue / ordersCount : 0
  const lastAvgOrderValue = lastOrdersCount ? lastRevenue / lastOrdersCount : 0

  return {
    totalRevenue,
    totalRevenueChange: percentChange(totalRevenue, lastRevenue),
    ordersCount,
    ordersCountChange: percentChange(ordersCount, lastOrdersCount),
    customers,
    customersChange: percentChange(customers, lastCustomers),
    avgOrderValue,
    avgOrderValueChange: percentChange(avgOrderValue, lastAvgOrderValue),
  }
}

export async function getRevenueOverview() {
  const admin = await getCurrentAdmin()
  if (!admin || !admin.orderFlowId) return []

  const { start } = getMonthRange(5)
  const orders = await prisma.order.findMany({
    where: { 
      orderFlowId: admin.orderFlowId,
      createdAt: { gte: start } 
    },
    select: { total: true, createdAt: true },
  })

  const buckets = new Map<string, number>()
  for (let i = 5; i >= 0; i--) {
    const { start: monthStart } = getMonthRange(i)
    buckets.set(`${monthStart.getFullYear()}-${monthStart.getMonth()}`, 0)
  }

  for (const order of orders) {
    const key = `${order.createdAt.getFullYear()}-${order.createdAt.getMonth()}`
    if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + order.total)
  }

  return Array.from(buckets.entries()).map(([key, revenue]) => {
    const [, month] = key.split("-").map(Number)
    return { month: MONTH_LABELS[month], revenue: Math.round(revenue) }
  })
}

export async function getSalesByCategory() {
  const admin = await getCurrentAdmin()
  if (!admin || !admin.orderFlowId) return []

  const { start } = getMonthRange(0)
  const orders = await prisma.order.findMany({
    where: { 
      orderFlowId: admin.orderFlowId,
      createdAt: { gte: start } 
    },
    select: { items: true },
  })

  const productIds = [
    ...new Set(orders.flatMap((o) => o.items.map((i) => i.productId).filter((id): id is string => !!id))),
  ]

  const products = await prisma.product.findMany({
    where: { id: { in: productIds }, orderFlowId: admin.orderFlowId },
    select: { id: true, categoryId: true },
  })
  const productToCategory = new Map(products.map((p) => [p.id, p.categoryId]))

  const revenueByCategory = new Map<string, number>()
  for (const order of orders) {
    for (const item of order.items) {
      const categoryId = item.productId ? productToCategory.get(item.productId) : null
      if (!categoryId) continue
      revenueByCategory.set(categoryId, (revenueByCategory.get(categoryId) ?? 0) + item.lineTotal)
    }
  }

  const categories = await prisma.category.findMany({
    where: { id: { in: [...revenueByCategory.keys()] }, orderFlowId: admin.orderFlowId },
    select: { id: true, name: true },
  })

  return categories
    .map((category) => ({ name: category.name, revenue: Math.round(revenueByCategory.get(category.id) ?? 0) }))
    .sort((a, b) => b.revenue - a.revenue)
}