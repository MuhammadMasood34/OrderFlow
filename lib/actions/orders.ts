"use server"

import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { getCurrentAdmin } from "@/lib/session"
import { orderStatusSchema, createOrderSchema, type CreateOrderInput, type OrderStatusInput } from "@/lib/validations/orders"
import { computeOrderTotals, generateOrderNumber } from "@/lib/utils/order"

export interface OrderFilters {
  status?: string
  q?: string
}

export async function getOrders(filters: OrderFilters = {}) {
  const { status, q } = filters

  return prisma.order.findMany({
    where: {
      ...(status && status !== "all" ? { status: status.toUpperCase() as never } : {}),
      ...(q
        ? {
            OR: [
              { orderNumber: { contains: q, mode: "insensitive" } },
              { customerName: { contains: q, mode: "insensitive" } },
              { customerEmail: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
  })
}

export async function getOrderById(id: string) {
  return prisma.order.findUnique({ where: { id } })
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatusInput,
): Promise<{ error?: string }> {
  const admin = await getCurrentAdmin()
  if (!admin) return { error: "Unauthorized" }

  const parsed = orderStatusSchema.safeParse(status)
  if (!parsed.success) return { error: "Invalid status" }

  await prisma.order.update({ where: { id: orderId }, data: { status: parsed.data } })

  revalidatePath(`/dashboard/orders/${orderId}`)
  revalidatePath("/dashboard/orders")
  return {}
}

/**
 * Not wired to any UI in this RFC — no storefront exists yet to call it.
 * Included so orders can be seeded for development, and so a future
 * storefront checkout has a ready-made entry point.
 */
export async function createOrder(input: CreateOrderInput) {
  const parsed = createOrderSchema.parse(input)

  const items = parsed.items.map((item) => ({
    ...item,
    lineTotal: Math.round(item.unitPrice * item.quantity * 100) / 100,
  }))

  const { subtotal, taxAmount, total } = computeOrderTotals({
    items: parsed.items,
    shippingCost: parsed.shippingCost,
    taxRate: parsed.taxRate,
  })

  const orderNumber = await generateOrderNumber()

  return prisma.order.create({
    data: {
      orderNumber,
      customerName: parsed.customerName,
      customerEmail: parsed.customerEmail,
      shippingAddress: parsed.shippingAddress,
      items,
      subtotal,
      shippingCost: parsed.shippingCost,
      taxRate: parsed.taxRate,
      taxAmount,
      total,
      status: "PENDING",
      paymentStatus: "UNPAID",
    },
  })
}