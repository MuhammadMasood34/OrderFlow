import { getCategories } from "@/lib/actions/categories";
import { ProductForm } from "@/components/products/ProductForm";

export default async function NewProductPage() {
  const categories = await getCategories();

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900">Add product</h1>
      <p className="mt-1 text-sm text-slate-500">
        Fill in the details below to add a new product.
      </p>

      <div className="mt-6">
        <ProductForm categories={categories} />
      </div>
    </div>
  );
}
