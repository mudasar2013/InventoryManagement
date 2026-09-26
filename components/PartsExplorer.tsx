"use client";

import { CheckSquare, LayoutGrid, PackagePlus, PackageSearch, ScanBarcode, Search, Square, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { BulkEditPanel } from "@/components/BulkEditPanel";
import { CodeScanner } from "@/components/CodeScanner";
import { LinkBanner } from "@/components/LinkBanner";
import { PartCard } from "@/components/PartCard";
import { QuickActionButton } from "@/components/QuickActions";
import { SCAN_PART_PREFILL_KEY } from "@/components/scan-prefill";
import { countByStatus, distinctValues, searchParts } from "@/lib/inventory";
import type { ExtraField, Part, PartStatus } from "@/lib/types";
import { useInventory } from "./InventoryProvider";

const CODE_FIELD = /barcode|qr(?:\s*code)?|\bupc\b|\bean\b|\bsku\b|part\s*(?:number|#)/i;

function extraFieldText(value: ExtraField["value"]): string {
  return typeof value === "boolean" ? (value ? "yes" : "no") : value.trim();
}

/** Client-side lookup used by Find and by a camera scan. Matches the
 *  existing part number / description / bin search, plus barcode, QR,
 *  UPC, and any extra column whose value is the scanned text. */
function matchesPartQuery(part: Part, normalized: string): boolean {
  if (!normalized) return true;
  if (
    part.part_number.toLowerCase().includes(normalized) ||
    part.description.toLowerCase().includes(normalized) ||
    part.bin_location.toLowerCase().includes(normalized)
  ) {
    return true;
  }
  for (const [header, field] of Object.entries(part.extraFields ?? {})) {
    const value = extraFieldText(field.value).toLowerCase();
    if (!value) continue;
    if (value === normalized) return true;
    if (CODE_FIELD.test(header) && value.includes(normalized)) return true;
  }
  return false;
}

type Filter = "All" | PartStatus;

const filters: Filter[] = ["All", "In Stock", "Low Stock", "Out of Stock"];
const ALL = "All";

export function PartsExplorer() {
  const router = useRouter();
  const { parts, writableSources } = useInventory();
  const [query, setQuery] = useState("");
  /** What the list is actually filtered by — only updated when the
   *  technician presses "Find" (or Enter), not on every keystroke. A
   *  part number can be a substring of another part's description or
   *  bin location (see searchParts), so live-filtering on a query the
   *  technician hasn't finished typing yet was throwing up unrelated
   *  matches for a fraction of a second on every keystroke; a forced
   *  search only ever runs once the full number has been typed. */
  const [appliedQuery, setAppliedQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  const [categoryFilter, setCategoryFilter] = useState(ALL);
  const [locationFilter, setLocationFilter] = useState(ALL);
  const [tagFilter, setTagFilter] = useState(ALL);
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkEditOpen, setBulkEditOpen] = useState(false);
  const [categoryBrowserOpen, setCategoryBrowserOpen] = useState(false);
  const [localCategories, setLocalCategories] = useState<string[]>([]);
  const [scanPurpose, setScanPurpose] = useState<"search" | "add" | null>(null);

  const counts = countByStatus(parts);
  const categories = useMemo(
    () => distinctValues([...parts.map((part) => part.category), ...localCategories]),
    [parts, localCategories],
  );
  const locations = useMemo(() => distinctValues(parts.map((part) => part.bin_location)), [parts]);
  const tagValues = useMemo(() => distinctValues(parts.flatMap((part) => part.tags ?? [])), [parts]);

  /** Every category currently in use, with how many parts carry it —
   *  sorted alphabetically for a predictable list. Derived live from
   *  `parts` (never stored on its own), so a category with no parts
   *  left simply isn't in this list — nothing to prune. */
  const categoryCounts = useMemo(() => {
    const byCategory = new Map<string, number>();
    for (const part of parts) {
      const category = (part.category ?? "").trim();
      if (!category) continue;
      byCategory.set(category, (byCategory.get(category) ?? 0) + 1);
    }
    return Array.from(byCategory.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [parts]);

  /** Jumping into a category from the browser drawer: filter the list
   *  down to it and drop straight into bulk-select mode with every
   *  matching part already checked, ready for "Bulk edit". */
  function browseCategory(category: string) {
    setCategoryFilter(category);
    setCategoryBrowserOpen(false);
    setSelecting(true);
    setSelectedIds(
      new Set(parts.filter((part) => (part.category ?? "").trim() === category).map((p) => p.id)),
    );
  }

  /** Applies the typed query — from the Find button or Enter — to what
   *  the list actually filters by. Pulled out to its own function (rather
   *  than inlined on the button's onClick) so both trigger the exact same
   *  update through the exact same code path. */
  function handleFind() {
    setAppliedQuery(query.trim());
  }

  function handleScan(value: string) {
    const trimmed = value.trim();
    if (!trimmed) return;
    if (scanPurpose === "add") {
      try {
        sessionStorage.setItem(SCAN_PART_PREFILL_KEY, trimmed);
      } catch {
        // Private mode can block storage; the add form simply opens blank.
      }
      setScanPurpose(null);
      router.push("/parts/new");
      return;
    }
    setQuery(trimmed);
    setAppliedQuery(trimmed);
    setScanPurpose(null);
  }

  const searched = searchParts(parts, "", filter).filter((part) =>
    matchesPartQuery(part, appliedQuery.trim().toLowerCase()),
  );
  const visible = searched.filter((part) => {
    if (categoryFilter !== ALL && (part.category ?? "").trim() !== categoryFilter) return false;
    if (locationFilter !== ALL && part.bin_location.trim() !== locationFilter) return false;
    if (tagFilter !== ALL && !(part.tags ?? []).includes(tagFilter)) return false;
    return true;
  });

  const filterCount = (value: Filter) => {
    if (value === "All") return counts.all;
    if (value === "In Stock") return counts.inStock;
    if (value === "Low Stock") return counts.lowStock;
    return counts.outOfStock;
  };

  function toggleSelecting() {
    setSelecting((current) => !current);
    setSelectedIds(new Set());
  }

  function toggleSelected(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const selectedParts = parts.filter((part) => selectedIds.has(part.id));

  return (
    <div className="space-y-4 pb-16">
      <LinkBanner />

      <div className="flex items-center justify-between gap-2">
        {writableSources.length > 0 ? (
          <Link
            href="/parts/new"
            className="inline-flex items-center gap-1.5 rounded-full bg-action px-3 py-1.5 text-xs font-semibold text-white hover:bg-action-hover"
          >
            <PackagePlus className="size-4" />
            Add a part
          </Link>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-2">
          {categoryCounts.length > 0 ? (
            <button
              type="button"
              onClick={() => setCategoryBrowserOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-stone-600 ring-1 ring-stone-200"
            >
              <LayoutGrid className="size-3.5" />
              Categories
            </button>
          ) : null}
          <button
            type="button"
            onClick={toggleSelecting}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${
              selecting
                ? "bg-brand text-white ring-brand"
                : "bg-white text-stone-600 ring-stone-200"
            }`}
          >
            {selecting ? <X className="size-3.5" /> : <CheckSquare className="size-3.5" />}
            {selecting ? "Cancel" : "Select"}
          </button>
        </div>
      </div>

      {/* A plain <div>, deliberately not a <form> — a submit button inside
          a <form> falls back to a native browser form submission (a full
          navigation, wiping every bit of client state including the text
          just typed) if anything ever stops the onSubmit handler's
          preventDefault from running first. Enter-to-search below reaches
          the same handleFind through a keydown check instead of relying on
          form-submit semantics at all, so there's no native fallback path
          to race against. */}
      <div className="flex gap-2">
        <label className="relative block flex-1">
          <span className="sr-only">Search by part number</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                handleFind();
              }
            }}
            placeholder="Search by part number"
            inputMode="search"
            autoComplete="off"
            autoCapitalize="characters"
            className="h-12 w-full rounded-2xl border border-stone-200 bg-white pl-10 pr-11 text-sm text-stone-900 shadow-sm outline-none placeholder:text-stone-400 focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setAppliedQuery("");
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-600"
              aria-label="Clear search"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </label>
        <button
          type="button"
          onClick={() => setScanPurpose("search")}
          className="inline-flex h-12 shrink-0 items-center gap-1.5 rounded-2xl bg-action px-4 text-sm font-semibold text-white hover:bg-action-hover"
        >
          <ScanBarcode className="size-4" />
          Scan
        </button>
        <button
          type="button"
          onClick={handleFind}
          className="inline-flex h-12 shrink-0 items-center gap-1.5 rounded-2xl bg-action px-4 text-sm font-semibold text-white hover:bg-action-hover"
        >
          <Search className="size-4" />
          Find
        </button>
      </div>
      <p className="text-xs text-stone-500">
        Look up stock from the shelf — no job required. Type a part number and press Find (or
        Enter), or scan a barcode or QR code. Description, bin, and code fields also match.
      </p>

      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {filters.map((value) => {
          const selected = filter === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold ring-1 ${
                selected
                  ? "bg-brand text-white ring-brand"
                  : "bg-white text-stone-600 ring-stone-200"
              }`}
            >
              {value} ({filterCount(value)})
            </button>
          );
        })}
      </div>

      {categories.length > 0 || locations.length > 0 || tagValues.length > 0 ? (
        <div className="grid grid-cols-3 gap-2">
          {categories.length > 0 ? (
            <FilterSelect label="Category" value={categoryFilter} options={categories} onChange={setCategoryFilter} />
          ) : null}
          {locations.length > 0 ? (
            <FilterSelect label="Location" value={locationFilter} options={locations} onChange={setLocationFilter} />
          ) : null}
          {tagValues.length > 0 ? (
            <FilterSelect label="Tag" value={tagFilter} options={tagValues} onChange={setTagFilter} />
          ) : null}
        </div>
      ) : null}

      {visible.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-stone-300 bg-white shadow-sm px-6 py-12 text-center">
          <PackageSearch className="size-8 text-stone-400" />
          <h2 className="mt-3 text-base font-semibold text-brand">No parts match</h2>
          <p className="mt-1 text-sm text-stone-500">
            Try a different part number, or clear a filter.
          </p>
        </div>
      ) : (
        // Keyed by the search/filter combo that produced `visible`, so a
        // new search always mounts a fresh list instead of patching the
        // previous one in place — a defensive measure against this page
        // occasionally leaving stale cards on screen after a search
        // (see handleFind) rather than swapping in the new results.
        <ul
          key={`${appliedQuery}|${filter}|${categoryFilter}|${locationFilter}|${tagFilter}`}
          className="space-y-3"
        >
          {visible.map((part) => (
            <li key={part.id} className="flex items-center gap-2">
              {selecting ? (
                <button
                  type="button"
                  onClick={() => toggleSelected(part.id)}
                  aria-label={selectedIds.has(part.id) ? "Deselect part" : "Select part"}
                  className="shrink-0 text-stone-400"
                >
                  {selectedIds.has(part.id) ? (
                    <CheckSquare className="size-5 text-brand" />
                  ) : (
                    <Square className="size-5" />
                  )}
                </button>
              ) : null}
              <div className="min-w-0 flex-1">
                <PartCard part={part} disableLink={selecting} onClick={selecting ? () => toggleSelected(part.id) : undefined} />
              </div>
            </li>
          ))}
        </ul>
      )}

      {selecting && selectedIds.size > 0 ? (
        <div className="fixed inset-x-0 bottom-16 z-10 flex items-center justify-between gap-3 border-t border-stone-200 bg-white px-5 py-3 shadow-md md:bottom-0 md:left-64 md:px-8">
          <span className="text-sm font-semibold text-stone-900">
            {selectedIds.size} selected
          </span>
          <button
            type="button"
            onClick={() => setBulkEditOpen(true)}
            className="rounded-xl bg-action hover:bg-action-hover px-4 py-2 text-sm font-semibold text-white"
          >
            Bulk edit
          </button>
        </div>
      ) : null}

      {bulkEditOpen ? (
        <BulkEditPanel
          parts={selectedParts}
          onClose={() => setBulkEditOpen(false)}
          onDone={() => {
            setBulkEditOpen(false);
            setSelecting(false);
            setSelectedIds(new Set());
          }}
        />
      ) : null}

      {categoryBrowserOpen ? (
        <CategoryBrowserPanel
          categories={categoryCounts}
          onSelect={browseCategory}
          onClose={() => setCategoryBrowserOpen(false)}
        />
      ) : null}

      <QuickActionButton
        raised={selecting && selectedIds.size > 0}
        onAddViaScan={() => setScanPurpose("add")}
        onAddCategory={(name) => {
          setLocalCategories((current) => (current.includes(name) ? current : [...current, name]));
          setCategoryFilter(name);
        }}
      />

      {scanPurpose ? (
        <CodeScanner
          title={scanPurpose === "add" ? "Scan item code" : "Scan to search"}
          onResult={handleScan}
          onClose={() => setScanPurpose(null)}
        />
      ) : null}
    </div>
  );
}

/** A right-side drawer listing every category in use with how many
 *  parts carry it — tapping one filters the Parts list down to it and
 *  selects every matching part, ready for "Bulk edit" (see
 *  browseCategory above). A category disappears from this list the
 *  moment no part carries it anymore, since it's derived live from
 *  `parts` rather than kept as a separate stored list. */
function CategoryBrowserPanel({
  categories,
  onSelect,
  onClose,
}: {
  categories: [string, number][];
  onSelect: (category: string) => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-30 flex justify-end bg-stone-900/40">
      <div className="h-full w-full max-w-xs overflow-y-auto bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-brand">Categories</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-stone-400"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>
        <p className="mt-1 text-xs text-stone-500">
          Tap a category to filter the list and select all its parts for bulk edit.
        </p>
        <ul className="mt-4 space-y-1">
          {categories.map(([name, count]) => (
            <li key={name}>
              <button
                type="button"
                onClick={() => onSelect(name)}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium text-stone-800 hover:bg-brand/10"
              >
                <span className="truncate">{name}</span>
                <span className="ml-2 shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-xs font-semibold text-stone-600">
                  {count}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-stone-500">
        {label}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 w-full rounded-lg border border-stone-200 bg-white px-2 text-xs outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
      >
        <option value={ALL}>All</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}
