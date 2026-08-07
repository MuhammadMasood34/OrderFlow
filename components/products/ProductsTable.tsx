import Link from "next/link";
import { Pencil } from "lucide-react";
import { ProductStatusBadge } from "./ProductStatusBadge";
import { DeleteProductDialog } from "./DeleteProductDialog";
import { getPrimaryImage } from "@/lib/utils/product-image";

interface ProductRow {
  id: string;
  name: string;
  images: { url: string; isPrimary?: boolean }[];
  category: { name: string; id: string; slug: string; description: string | null; orderFlowId: string; createdAt: Date; updatedAt: Date } | null;
  price: number;
  stock: number;
  status: string;
}

export function ProductsTable({ products }: { products: ProductRow[] }) {
  if (products.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        No products yet. Click &ldquo;Add product&rdquo; to create your first
        one.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {/* Desktop table */}
      <table className="hidden w-full text-left text-sm md:table">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3 font-medium">Product</th>
            <th className="px-4 py-3 font-medium">Category</th>
            <th className="px-4 py-3 font-medium">Price</th>
            <th className="px-4 py-3 font-medium">Stock</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 font-medium text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {products.map((product) => (
            <tr key={product.id}>
              <td className="flex items-center gap-3 px-4 py-3">
                <img
                  src={getPrimaryImage(product.images)}
                  alt=""
                  className="h-10 w-10 rounded-lg border border-slate-200 object-cover"
                />
                <span className="font-medium text-slate-800">
                  {product.name}
                </span>
              </td>
              <td className="px-4 py-3 text-slate-600">
                {product.category?.name ?? "—"}
              </td>
              <td className="px-4 py-3 text-slate-600">
                ${product.price.toFixed(2)}
              </td>
              <td className="px-4 py-3 text-slate-600">{product.stock}</td>
              <td className="px-4 py-3">
                <ProductStatusBadge status={product.status} />
              </td>
              <td className="px-4 py-3">
                <div className="flex justify-end gap-1">
                  <Link
                    href={`/dashboard/products/${product.id}/edit`}
                    className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    aria-label={`Edit ${product.name}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </Link>
                  <DeleteProductDialog
                    productId={product.id}
                    productName={product.name}
                  />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Mobile card list */}
      <div className="divide-y divide-slate-100 md:hidden">
        {products.map((product) => (
          <div key={product.id} className="flex items-center gap-3 p-4">
            <img
              src={getPrimaryImage(product.images)}
              alt=""
              className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-slate-800">
                {product.name}
              </p>
              <p className="text-xs text-slate-500">
                {product.category?.name ?? "—"} · ${product.price.toFixed(2)} ·{" "}
                {product.stock} in stock
              </p>
              <div className="mt-1">
                <ProductStatusBadge status={product.status} />
              </div>
            </div>
            <div className="flex shrink-0 gap-1">
              <Link
                href={`/dashboard/products/${product.id}/edit`}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label={`Edit ${product.name}`}
              >
                <Pencil className="h-4 w-4" />
              </Link>
              <DeleteProductDialog
                productId={product.id}
                productName={product.name}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
