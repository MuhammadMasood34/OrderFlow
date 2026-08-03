"use client";

import { useState, useTransition } from "react";
import { X } from "lucide-react";
import {
  createCategory,
  updateCategory,
  type CategoryActionState,
} from "@/lib/actions/categories";
import { slugify } from "@/lib/validations/products";

interface CategoryFormDialogProps {
  mode: "create" | "edit";
  categoryId?: string;
  initialValues?: { name: string; slug: string; description: string };
  onClose: () => void;
  trigger?: React.ReactNode;
}

const emptyState: CategoryActionState = {};

export function CategoryFormDialog({
  mode,
  categoryId,
  initialValues,
  onClose,
}: CategoryFormDialogProps) {
  const [name, setName] = useState(initialValues?.name ?? "");
  const [slug, setSlug] = useState(initialValues?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(mode === "edit");
  const [description, setDescription] = useState(
    initialValues?.description ?? "",
  );
  const [state, setState] = useState<CategoryActionState>(emptyState);
  const [pending, startTransition] = useTransition();

  function handleNameChange(value: string) {
    setName(value);
    if (!slugTouched) setSlug(slugify(value));
  }

  function handleSubmit() {
    const input = { name, slug, description: description || undefined };

    startTransition(async () => {
      const result =
        mode === "edit" && categoryId
          ? await updateCategory(categoryId, emptyState, input as never)
          : await createCategory(emptyState, input);

      if (result.error || result.fieldErrors) {
        setState(result);
      } else {
        onClose();
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-sm rounded-2xl bg-white p-6 shadow-lg">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 text-slate-400 hover:text-slate-600"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        <h3 className="text-base font-semibold text-slate-900">
          {mode === "edit" ? "Edit category" : "New category"}
        </h3>

        <div className="mt-4 space-y-4">
          <div>
            <label className="text-sm font-medium text-slate-700">Name</label>
            <input
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            {state.fieldErrors?.name && (
              <p className="mt-1 text-xs text-red-600">
                {state.fieldErrors.name}
              </p>
            )}
          </div>

          <div>
            <label className="text-sm font-medium text-slate-700">Slug</label>
            <input
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            {state.fieldErrors?.slug && (
              <p className="mt-1 text-xs text-red-600">
                {state.fieldErrors.slug}
              </p>
            )}
          </div>

          <div>
            <label className="text-sm font-medium text-slate-700">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {state.error && <p className="text-sm text-red-600">{state.error}</p>}
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={pending}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {pending ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
