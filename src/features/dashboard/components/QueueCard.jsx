import { ArrowRight } from "lucide-react";

/**
 * Flat, borderless-row action queue card for role-based dashboards.
 */
export default function QueueCard({
  title,
  count = 0,
  actionLabel = "View all",
  onAction,
  headerExtra,
  items = [],
  emptyText = "All caught up — nothing pending.",
  renderItem,
}) {
  return (
    <div className="flex flex-col rounded-xl border border-slate-200/80 bg-white dark:border-slate-700/60 dark:bg-[#1C2536]">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-700/60">
        <div className="flex min-w-0 items-center gap-2">
          <h3 className="truncate text-sm font-semibold text-slate-800 dark:text-white">
            {title}
          </h3>
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-slate-100 px-1.5 text-[11px] font-semibold text-slate-600 tabular-nums dark:bg-slate-800 dark:text-slate-300">
            {count}
          </span>
        </div>
        {headerExtra}
        {onAction && (
          <button
            type="button"
            onClick={onAction}
            className="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-semibold text-primary-600 hover:underline dark:text-primary-400"
          >
            <span>{actionLabel}</span>
            <ArrowRight size={12} />
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <p className="px-4 py-6 text-center text-xs text-slate-400">{emptyText}</p>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-700/50">
          {items.map((item, idx) => (
            <li key={item.id || idx} className="px-4 py-2.5 text-xs">
              {renderItem(item)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
