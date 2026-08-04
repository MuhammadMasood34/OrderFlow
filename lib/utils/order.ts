import { prisma } from "@/lib/prisma"

interface TotalsInput {
  items: { unitPrice: number; quantity: number }[]
  shippingCost: number
  taxRate: number
}

export function computeOrderTotals({ items, shippingCost, taxRate }: TotalsInput) {
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
  const taxAmount = Math.round(subtotal * taxRate * 100) / 100
  const total = Math.round((subtotal + shippingCost + taxAmount) * 100) / 100
  return { subtotal, taxAmount, total }
}

export async function generateOrderNumber() {
  const count = await prisma.order.count()
  return `ORD-${2041 + count}`
}