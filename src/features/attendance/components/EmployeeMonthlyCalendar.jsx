import { useEffect, useMemo, useState } from "react";
import {
  IconCalendarEvent,
  IconChevronLeft,
  IconChevronRight,
  IconClock,
  IconPrinter,
} from "@tabler/icons-react";
import attendanceApi from "@store/api/attendance.api";
import { getCurrentMonth, shiftMonth } from "@utils/date.utils";
import { extractApiError } from "@utils/error.handlers";
import { formatText } from "@utils/text.utils";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const MONTH_FMT = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const CODE_LABELS = {
  P: "Present",
  A: "Absent",
  L: "Leave",
  H: "Holiday",
  O: "Week Off",
  HD: "Half Day",
};

const DAY_TILE_STYLES = {
  P: "bg-emerald-600 text-white border-emerald-700/30 dark:bg-emerald-600/90",
  A: "bg-rose-500 text-white border-rose-600/30 dark:bg-rose-500/85",
  L: "bg-amber-500 text-white border-amber-600/30 dark:bg-amber-500/85",
  H: "bg-slate-500 text-white border-slate-600/30 dark:bg-slate-600/90",
  O: "bg-slate-200 text-slate-700 border-slate-300/60 dark:bg-slate-700/70 dark:text-slate-200",
  HD: "bg-sky-600 text-white border-sky-700/30 dark:bg-sky-600/90",
};

const LEGEND_ITEMS = [
  { code: "P", label: "Present", cls: "bg-emerald-600 text-white" },
  { code: "A", label: "Absent", cls: "bg-rose-500 text-white" },
  { code: "L", label: "Leave", cls: "bg-amber-500 text-white" },
  { code: "H", label: "Holiday", cls: "bg-slate-500 text-white" },
  {
    code: "O",
    label: "Week Off",
    cls: "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200",
  },
  { code: "HD", label: "Half Day", cls: "bg-sky-600 text-white" },
];

const formatTime = (iso) => {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return "—";
  }
};

const formatDuration = (mins) => {
  const n = Number(mins || 0);
  if (n <= 0) return "0m";
  const h = Math.floor(n / 60);
  const m = n % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

/**
 * Reusable Employee Monthly Attendance Calendar view with:
 * - Pill month stepper & isolated Print button
 * - 6 KPI summary tiles (Present, Absent, Leave, Holidays, Week Off, Half Day)
 * - Monday-first color-coded calendar grid
 * - Inline selected-day punch/leave/holiday detail panel & legend
 */
export default function EmployeeMonthlyCalendar({
  employeeId,
  employee = null,
  initialMonth,
  initialSelectedDay = null,
  active = true,
  showPrintTitle = false,
  onMonthTitleChange,
  className = "",
}) {
  const [month, setMonth] = useState(() => initialMonth || getCurrentMonth());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedDay, setSelectedDay] = useState(null);

  useEffect(() => {
    if (!active || !employeeId || !month) return undefined;
    let mounted = true;
    Promise.resolve().then(() => {
      if (!mounted) return;
      setLoading(true);
      setError("");
      setSelectedDay(null);
      attendanceApi
        .getEmployeeMonthlyCalendarApi(employeeId, { month })
        .then((res) => {
          if (!mounted) return;
          const payload = res.data?.data ?? res.data;
          setData(payload);
          if (initialSelectedDay && month === initialMonth && Array.isArray(payload?.days)) {
            const match = payload.days.find(
              (d) => d.day === initialSelectedDay && Boolean(d.code),
            );
            if (match) setSelectedDay(match);
          }
        })
        .catch((err) => {
          if (!mounted) return;
          setError(extractApiError(err, "Failed to load employee monthly attendance."));
          setData(null);
        })
        .finally(() => {
          if (mounted) setLoading(false);
        });
    });
    return () => {
      mounted = false;
    };
  }, [active, employeeId, month, initialMonth, initialSelectedDay]);

  const monthTitle = useMemo(() => {
    if (!month) return "";
    const [y, m] = month.split("-").map(Number);
    return MONTH_FMT.format(new Date(Date.UTC(y, m - 1, 1)));
  }, [month]);

  useEffect(() => {
    onMonthTitleChange?.(monthTitle);
  }, [monthTitle, onMonthTitleChange]);

  const leadingBlanks = useMemo(() => {
    if (!month) return 0;
    const [y, m] = month.split("-").map(Number);
    const utcDay = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    return utcDay === 0 ? 6 : utcDay - 1;
  }, [month]);

  const handlePrint = () => {
    document.body.classList.add("printing-calendar-modal");
    const cleanup = () => {
      document.body.classList.remove("printing-calendar-modal");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.print();
    window.setTimeout(cleanup, 1500);
  };

  const totals = data?.totals || { P: 0, A: 0, L: 0, H: 0, O: 0, HD: 0 };
  const days = Array.isArray(data?.days) ? data.days : [];
  const person = data?.employee || employee;
  const hasPunchData = selectedDay && (selectedDay.code === "P" || selectedDay.code === "HD");

  return (
    <div className={`calendar-print-root space-y-5 ${className}`}>
      {showPrintTitle && (
        <div className="hidden print:block border-b border-slate-300 pb-2">
          <h2 className="text-lg font-bold text-slate-900">
            Monthly Attendance – {monthTitle}
          </h2>
        </div>
      )}

      {/* Employee Header & Month Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-base font-bold text-slate-900 dark:text-white">
            {person?.displayName || "Employee"}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {[
              person?.employeeCode,
              person?.workerClass === "LABOUR"
                ? "Site Worker"
                : person?.workerClass
                  ? "Office Employee"
                  : null,
              person?.departmentName,
              person?.siteName,
            ]
              .filter(Boolean)
              .join(" • ")}
          </p>
        </div>

        <div className="print-hide flex items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100/90 p-1 dark:bg-slate-800/70">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => setMonth((m) => shiftMonth(m, -1))}
              className="rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-white hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <IconChevronLeft size={16} />
            </button>
            <span className="min-w-[125px] text-center text-xs font-semibold text-slate-800 tabular-nums dark:text-slate-100">
              {monthTitle}
            </span>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => setMonth((m) => shiftMonth(m, 1))}
              className="rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-white hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <IconChevronRight size={16} />
            </button>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            className="btn btn-outline btn-sm inline-flex h-9 items-center gap-1.5"
          >
            <IconPrinter size={15} />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Summary Counters */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          ["Present", totals.P, "bg-emerald-50/70 dark:bg-emerald-500/10", "text-emerald-600 dark:text-emerald-400"],
          ["Absent", totals.A, "bg-rose-50/70 dark:bg-rose-500/10", "text-rose-600 dark:text-rose-400"],
          ["Leave", totals.L, "bg-amber-50/70 dark:bg-amber-500/10", "text-amber-600 dark:text-amber-400"],
          ["Holidays", totals.H, "bg-slate-100/90 dark:bg-slate-800/70", "text-slate-700 dark:text-slate-200"],
          ["Week Off", totals.O, "bg-slate-50 dark:bg-slate-800/40", "text-slate-600 dark:text-slate-300"],
          ["Half Day", totals.HD, "bg-sky-50/70 dark:bg-sky-500/10", "text-sky-600 dark:text-sky-400"],
        ].map(([label, val, bg, text]) => (
          <div key={label} className={`rounded-xl px-4 py-3 ${bg}`}>
            <div className={`text-2xl font-bold leading-none tabular-nums ${text}`}>
              {val}
            </div>
            <div className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
              {label}
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Calendar Grid */}
      <div className="space-y-3">
        <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          <IconCalendarEvent size={14} />
          <span>Attendance calendar</span>
        </h4>

        <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          {WEEKDAYS.map((w) => (
            <div
              key={w}
              className={`py-1 ${w === "Sat" || w === "Sun" ? "text-slate-400 dark:text-slate-500" : ""}`}
            >
              {w}
            </div>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-7 gap-2" aria-busy="true">
            {Array.from({ length: 28 }).map((_, i) => (
              <div
                key={i}
                className="h-14 sm:h-16 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: leadingBlanks }).map((_, idx) => (
              <div key={`blank-${idx}`} className="h-14 sm:h-16" />
            ))}

            {days.map((d) => {
              const isInteractive = Boolean(d.code);
              const tileClass = isInteractive
                ? DAY_TILE_STYLES[d.code] || DAY_TILE_STYLES.O
                : "bg-slate-50 text-slate-400 border-slate-200/60 dark:bg-slate-800/30 dark:text-slate-500 dark:border-slate-700/40 cursor-default opacity-70";
              const isSelected = selectedDay?.day === d.day;
              const statusLabel = d.code ? CODE_LABELS[d.code] || d.code : "No data";

              return (
                <button
                  key={d.date}
                  type="button"
                  disabled={!isInteractive}
                  aria-label={`${d.date} — ${statusLabel}`}
                  aria-pressed={isSelected}
                  onClick={() => isInteractive && setSelectedDay(d)}
                  title={d.statusNote || `${d.date} — ${statusLabel}`}
                  className={`flex h-14 sm:h-16 flex-col items-center justify-center rounded-xl border transition-transform duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 ${tileClass} ${
                    isInteractive ? "hover:scale-[1.03]" : ""
                  } ${
                    isSelected
                      ? "ring-2 ring-primary-500 ring-offset-2 dark:ring-offset-[#1C2536]"
                      : ""
                  }`}
                >
                  <span className="text-sm font-bold leading-tight tabular-nums">
                    {d.day}
                  </span>
                  <span className="mt-0.5 text-[11px] font-semibold opacity-95">
                    {d.code || "—"}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Selected Day Details Panel */}
      {selectedDay && (
        <div className="motion-popover-enter space-y-2.5 rounded-xl bg-slate-50/80 p-4 dark:bg-slate-800/45">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <IconClock size={15} className="text-primary-500" />
              <span className="text-sm font-semibold text-slate-800 tabular-nums dark:text-white">
                {selectedDay.date}
              </span>
              {selectedDay.code && (
                <span
                  className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold ${
                    DAY_TILE_STYLES[selectedDay.code] || DAY_TILE_STYLES.O
                  }`}
                >
                  {CODE_LABELS[selectedDay.code] || selectedDay.code}
                </span>
              )}
            </div>
            {selectedDay.statusNote && (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {selectedDay.statusNote}
              </span>
            )}
          </div>

          {hasPunchData && (
            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
              <div>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  Punch In
                </span>
                <span className="font-semibold text-slate-800 tabular-nums dark:text-slate-100">
                  {formatTime(selectedDay.punchInAt)}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  Punch Out
                </span>
                <span className="font-semibold text-slate-800 tabular-nums dark:text-slate-100">
                  {formatTime(selectedDay.punchOutAt)}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  Worked Hours
                </span>
                <span className="font-semibold text-slate-800 tabular-nums dark:text-slate-100">
                  {formatDuration(selectedDay.workedMinutes)}
                  {selectedDay.overtimeHours > 0 ? ` (+${selectedDay.overtimeHours}h OT)` : ""}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  {selectedDay.breakMode === "DYNAMIC" ? "Flexible Breaks" : "Breaks"}
                </span>
                <span className="font-semibold text-slate-800 tabular-nums dark:text-slate-100">
                  {Number(selectedDay.breakCount ?? 0) > 0
                    ? `${selectedDay.breakCount} ${Number(selectedDay.breakCount) === 1 ? "break" : "breaks"} • ${Number(selectedDay.breakMinutes ?? 0)}m`
                    : "None"}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  Late / Early Leave
                </span>
                <span className="font-semibold text-slate-800 tabular-nums dark:text-slate-100">
                  {selectedDay.lateMinutes > 0 || selectedDay.earlyLeaveMinutes > 0
                    ? `${selectedDay.lateMinutes}m late / ${selectedDay.earlyLeaveMinutes}m early`
                    : "On time"}
                </span>
              </div>
            </div>
          )}

          {(selectedDay.leaveType || selectedDay.leaveReason) && (
            <p className="text-xs text-amber-700 dark:text-amber-300">
              Leave: {selectedDay.leaveType ? formatText(selectedDay.leaveType) : ""}{" "}
              {selectedDay.leaveReason ? `— ${selectedDay.leaveReason}` : ""}
            </p>
          )}
          {selectedDay.holidayName && (
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Holiday: <span className="font-semibold">{selectedDay.holidayName}</span>
            </p>
          )}
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 pt-3 dark:border-slate-700/60">
        {LEGEND_ITEMS.map((item) => (
          <div key={item.code} className="inline-flex items-center gap-1.5 text-xs">
            <span
              className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded px-1 text-[10.5px] font-bold ${item.cls}`}
            >
              {item.code}
            </span>
            <span className="text-slate-600 dark:text-slate-300">{item.label}</span>
          </div>
        ))}
        <span className="print-hide ml-auto text-[11px] text-slate-400">
          Click any active day cell to view details
        </span>
      </div>
    </div>
  );
}
