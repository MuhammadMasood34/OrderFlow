"use client";

import { useState, useTransition } from "react";
import {
  createProduct,
  updateProduct,
  type ProductActionState,
} from "@/lib/actions/products";
import { ImageUploader, type UploadedImage } from "./ImageUploader";

interface CategoryOption {
  id: string;
  name: string;
}

interface ProductFormProps {
  productId?: string;
  categories: CategoryOption[];
  initialValues?: {
    name: string;
    description: string;
    price: number;
    stock: number;
    categoryId: string;
    images: UploadedImage[];
    status: "ACTIVE" | "DRAFT" | "ARCHIVED";
  };
}

const emptyState: ProductActionState = {};

export function ProductForm({
  productId,
  categories,
  initialValues,
}: ProductFormProps) {
  const [images, setImages] = useState<UploadedImage[]>(
    initialValues?.images ?? [],
  );
  const [state, setState] = useState<ProductActionState>(emptyState);
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    const input = {
      name: formData.get("name") as string,
      description: formData.get("description") as string,
      price: formData.get("price") as string,
      stock: formData.get("stock") as string,
      categoryId: formData.get("categoryId") as string,
      status: formData.get("status") as "ACTIVE" | "DRAFT" | "ARCHIVED",
      images,
    };

    startTransition(async () => {
      const result = productId
        ? await updateProduct(productId, emptyState, input as never)
        : await createProduct(emptyState, input as never);
      if (result) setState(result);
    });
  }

  return (
    <form action={handleSubmit} className="max-w-2xl space-y-6">
      <div>
        <label className="text-sm font-medium text-slate-700">
          Product images
        </label>
        <div className="mt-2">
          <ImageUploader images={images} onChange={setImages} />
        </div>
        {state.fieldErrors?.images && (
          <p className="mt-1 text-xs text-red-600">
            {state.fieldErrors.images}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="name" className="text-sm font-medium text-slate-700">
          Name
        </label>
        <input
          id="name"
          name="name"
          defaultValue={initialValues?.name}
          required
          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        {state.fieldErrors?.name && (
          <p className="mt-1 text-xs text-red-600">{state.fieldErrors.name}</p>
        )}
      </div>

      <div>
        <label
          htmlFor="description"
          className="text-sm font-medium text-slate-700"
        >
          Description
        </label>
        <textarea
          id="description"
          name="description"
          rows={4}
          defaultValue={initialValues?.description}
          required
          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        {state.fieldErrors?.description && (
          <p className="mt-1 text-xs text-red-600">
            {state.fieldErrors.description}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="price" className="text-sm font-medium text-slate-700">
            Price
          </label>
          <input
            id="price"
            name="price"
            type="number"
            step="0.01"
            min="0"
            defaultValue={initialValues?.price}
            required
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          {state.fieldErrors?.price && (
            <p className="mt-1 text-xs text-red-600">
              {state.fieldErrors.price}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="stock" className="text-sm font-medium text-slate-700">
            Stock
          </label>
          <input
            id="stock"
            name="stock"
            type="number"
            min="0"
            defaultValue={initialValues?.stock}
            required
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          {state.fieldErrors?.stock && (
            <p className="mt-1 text-xs text-red-600">
              {state.fieldErrors.stock}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="categoryId"
            className="text-sm font-medium text-slate-700"
          >
            Category
          </label>
          <select
            id="categoryId"
            name="categoryId"
            defaultValue={initialValues?.categoryId}
            required
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="">Select a category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          {state.fieldErrors?.categoryId && (
            <p className="mt-1 text-xs text-red-600">
              {state.fieldErrors.categoryId}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="status"
            className="text-sm font-medium text-slate-700"
          >
            Status
          </label>
          <select
            id="status"
            name="status"
            defaultValue={initialValues?.status ?? "ACTIVE"}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="ACTIVE">Active</option>
            <option value="DRAFT">Draft</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </div>
      </div>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Saving…" : productId ? "Save changes" : "Save product"}
      </button>
    </form>
  );
}
