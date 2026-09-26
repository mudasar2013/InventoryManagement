"use client";

import { Plus, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

const actionButtonClass =
  "flex w-full items-center justify-center rounded-xl bg-action px-3 py-3 text-sm font-semibold text-white hover:bg-action-hover";

export function QuickActionButton({
  raised,
  onAddViaScan,
  onAddCategory,
}: {
  raised: boolean;
  onAddViaScan: () => void;
  onAddCategory: (name: string) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setMenuOpen(true)}
        className={`no-print fixed right-4 z-30 flex size-14 items-center justify-center rounded-full bg-action text-white shadow-lg hover:bg-action-hover ${
          raised ? "bottom-36 md:bottom-24" : "bottom-24 md:bottom-8"
        }`}
        aria-label="Quick actions"
        aria-haspopup="dialog"
      >
        <Plus className="size-7" strokeWidth={2.4} />
      </button>

      {menuOpen ? (
        <div className="no-print fixed inset-0 z-40 flex items-end justify-center bg-stone-900/40 p-4 sm:items-center">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-actions-title"
            className="w-full max-w-sm rounded-2xl bg-[#DFF3F4] p-4 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="quick-actions-title" className="text-base font-semibold text-brand">
                Quick actions
              </h2>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="rounded-full p-1 text-stone-500 hover:bg-white"
                aria-label="Close quick actions"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="mt-4 space-y-2">
              <Link href="/parts/new" className={actionButtonClass}>
                Add Item
              </Link>
              <button
                type="button"
                className={actionButtonClass}
                onClick={() => {
                  setMenuOpen(false);
                  onAddViaScan();
                }}
              >
                Add Item Via Scan
              </button>
              <button
                type="button"
                className={actionButtonClass}
                onClick={() => {
                  setMenuOpen(false);
                  setCategoryOpen(true);
                }}
              >
                Add Category
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {categoryOpen ? (
        <AddCategoryDialog
          onClose={() => setCategoryOpen(false)}
          onAdd={(name) => {
            onAddCategory(name);
            setCategoryOpen(false);
          }}
        />
      ) : null}
    </>
  );
}

function AddCategoryDialog({
  onAdd,
  onClose,
}: {
  onAdd: (name: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");

  return (
    <div className="no-print fixed inset-0 z-40 flex items-end justify-center bg-stone-900/40 p-4 sm:items-center">
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-category-title"
        className="w-full max-w-sm rounded-2xl bg-[#DFF3F4] p-4 shadow-xl"
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = name.trim();
          if (!trimmed) return;
          onAdd(trimmed);
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="add-category-title" className="text-base font-semibold text-brand">
            Add Category
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-stone-500 hover:bg-white"
            aria-label="Close add category"
          >
            <X className="size-4" />
          </button>
        </div>
        <label className="mt-4 block">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-brand">
            Category name
          </span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoFocus
            className="h-11 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
        </label>
        <button type="submit" className={`${actionButtonClass} mt-4`}>
          Add Category
        </button>
      </form>
    </div>
  );
}
