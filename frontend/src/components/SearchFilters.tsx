import { RotateCcw, Search } from "lucide-react";
import type { EventSearchParams } from "../types";

interface SearchFiltersProps {
  filters: EventSearchParams;
  onChange: (next: EventSearchParams) => void;
  onReset: () => void;
}

const CATEGORIES = ["concert", "conference", "sports", "theatre"];

export function SearchFilters({ filters, onChange, onReset }: SearchFiltersProps) {
  const hasActiveFilters = Boolean(
    filters.name ||
      filters.venue ||
      filters.category ||
      filters.date_from ||
      filters.date_to ||
      filters.min_price ||
      filters.max_price
  );

  function updateField<K extends keyof EventSearchParams>(key: K, value: EventSearchParams[K]) {
    onChange({ ...filters, [key]: value });
  }

  return (
    <section
      aria-label="Search and filter events"
      className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="filter-name" className="mb-1 block text-xs font-medium text-stone-600">
            Event name
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              id="filter-name"
              type="text"
              placeholder="Search by title..."
              value={filters.name ?? ""}
              onChange={(e) => updateField("name", e.target.value)}
              className="w-full rounded-lg border border-stone-200 bg-stone-50/50 py-2 pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
          </div>
        </div>

        <div>
          <label htmlFor="filter-venue" className="mb-1 block text-xs font-medium text-stone-600">
            Venue or city
          </label>
          <input
            id="filter-venue"
            type="text"
            placeholder="e.g. Mumbai, Bengaluru..."
            value={filters.venue ?? ""}
            onChange={(e) => updateField("venue", e.target.value)}
            className="w-full rounded-lg border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
          />
        </div>

        <div>
          <label htmlFor="filter-category" className="mb-1 block text-xs font-medium text-stone-600">
            Category
          </label>
          <select
            id="filter-category"
            value={filters.category ?? ""}
            onChange={(e) => updateField("category", e.target.value)}
            className="w-full rounded-lg border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm text-stone-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
          >
            <option value="">All categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat.charAt(0).toUpperCase() + cat.slice(1)}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="filter-min-price" className="mb-1 block text-xs font-medium text-stone-600">
              Min price ($)
            </label>
            <input
              id="filter-min-price"
              type="number"
              min="0"
              step="1"
              placeholder="0"
              value={filters.min_price ?? ""}
              onChange={(e) => updateField("min_price", e.target.value)}
              className="w-full rounded-lg border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm tabular-nums text-stone-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
          </div>
          <div>
            <label htmlFor="filter-max-price" className="mb-1 block text-xs font-medium text-stone-600">
              Max price ($)
            </label>
            <input
              id="filter-max-price"
              type="number"
              min="0"
              step="1"
              placeholder="500"
              value={filters.max_price ?? ""}
              onChange={(e) => updateField("max_price", e.target.value)}
              className="w-full rounded-lg border border-stone-200 bg-stone-50/50 px-3 py-2 text-sm tabular-nums text-stone-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-3 border-t border-stone-100 pt-3">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="filter-date-from" className="mb-1 block text-xs font-medium text-stone-600">
              Date from
            </label>
            <input
              id="filter-date-from"
              type="date"
              value={filters.date_from ?? ""}
              onChange={(e) => updateField("date_from", e.target.value)}
              className="rounded-lg border border-stone-200 bg-stone-50/50 px-3 py-1.5 text-sm text-stone-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
          </div>
          <div>
            <label htmlFor="filter-date-to" className="mb-1 block text-xs font-medium text-stone-600">
              Date to
            </label>
            <input
              id="filter-date-to"
              type="date"
              value={filters.date_to ?? ""}
              onChange={(e) => updateField("date_to", e.target.value)}
              className="rounded-lg border border-stone-200 bg-stone-50/50 px-3 py-1.5 text-sm text-stone-900 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 pb-1.5 text-sm text-stone-600 select-none">
            <input
              type="checkbox"
              checked={Boolean(filters.include_past)}
              onChange={(e) => updateField("include_past", e.target.checked)}
              className="h-4 w-4 rounded border-stone-300 text-teal-700 focus:ring-teal-600"
            />
            Show past events
          </label>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear filters
          </button>
        )}
      </div>
    </section>
  );
}
