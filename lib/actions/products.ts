"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { imagekit } from "@/lib/imagekit";
import { getCurrentAdmin } from "@/lib/session";
import { productSchema, type ProductInput } from "@/lib/validations/products";

function slugify(name: string) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export interface ProductActionState {
  error?: string;
  fieldErrors?: Record<string, string>;
}

export interface ProductFilters {
  q?: string
  categoryId?: string
  status?: string
}

export async function getProducts(filters: ProductFilters = {}) {
  const { q, categoryId, status } = filters

  return prisma.product.findMany({
    where: {
      ...(q ? { name: { contains: q, mode: "insensitive" } } : {}),
      ...(categoryId && categoryId !== "all" ? { categoryId } : {}),
      ...(status && status !== "all" ? { status: status.toUpperCase() as never } : {}),
    },
    include: { category: true },
    orderBy: { createdAt: "desc" },
  });
}

export async function getProductById(id: string) {
  return prisma.product.findUnique({
    where: { id },
    include: { category: true },
  });
}

export async function createProduct(
  _prevState: ProductActionState,
  input: ProductInput,
): Promise<ProductActionState> {
  const admin = await getCurrentAdmin();
  if (!admin) return { error: "Unauthorized" };

  const parsed = productSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[issue.path[0] as string] = issue.message;
    return { fieldErrors };
  }

  const baseSlug = slugify(parsed.data.name);
  const existing = await prisma.product.findFirst({
    where: { slug: baseSlug },
  });
  const slug = existing ? `${baseSlug}-${Date.now()}` : baseSlug;

  await prisma.product.create({
    data: { ...parsed.data, slug },
  });

  revalidatePath("/dashboard/products");
  redirect("/dashboard/products");
}

export async function updateProduct(
  productId: string,
  _prevState: ProductActionState,
  input: ProductInput,
): Promise<ProductActionState> {
  const admin = await getCurrentAdmin();
  if (!admin) return { error: "Unauthorized" };

  const parsed = productSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[issue.path[0] as string] = issue.message;
    return { fieldErrors };
  }

  await prisma.product.update({
    where: { id: productId },
    data: parsed.data,
  });

  revalidatePath("/dashboard/products");
  redirect("/dashboard/products");
}

export async function deleteProduct(
  productId: string,
): Promise<{ error?: string }> {
  const admin = await getCurrentAdmin();
  if (!admin) return { error: "Unauthorized" };

  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) return { error: "Product not found" };

  await Promise.allSettled(
    product.images.map((image) => imagekit.deleteFile(image.fileId)),
  );

  await prisma.product.delete({ where: { id: productId } });

  revalidatePath("/dashboard/products");
  return {};
}

/**
 * 
 const obj = {
  id: id
};

const obj = {
  id
}; both are same incase the key name and variable name are same we can do that
 */
