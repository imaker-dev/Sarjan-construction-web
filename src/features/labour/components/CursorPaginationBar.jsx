import { ChevronLeft, ChevronRight } from "lucide-react";

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

export default function CursorPaginationBar({
  page = 1,
  limit = 20,
  itemCount = 0,
  hasPrev = false,
  hasNext = false,
  loading = false,
  onLimitChange,
  onPrev,
  onNext,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-4 py-3 text-xs shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
      <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400">
        <span className="tabular-nums">
          Page <strong className="text-slate-800 dark:text-slate-100">{page}</strong>{" "}
          · Showing{" "}
          <strong className="text-slate-800 dark:text-slate-100">{itemCount}</strong>{" "}
          {itemCount === 1 ? "record" : "records"}
        </span>

        <label className="inline-flex items-center gap-1.5">
          <span>Rows:</span>
          <select
            value={limit}
            onChange={(e) => onLimitChange?.(Number(e.target.value))}
            disabled={loading}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 focus:border-primary-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/30 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {PAGE_SIZE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onPrev}
          disabled={!hasPrev || loading}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Previous
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={!hasNext || loading}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
