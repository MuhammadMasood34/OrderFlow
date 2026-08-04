import { z } from "zod"

export const orderStatusSchema = z.enum(["PENDING", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"])
export type OrderStatusInput = z.infer<typeof orderStatusSchema>

const orderItemInputSchema = z.object({
  productId: z.string().optional(),
  productName: z.string().min(1),
  productImage: z.string().url().optional(),
  unitPrice: z.number().positive(),
  quantity: z.number().int().positive(),
})

export const createOrderSchema = z.object({
  customerName: z.string().min(2),
  customerEmail: z.string().email(),
  shippingAddress: z.object({
    line1: z.string().min(3),
    city: z.string().min(1),
    state: z.string().min(1),
    zip: z.string().min(3),
    country: z.string().default("US"),
  }),
  items: z.array(orderItemInputSchema).min(1),
  shippingCost: z.number().min(0).default(0),
  taxRate: z.number().min(0).max(1).default(0.08),
})

export type CreateOrderInput = z.infer<typeof createOrderSchema>