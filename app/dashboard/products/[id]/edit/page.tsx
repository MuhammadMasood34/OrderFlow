import { notFound } from "next/navigation";
import { getProductById } from "@/lib/actions/products";
import { getCategories } from "@/lib/actions/categories";
import { ProductForm } from "@/components/products/ProductForm";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [product, categories] = await Promise.all([
    getProductById(id),
    getCategories(),
  ]);

  if (!product) notFound();

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900">Edit product</h1>
      <p className="mt-1 text-sm text-slate-500">
        Update the details for {product.name}.
      </p>
      <div className="mt-6">
        <ProductForm
          productId={product.id}
          categories={categories}
          initialValues={{
            name: product.name,
            description: product.description,
            price: product.price,
            stock: product.stock,
            categoryId: product.categoryId ?? "",
            images: product.images,
            status: product.status,
          }}
        />
      </div>
    </div>
  );
}
