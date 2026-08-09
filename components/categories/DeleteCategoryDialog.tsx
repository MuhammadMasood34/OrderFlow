"use client";

import { useState, useTransition } from "react";
import { Trash2, X } from "lucide-react";
import { deleteCategory } from "@/lib/actions/categories";

interface DeleteCategoryDialogProps {
  categoryId: string;
  categoryName: string;
  productCount: number;
  onDeleted?: () => void;
}

export function DeleteCategoryDialog({
  categoryId,
  categoryName,
  productCount,
  onDeleted,
}: DeleteCategoryDialogProps) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleConfirm() {
    startTransition(async () => {
      const result = await deleteCategory(categoryId);
      setOpen(false);
      if (!result.error) {
        onDeleted?.();
      }
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
        aria-label={`Delete ${categoryName}`}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setOpen(false)}
          />
          <div className="relative w-full max-w-sm rounded-2xl bg-white p-6 shadow-lg">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>

            <h3 className="text-base font-semibold text-slate-900">
              Delete category
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              Delete{" "}
              <span className="font-medium text-slate-700">{categoryName}</span>
              ?
              {productCount > 0 &&
                ` ${productCount} ${productCount === 1 ? "product is" : "products are"} currently in this category — they won't be deleted, just unassigned.`}
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={pending}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {pending ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
