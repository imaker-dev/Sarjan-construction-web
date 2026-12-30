import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Filter,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";

/**
 * Reusable Search + Domain Filters + Status Pills + Collapsible Advanced Filters bar.
 *
 * Props:
 *  searchValue       string
 *  onSearchChange    (value: string) => void
 *  searchPlaceholder string
 *  statusValue       string
 *  onStatusChange    (value: string) => void
 *  statusOptions     [{ value: string, label: string, count?: number }]
 *  filters           [{ id, label, value, onChange, options: [{ value, label }] }]
 *  advancedFilters   [{ id, label, value, onChange, options: [{ value, label }] }]
 *  totalCount        number
 *  filteredCount     number
 *  onReset           () => void
 */
export default function ListFilterBar({
  searchValue = "",
  onSearchChange,
  searchPlaceholder = "Search...",
  statusValue = "ALL",
  onStatusChange,
  statusOptions = [],
  filters = [],
  advancedFilters = [],
  toggles = [],
  totalCount,
  filteredCount,
  onReset,
}) {
  const activeAdvancedCount = advancedFilters.filter(
    (f) => f.value && f.value !== "ALL",
  ).length;
  const [advancedOpen, setAdvancedOpen] = useState(activeAdvancedCount > 0);

  const hasActiveFilter =
    Boolean(searchValue.trim()) ||
    (statusOptions.length > 0 && statusValue !== "ALL") ||
    filters.some((f) => f.value && f.value !== "ALL") ||
    toggles.some((t) => Boolean(t.checked)) ||
    activeAdvancedCount > 0;

  const showCountSummary =
    typeof totalCount === "number" && typeof filteredCount === "number";

  const filterGridCols =
    filters.length >= 3
      ? "md:grid-cols-2 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]"
      : filters.length === 2
        ? "md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]"
        : filters.length === 1
          ? "md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]"
          : "grid-cols-1";

  const advancedGridCols =
    advancedFilters.length >= 3
      ? "md:grid-cols-3"
      : advancedFilters.length === 2
        ? "md:grid-cols-2"
        : "grid-cols-1";

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
      {/* Top Row: Status Pills + Result Count + Toggles + Advanced Toggle + Clear */}
      {(statusOptions.length > 0 ||
        showCountSummary ||
        hasActiveFilter ||
        toggles.length > 0 ||
        advancedFilters.length > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {statusOptions.length > 0 ? (
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Filter by status"
            >
              {statusOptions.map((opt) => {
                const active = statusValue === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onStatusChange?.(opt.value)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? "bg-primary-500 text-white shadow-sm"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200/70 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-700/70"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {typeof opt.count === "number" && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                          active
                            ? "bg-white/20 text-white"
                            : "bg-white text-slate-500 dark:bg-slate-700 dark:text-slate-300"
                        }`}
                      >
                        {opt.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <span />
          )}

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            {toggles.map((t) => (
              <label
                key={t.id}
                htmlFor={t.id}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  t.checked
                    ? "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
                    : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700/60 dark:bg-slate-800/70 dark:text-slate-300"
                }`}
              >
                <input
                  id={t.id}
                  type="checkbox"
                  checked={Boolean(t.checked)}
                  onChange={(e) => t.onChange?.(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                />
                <span>{t.label}</span>
              </label>
            ))}

            {showCountSummary && (
              <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                Showing{" "}
                <strong className="font-semibold text-slate-700 dark:text-slate-200">
                  {filteredCount}
                </strong>{" "}
                of{" "}
                <strong className="font-semibold text-slate-700 dark:text-slate-200">
                  {totalCount}
                </strong>
              </span>
            )}

            {advancedFilters.length > 0 && (
              <button
                type="button"
                aria-expanded={advancedOpen}
                onClick={() => setAdvancedOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  advancedOpen || activeAdvancedCount > 0
                    ? "border-indigo-200 bg-indigo-50 text-indigo-600 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-400"
                    : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700/60 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-700/70"
                }`}
              >
                <SlidersHorizontal size={13} />
                <span>Advanced</span>
                {activeAdvancedCount > 0 && (
                  <span className="rounded-full bg-indigo-600 px-1.5 py-0.2 text-[10px] font-semibold text-white tabular-nums">
                    {activeAdvancedCount}
                  </span>
                )}
                {advancedOpen ? (
                  <ChevronUp size={13} />
                ) : (
                  <ChevronDown size={13} />
                )}
              </button>
            )}

            {hasActiveFilter && onReset && (
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-indigo-600 transition-colors hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-500/10"
              >
                <RotateCcw size={13} />
                <span>Clear filters</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Primary Row: Search + Domain Filter Dropdowns */}
      <div className={`grid grid-cols-1 gap-2.5 ${filterGridCols}`}>
        <div className="relative">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500"
          />
          <input
            type="text"
            value={searchValue}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-9 pr-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-primary-500 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/30 dark:border-slate-700/60 dark:bg-slate-800/50 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-800"
          />
          {searchValue && (
            <button
              type="button"
              onClick={() => onSearchChange?.("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"
            >
              <X size={13} />
            </button>
          )}
        </div>

        {filters.map((f) => (
          <div key={f.id} className="relative">
            <Filter
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500"
            />
            <select
              id={f.id}
              aria-label={f.label}
              value={f.value}
              onChange={(e) => f.onChange?.(e.target.value)}
              className="h-9 w-full appearance-none rounded-lg border border-slate-200 bg-slate-50/70 pl-8 pr-7 text-xs text-slate-800 focus:border-primary-500 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/30 dark:border-slate-700/60 dark:bg-slate-800/50 dark:text-slate-100 dark:focus:bg-slate-800"
            >
              {(f.options || []).map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>

      {/* Collapsible Advanced Filters Row */}
      {advancedOpen && advancedFilters.length > 0 && (
        <div
          className={`grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-3 dark:border-slate-700/60 ${advancedGridCols}`}
        >
          {advancedFilters.map((f) => (
            <div key={f.id}>
              <label
                htmlFor={f.id}
                className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400"
              >
                {f.label}
              </label>
              <div className="relative">
                <Filter
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                />
                <select
                  id={f.id}
                  aria-label={f.label}
                  value={f.value}
                  onChange={(e) => f.onChange?.(e.target.value)}
                  className="h-9 w-full appearance-none rounded-lg border border-slate-200 bg-slate-50/70 pl-8 pr-7 text-xs text-slate-800 focus:border-primary-500 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/30 dark:border-slate-700/60 dark:bg-slate-800/50 dark:text-slate-100 dark:focus:bg-slate-800"
                >
                  {(f.options || []).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
