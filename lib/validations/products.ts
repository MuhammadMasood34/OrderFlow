import { z } from "zod";

export const productImageSchema = z.object({
  url: z.string().url(),
  fileId: z.string().min(1),
  isPrimary: z.boolean().default(false),
});

export const productSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(120),
  description: z.string().min(10, "Description must be at least 10 characters"),
  price: z.coerce.number().positive("Price must be greater than 0"),
  stock: z.coerce.number().int().min(0, "Stock can't be negative"),
  categoryId: z.string().transform((val) => val || undefined).optional(),
  images: z
    .array(productImageSchema)
    .min(1, "Add at least one product image")
    .refine((images) => images.filter((img) => img.isPrimary).length <= 1, {
      message: "Only one image can be marked as primary",
    }),
  status: z.enum(["ACTIVE", "DRAFT", "ARCHIVED"]).default("ACTIVE"),
});

export type ProductInput = z.infer<typeof productSchema>;

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export const categorySchema = z.object({
  name: z
    .string()
    .min(2, "Category name must be at least 2 characters")
    .max(60),
  slug: z
    .string()
    .min(2, "Slug must be at least 2 characters")
    .max(60)
    .transform(slugify),
  description: z
    .string()
    .max(200, "Keep the description under 200 characters")
    .optional(),
});

export type CategoryInput = z.infer<typeof categorySchema>;

export { slugify };
