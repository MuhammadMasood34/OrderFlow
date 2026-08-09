"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/session";
import { categorySchema, type CategoryInput } from "@/lib/validations/products";

export interface CategoryActionState {
  error?: string;
  fieldErrors?: Record<string, string>;
}

export async function getCategories() {
  const admin = await getCurrentAdmin();
  if (!admin || !admin.orderFlowId) return [];

  const categories = await prisma.category.findMany({
    where: { orderFlowId: admin.orderFlowId },
    orderBy: { name: "asc" },
    include: { _count: { select: { products: true } } },
  });

  return categories.map((category) => ({
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description,
    productCount: category._count.products,
  }));
}

export async function createCategory(
  _prevState: CategoryActionState,
  input: { name: string; slug: string; description?: string },
): Promise<CategoryActionState> {
  const admin = await getCurrentAdmin();
  if (!admin || !admin.orderFlowId) return { error: "Unauthorized" };

  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[issue.path[0] as string] = issue.message;
    return { fieldErrors };
  }

  const conflict = await prisma.category.findFirst({
    where: { 
      orderFlowId: admin.orderFlowId,
      OR: [{ name: parsed.data.name }, { slug: parsed.data.slug }] 
    },
  });
  if (conflict)
    return { error: "A category with this name or slug already exists." };

  await prisma.category.create({ data: { ...parsed.data, orderFlowId: admin.orderFlowId } });
  revalidatePath("/dashboard/categories");
  return {};
}

export async function updateCategory(
  categoryId: string,
  _prevState: CategoryActionState,
  input: CategoryInput,
): Promise<CategoryActionState> {
  const admin = await getCurrentAdmin();
  if (!admin || !admin.orderFlowId) return { error: "Unauthorized" };

  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[issue.path[0] as string] = issue.message;
    return { fieldErrors };
  }

  // Verify category exists and belongs to this OrderFlow
  const existing = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!existing || existing.orderFlowId !== admin.orderFlowId) {
    return { error: "Category not found." };
  }

  const conflict = await prisma.category.findFirst({
    where: {
      id: { not: categoryId },
      orderFlowId: admin.orderFlowId,
      OR: [{ name: parsed.data.name }, { slug: parsed.data.slug }],
    },
  });
  if (conflict)
    return { error: "A category with this name or slug already exists." };

  try {
    await prisma.category.update({
      where: { id: categoryId },
      data: parsed.data,
    });
  } catch (error) {
    console.error("Failed to update category:", error);
    return { error: "Failed to update category. Please try again." };
  }
  revalidatePath("/dashboard/categories");
  revalidatePath("/dashboard/products");
  return {};
}

export async function deleteCategory(
  categoryId: string,
): Promise<{ error?: string }> {
  const admin = await getCurrentAdmin();
  if (!admin || !admin.orderFlowId) return { error: "Unauthorized" };

  // Verify category belongs to this OrderFlow
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category || category.orderFlowId !== admin.orderFlowId) {
    return { error: "Category not found" };
  }

  try {
    await prisma.product.updateMany({
      where: { categoryId },
      data: { categoryId: null },
    });

    await prisma.category.delete({ where: { id: categoryId } });
  } catch (error) {
    console.error("Failed to delete category:", error);
    return { error: "Failed to delete category. Please try again." };
  }

  revalidatePath("/dashboard/categories");
  revalidatePath("/dashboard/products");
  return {};
}
