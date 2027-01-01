import { useMemo } from "react";
import { Calendar as CalendarIcon, Loader2 } from "lucide-react";

const STATUS_META = {
  ACCEPTED: {
    label: "Accepted",
    dot: "bg-emerald-500",
    ring: "hover:ring-emerald-400/60",
  },
  UNDER_REVIEW: {
    label: "Under Review",
    dot: "bg-indigo-500",
    ring: "hover:ring-indigo-400/60",
  },
  SUBMITTED: {
    label: "Submitted",
    dot: "bg-amber-500",
    ring: "hover:ring-amber-400/60",
  },
  RETURNED: {
    label: "Returned",
    dot: "bg-orange-500",
    ring: "hover:ring-orange-400/60",
  },
  DRAFT: {
    label: "Draft",
    dot: "bg-slate-400 dark:bg-slate-500",
    ring: "hover:ring-slate-400/60",
  },
  MISSING: {
    label: "Missing",
    dot: "bg-rose-500/80",
    ring: "",
  },
};

const LEGEND_ORDER = [
  "ACCEPTED",
  "UNDER_REVIEW",
  "SUBMITTED",
  "RETURNED",
  "DRAFT",
  "MISSING",
];

const WEEKDAY_SHORT = ["S", "M", "T", "W", "T", "F", "S"];

function getMonthDays(month, daysInMonth) {
  if (!month || !/^\d{4}-\d{2}$/.test(month)) return [];
  const [y, m] = month.split("-").map(Number);
  const count =
    daysInMonth || new Date(Date.UTC(y, m, 0)).getUTCDate();
  const todayStr = new Date().toISOString().slice(0, 10);

  return Array.from({ length: count }, (_, idx) => {
    const day = idx + 1;
    const key = String(day).padStart(2, "0");
    const dateObj = new Date(Date.UTC(y, m - 1, day));
    const dow = dateObj.getUTCDay();
    const dateStr = `${month}-${key}`;
    return {
      day,
      key,
      dateStr,
      weekday: WEEKDAY_SHORT[dow],
      isWeekend: dow === 0 || dow === 6,
      isToday: dateStr === todayStr,
    };
  });
}

function getUploadedTotal(row) {
  const t = row?.totals;
  if (!t) return 0;
  return (
    (t.accepted ?? 0) +
    (t.underReview ?? 0) +
    (t.submitted ?? 0) +
    (t.returned ?? 0) +
    (t.draft ?? 0)
  );
}

export default function UploadCalendarMatrix({
  rows = [],
  month,
  daysInMonth,
  loading = false,
  onSelectRecord,
  onSelectSiteDocument,
}) {
  const dayColumns = useMemo(
    () => getMonthDays(month, daysInMonth),
    [month, daysInMonth],
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-16 text-sm text-slate-500 dark:border-slate-700/60 dark:bg-slate-800 dark:text-slate-400">
        <Loader2 size={18} className="mr-2 animate-spin text-primary-500" />
        Loading upload calendar...
      </div>
    );
  }

  if (!rows.length) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-14 text-center dark:border-slate-700/60 dark:bg-slate-800">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-700/60 dark:text-slate-500">
          <CalendarIcon size={20} />
        </div>
        <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
          No upload calendar data
        </h3>
        <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
          Select a site and month to inspect daily safety report uploads.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700/60 dark:bg-slate-800">
      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-2.5 dark:border-slate-700/60 dark:bg-slate-900/40">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
          {LEGEND_ORDER.map((status) => (
            <span key={status} className="inline-flex items-center gap-1.5">
              <span
                className={`h-2.5 w-2.5 rounded-full ${STATUS_META[status].dot}`}
              />
              {STATUS_META[status].label}
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5 text-slate-400 dark:text-slate-500">
            <span className="inline-block w-2.5 text-center font-semibold">—</span>
            Future / N/A
          </span>
        </div>
        <span className="text-[11px] text-slate-400 dark:text-slate-500">
          Click a colored dot to view report or document
        </span>
      </div>

      {/* Scrollable matrix */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/50 text-[11px] font-semibold text-slate-500 dark:border-slate-700/60 dark:bg-slate-900/20 dark:text-slate-400">
              <th className="sticky left-0 z-10 min-w-[200px] border-r border-slate-200 bg-slate-50 px-4 py-2.5 dark:border-slate-700/60 dark:bg-slate-800">
                Employee
              </th>
              {dayColumns.map((col) => (
                <th
                  key={col.key}
                  className={`min-w-[30px] px-1 py-2 text-center font-medium ${
                    col.isToday
                      ? "bg-primary-50 text-primary-700 dark:bg-primary-500/15 dark:text-primary-300"
                      : col.isWeekend
                        ? "bg-slate-100/70 text-slate-400 dark:bg-slate-900/40 dark:text-slate-500"
                        : ""
                  }`}
                >
                  <div className="text-[10px] opacity-75">{col.weekday}</div>
                  <div className="text-[11px] font-semibold">{col.day}</div>
                </th>
              ))}
              <th className="border-l border-slate-200 px-3 py-2 text-center whitespace-nowrap dark:border-slate-700/60">
                Uploaded
              </th>
              <th className="px-3 py-2 text-center whitespace-nowrap">
                Missing
              </th>
              <th className="px-3 py-2 text-center whitespace-nowrap">
                Files
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
            {rows.map((row) => {
              const uploaded = getUploadedTotal(row);
              const missing = row.totals?.missing ?? 0;
              const files = row.totals?.documents ?? 0;

              return (
                <tr
                  key={row.employeeId || row.employeeCode}
                  className="transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-700/20"
                >
                  <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-4 py-2.5 dark:border-slate-700/60 dark:bg-slate-800">
                    <div className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                      {row.displayName || row.employeeName || "—"}
                    </div>
                    {row.employeeCode && (
                      <div className="text-[11px] text-slate-400 dark:text-slate-500">
                        {row.employeeCode}
                      </div>
                    )}
                  </td>

                  {dayColumns.map((col) => {
                    const cell = row.days?.[col.key] ?? null;
                    if (!cell) {
                      return (
                        <td
                          key={col.key}
                          className={`px-1 py-2 text-center text-[11px] text-slate-300 dark:text-slate-600 ${
                            col.isToday
                              ? "bg-primary-50/50 dark:bg-primary-500/10"
                              : col.isWeekend
                                ? "bg-slate-50/70 dark:bg-slate-900/20"
                                : ""
                          }`}
                          title={`${col.dateStr} — Not applicable`}
                        >
                          —
                        </td>
                      );
                    }

                    const status = cell.status || "MISSING";
                    const meta = STATUS_META[status] || STATUS_META.DRAFT;
                    const canOpenRecord = Boolean(cell.latestRecordId && onSelectRecord);
                    const canOpenSiteDoc = Boolean(
                      !cell.latestRecordId &&
                        cell.latestSiteDocumentLinkId &&
                        onSelectSiteDocument,
                    );
                    const clickable = canOpenRecord || canOpenSiteDoc;
                    const tooltipParts = [
                      `${col.dateStr} — ${meta.label}`,
                    ];
                    if (cell.recordCount > 0) {
                      tooltipParts.push(
                        `${cell.recordCount} report${cell.recordCount > 1 ? "s" : ""}`,
                      );
                    }
                    if (cell.documentCount > 0) {
                      tooltipParts.push(
                        `${cell.documentCount} file${cell.documentCount > 1 ? "s" : ""}`,
                      );
                    }
                    if (canOpenRecord) {
                      tooltipParts.push("Click to review");
                    } else if (canOpenSiteDoc) {
                      tooltipParts.push("Click to view document");
                    }
                    const tooltip = tooltipParts.join(" • ");

                    const handleCellClick = () => {
                      if (canOpenRecord) {
                        onSelectRecord(cell.latestRecordId);
                      } else if (canOpenSiteDoc) {
                        onSelectSiteDocument({
                          linkId: cell.latestSiteDocumentLinkId,
                          dateStr: col.dateStr,
                          employeeName: row.displayName || row.employeeName || "",
                          siteDocumentCount: cell.siteDocumentCount ?? cell.documentCount ?? 1,
                        });
                      }
                    };

                    return (
                      <td
                        key={col.key}
                        className={`px-1 py-2 text-center ${
                          col.isToday
                            ? "bg-primary-50/50 dark:bg-primary-500/10"
                            : col.isWeekend
                              ? "bg-slate-50/70 dark:bg-slate-900/20"
                              : ""
                        }`}
                      >
                        {clickable ? (
                          <button
                            type="button"
                            onClick={handleCellClick}
                            title={tooltip}
                            aria-label={tooltip}
                            className={`mx-auto flex h-6 w-6 cursor-pointer items-center justify-center rounded-full transition-all hover:scale-110 hover:ring-2 ${meta.ring} focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60`}
                          >
                            <span
                              className={`h-3 w-3 rounded-full shadow-xs ${meta.dot}`}
                            />
                          </button>
                        ) : (
                          <span
                            title={tooltip}
                            className="mx-auto flex h-6 w-6 items-center justify-center rounded-full"
                          >
                            <span className={`h-2.5 w-2.5 rounded-full ${meta.dot}`} />
                          </span>
                        )}
                      </td>
                    );
                  })}

                  <td className="border-l border-slate-200 px-3 py-2 text-center text-xs font-semibold text-emerald-600 dark:border-slate-700/60 dark:text-emerald-400">
                    {uploaded}
                  </td>
                  <td
                    className={`px-3 py-2 text-center text-xs font-semibold ${
                      missing > 0
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-slate-400 dark:text-slate-500"
                    }`}
                  >
                    {missing}
                  </td>
                  <td className="px-3 py-2 text-center text-xs font-medium text-slate-600 dark:text-slate-300">
                    {files}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
