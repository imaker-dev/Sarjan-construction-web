import { useMemo } from "react";
import {
  IconCalendarEvent,
  IconChevronLeft,
  IconChevronRight,
} from "@tabler/icons-react";
import { Loader2 } from "lucide-react";
import { getCurrentMonth, shiftMonth } from "@utils/date.utils";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const MONTH_FMT = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const STATUS_STYLE = {
  DRAFT: {
    label: "Draft",
    tone: "slate",
    dot: "bg-slate-400 dark:bg-slate-500",
    pill: "bg-slate-500/15 text-slate-700 dark:text-slate-300",
  },
  SUBMITTED: {
    label: "Submitted",
    tone: "amber",
    dot: "bg-amber-500",
    pill: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  },
  UNDER_REVIEW: {
    label: "Under Review",
    tone: "indigo",
    dot: "bg-indigo-500",
    pill: "bg-indigo-500/15 text-indigo-800 dark:text-indigo-300",
  },
  RETURNED: {
    label: "Returned",
    tone: "rose",
    dot: "bg-rose-500",
    pill: "bg-rose-500/15 text-rose-800 dark:text-rose-300",
  },
  ACCEPTED: {
    label: "Accepted",
    tone: "emerald",
    dot: "bg-emerald-500",
    pill: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  },
};

const LEGEND_ORDER = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "ACCEPTED",
  "RETURNED",
  "DRAFT",
];

function getLocalTodayStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function toDateKey(val) {
  if (!val) return "";
  return String(val).slice(0, 10);
}

export default function SafetyReportsCalendar({
  records = [],
  month,
  onMonthChange,
  loading = false,
  selectedDate = "",
  onSelectDate,
  onStatusClick,
  activeStatus = "ALL",
}) {
  const todayStr = useMemo(() => getLocalTodayStr(), []);
  const currentMonthStr = useMemo(() => getCurrentMonth(), []);

  const monthTitle = useMemo(() => {
    if (!month || !/^\d{4}-\d{2}$/.test(month)) return "";
    const [y, m] = month.split("-").map(Number);
    return MONTH_FMT.format(new Date(Date.UTC(y, m - 1, 1)));
  }, [month]);

  const recordsByDate = useMemo(() => {
    const map = new Map();
    for (const r of records) {
      const key = toDateKey(r.workDate);
      if (!key) continue;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(r);
    }
    return map;
  }, [records]);

  const statusCounts = useMemo(() => {
    const counts = {
      ALL: records.length,
      DRAFT: 0,
      SUBMITTED: 0,
      UNDER_REVIEW: 0,
      RETURNED: 0,
      ACCEPTED: 0,
    };
    for (const r of records) {
      if (counts[r.status] !== undefined) counts[r.status] += 1;
    }
    return counts;
  }, [records]);

  const cells = useMemo(() => {
    if (!month || !/^\d{4}-\d{2}$/.test(month)) return [];
    const [y, m] = month.split("-").map(Number);
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    const leadingBlanks = (firstDow + 6) % 7; // Monday-first

    const grid = [];
    for (let i = 0; i < leadingBlanks; i += 1) {
      grid.push({ key: `blank-${i}`, blank: true });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dd = String(d).padStart(2, "0");
      const dateStr = `${month}-${dd}`;
      const items = recordsByDate.get(dateStr) || [];
      const byStatus = {};
      for (const item of items) {
        const st = item.status || "DRAFT";
        byStatus[st] = (byStatus[st] || 0) + 1;
      }
      grid.push({
        key: dateStr,
        blank: false,
        day: d,
        dateStr,
        isToday: dateStr === todayStr,
        items,
        byStatus,
      });
    }
    const trailing = (7 - (grid.length % 7)) % 7;
    for (let i = 0; i < trailing; i += 1) {
      grid.push({ key: `tail-${i}`, blank: true });
    }
    return grid;
  }, [month, recordsByDate, todayStr]);

  const openDayDetail = (dateStr) => {
    onSelectDate?.(dateStr);
  };

  const handleStep = (delta) => {
    const next = shiftMonth(month, delta);
    onMonthChange?.(next);
  };

  const handleToday = () => {
    onMonthChange?.(currentMonthStr);
    openDayDetail(todayStr);
  };

  return (
    <section className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536] sm:p-5">
        {/* Header: Month stepper */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <IconCalendarEvent
              size={18}
              className="text-indigo-500"
              stroke={1.8}
            />
            <h3 className="text-base font-semibold text-slate-800 dark:text-white">
              {monthTitle}
            </h3>
            {loading && (
              <Loader2
                size={15}
                className="ml-1 animate-spin text-indigo-500"
              />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToday}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              Today
            </button>
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800/80">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                aria-label="Previous month"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-600 transition hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
              >
                <IconChevronLeft size={16} />
              </button>
              <span className="min-w-[116px] px-2 text-center text-xs font-semibold text-slate-700 dark:text-slate-200">
                {monthTitle}
              </span>
              <button
                type="button"
                onClick={() => handleStep(1)}
                aria-label="Next month"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-600 transition hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
              >
                <IconChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Status summary filter pills */}
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onStatusClick?.("ALL")}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
              activeStatus === "ALL"
                ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-700/70"
            }`}
          >
            <span>All</span>
            <span className="tabular-nums font-semibold">
              {statusCounts.ALL}
            </span>
          </button>
          {LEGEND_ORDER.map((statusKey) => {
            const meta = STATUS_STYLE[statusKey];
            const isActive = activeStatus === statusKey;
            return (
              <button
                key={statusKey}
                type="button"
                onClick={() => onStatusClick?.(isActive ? "ALL" : statusKey)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                  isActive
                    ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                    : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-700/70"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
                <span>{meta.label}</span>
                <span className="tabular-nums font-semibold">
                  {statusCounts[statusKey]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Calendar Grid (Monday-first, count-focused) */}
        <div className="overflow-hidden rounded-xl border border-slate-200/80 dark:border-slate-700/60">
          <div className="grid grid-cols-7 border-b border-slate-200/80 bg-slate-50/90 dark:border-slate-700/60 dark:bg-slate-800/60">
            {WEEKDAYS.map((dayName) => (
              <div
                key={dayName}
                className="px-1 py-2 text-center text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
              >
                {dayName}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-slate-200/70 dark:divide-slate-700/50">
            {cells.map((cell) => {
              if (cell.blank) {
                return (
                  <div
                    key={cell.key}
                    className="min-h-[64px] bg-slate-50/50 dark:bg-slate-900/25 md:min-h-[104px]"
                  />
                );
              }
              const isHighlighted = selectedDate === cell.dateStr;
              const hasItems = cell.items.length > 0;
              const breakdown = LEGEND_ORDER.filter(
                (st) => (cell.byStatus[st] || 0) > 0,
              );

              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => openDayDetail(cell.dateStr)}
                  className={`flex min-h-[64px] flex-col justify-between p-1.5 text-left transition md:min-h-[104px] md:p-2.5 ${
                    isHighlighted
                      ? "bg-indigo-50/80 ring-2 ring-inset ring-indigo-500/70 dark:bg-indigo-500/15"
                      : hasItems
                        ? "bg-white hover:bg-indigo-50/40 dark:bg-[#1C2536] dark:hover:bg-slate-800/70"
                        : "bg-white hover:bg-slate-50/90 dark:bg-[#1C2536] dark:hover:bg-slate-800/40"
                  }`}
                >
                  <div className="flex w-full items-start justify-between gap-1">
                    <span
                      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                        cell.isToday
                          ? "bg-indigo-600 text-white"
                          : "text-slate-700 dark:text-slate-200"
                      }`}
                    >
                      {cell.day}
                    </span>
                    {hasItems && (
                      <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-indigo-600 px-1.5 text-[10.5px] font-bold tabular-nums text-white md:hidden">
                        {cell.items.length}
                      </span>
                    )}
                  </div>

                  {hasItems && (
                    <>
                      {/* Desktop minimal summary */}
                      <div className="mt-2 hidden w-full space-y-1 md:block">
                        <div className="text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                          {cell.items.length}{" "}
                          <span className="font-normal text-slate-500 dark:text-slate-400">
                            {cell.items.length === 1 ? "report" : "reports"}
                          </span>
                        </div>
                        {breakdown.length === 1 ? (
                          <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_STYLE[breakdown[0]].dot}`}
                            />
                            <span>{STATUS_STYLE[breakdown[0]].label}</span>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                            {breakdown.map((st) => (
                              <span
                                key={st}
                                title={`${STATUS_STYLE[st].label}: ${cell.byStatus[st]}`}
                                className="inline-flex items-center gap-1"
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${STATUS_STYLE[st].dot}`}
                                />
                                {cell.byStatus[st]}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Mobile status dots */}
                      <div className="mt-1 flex flex-wrap gap-1 md:hidden">
                        {breakdown.map((st) => (
                          <span
                            key={st}
                            className={`h-2 w-2 rounded-full ${STATUS_STYLE[st].dot}`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Legend */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-3">
            {LEGEND_ORDER.map((k) => (
              <span key={k} className="inline-flex items-center gap-1.5">
                <span
                  className={`h-2 w-2 rounded-full ${STATUS_STYLE[k].dot}`}
                />
                <span>{STATUS_STYLE[k].label}</span>
              </span>
            ))}
          </div>
          <span>Click any date to view each user&apos;s submitted reports</span>
        </div>
      </section>
  );
}
