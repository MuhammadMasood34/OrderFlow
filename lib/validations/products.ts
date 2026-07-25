import { z } from "zod"

export const productImageSchema = z.object({
  url: z.string().url(),
  fileId: z.string().min(1),
})

export const productSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(120),
  description: z.string().min(10, "Description must be at least 10 characters"),
  price: z.coerce.number().positive("Price must be greater than 0"),
  stock: z.coerce.number().int().min(0, "Stock can't be negative"),
  categoryId: z.string().min(1, "Select a category"),
  images: z.array(productImageSchema).min(1, "Add at least one product image"),
  status: z.enum(["ACTIVE", "DRAFT", "ARCHIVED"]).default("ACTIVE"),
})

export type ProductInput = z.infer<typeof productSchema>

export const categorySchema = z.object({
  name: z.string().min(2, "Category name must be at least 2 characters").max(60),
})

export type CategoryInput = z.infer<typeof categorySchema>