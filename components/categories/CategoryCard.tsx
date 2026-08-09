"use client";

import { useState } from "react";
import { Tag, Pencil } from "lucide-react";
import { CategoryFormDialog } from "./CategoryFormDialog";
import { DeleteCategoryDialog } from "./DeleteCategoryDialog";

interface CategoryCardProps {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  productCount: number;
  onMutate?: () => void;
}

export function CategoryCard({
  id,
  name,
  slug,
  description,
  productCount,
  onMutate,
}: CategoryCardProps) {
  const [editing, setEditing] = useState(false);

  return (
    <div className="group relative rounded-2xl border border-slate-200 bg-white p-5">
      <div className="absolute right-4 top-4 flex gap-1 sm:hidden sm:group-hover:flex">
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          aria-label={`Edit ${name}`}
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <DeleteCategoryDialog
          categoryId={id}
          categoryName={name}
          productCount={productCount}
          onDeleted={onMutate}
        />
      </div>

      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
          <Tag className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="font-semibold text-slate-900">{name}</p>
          <p className="text-sm text-slate-400">/{slug}</p>
        </div>
      </div>

      {description && (
        <p className="mt-4 text-sm text-slate-500">{description}</p>
      )}

      <span className="mt-4 inline-block rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
        {productCount} {productCount === 1 ? "product" : "products"}
      </span>

      {editing && (
        <CategoryFormDialog
          mode="edit"
          categoryId={id}
          initialValues={{ name, slug, description: description ?? "" }}
          onClose={() => {
            setEditing(false);
            onMutate?.();
          }}
        />
      )}
    </div>
  );
}

