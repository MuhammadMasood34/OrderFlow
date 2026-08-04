"use server"

import { prisma } from "@/lib/prisma"
import { getPrimaryImage } from "@/lib/utils/product-image"

export interface GlobalSearchResult {
  products: { id: string; name: string; image?: string }[]
  orders: { id: string; orderNumber: string; customerName: string }[]
}

export async function globalSearch(query: string): Promise<GlobalSearchResult> {
  const q = query.trim()
  if (q.length < 2) return { products: [], orders: [] }

  const [products, orders] = await Promise.all([
    prisma.product.findMany({
      where: { name: { contains: q, mode: "insensitive" } },
      take: 5,
      select: { id: true, name: true, images: true },
    }),
    prisma.order.findMany({
      where: {
        OR: [
          { orderNumber: { contains: q, mode: "insensitive" } },
          { customerName: { contains: q, mode: "insensitive" } },
          { customerEmail: { contains: q, mode: "insensitive" } },
        ],
      },
      take: 5,
      select: { id: true, orderNumber: true, customerName: true },
    }),
  ])

  return {
    products: products.map((p) => ({ id: p.id, name: p.name, image: getPrimaryImage(p.images) })),
    orders: orders.map((o) => ({ id: o.id, orderNumber: o.orderNumber, customerName: o.customerName })),
  }
}