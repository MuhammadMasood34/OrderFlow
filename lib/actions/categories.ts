"use server"

import { prisma } from "@/lib/prisma"
import { categorySchema } from "@/lib/validations/products"
import { getCurrentAdmin } from "@/lib/session"

export async function getCategories() {
  return prisma.category.findMany({ orderBy: { name: "asc" } })
}

export async function createCategory(name: string) {
  const admin = await getCurrentAdmin()
  if (!admin) throw new Error("Unauthorized")

  const parsed = categorySchema.safeParse({ name })
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid category name" }
  }

  const category = await prisma.category.create({ data: { name: parsed.data.name } })
  return { category }
}