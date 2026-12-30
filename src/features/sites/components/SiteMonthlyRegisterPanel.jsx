import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Search, Users } from "lucide-react";
import EntityLink from "@components/ui/EntityLink";
import RefreshButton from "@components/ui/RefreshButton";
import { getSiteRegister } from "@store/slices/attendance.slice";

const STATUS_CELL_STYLE = {
  P: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
  A: "bg-rose-50 text-rose-500 dark:bg-rose-500/15 dark:text-rose-400",
  L: "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
  H: "bg-indigo-50 text-indigo-500 dark:bg-indigo-500/15 dark:text-indigo-400",
  W: "bg-slate-100 text-slate-500 dark:bg-slate-700/40 dark:text-slate-400",
};

const LEGEND_ITEMS = [
  { code: "P", label: "Present" },
  { code: "A", label: "Absent" },
  { code: "L", label: "Leave" },
  { code: "H", label: "Holiday" },
  { code: "W", label: "Week-off" },
];

function getDefaultMonth() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function getDaysInMonth(monthStr) {
  const [yStr, mStr] = (monthStr || "").split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m) return 31;
  return new Date(y, m, 0).getDate();
}

function getWeekdayShort(monthStr, dayNum) {
  const [yStr, mStr] = (monthStr || "").split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m) return "";
  return new Date(y, m - 1, dayNum).toLocaleDateString("en-US", {
    weekday: "short",
  });
}

export default function SiteMonthlyRegisterPanel({
  siteId,
  workerType = "EMPLOYEE",
}) {
  const dispatch = useDispatch();
  const { siteRegister, isFetchingSiteRegister } = useSelector(
    (state) => state.attendance,
  );
  const { meData } = useSelector((state) => state.auth);
  const myEmployeeId = meData?.employeeId || meData?.employee?.id || null;

  const [month, setMonth] = useState(getDefaultMonth);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const loadRegister = useCallback(
    ({ cursor = null, append = false } = {}) => {
      if (!siteId || !month) return;
      dispatch(
        getSiteRegister({
          siteId,
          month,
          workerType,
          excludeSelf: true,
          limit: 50,
          ...(debouncedSearch ? { search: debouncedSearch } : {}),
          ...(cursor ? { cursor } : {}),
          append,
        }),
      );
    },
    [dispatch, siteId, month, workerType, debouncedSearch],
  );

  useEffect(() => {
    loadRegister();
  }, [loadRegister]);

  const totalDays =
    siteRegister?.daysInMonth || getDaysInMonth(siteRegister?.month || month);

  const dayColumns = useMemo(
    () =>
      Array.from({ length: totalDays }, (_, idx) => {
        const dayNum = idx + 1;
        const key = String(dayNum).padStart(2, "0");
        return {
          key,
          dayNum,
          weekday: getWeekdayShort(month, dayNum),
        };
      }),
    [totalDays, month],
  );

  const rows = useMemo(() => {
    const items = Array.isArray(siteRegister?.items) ? siteRegister.items : [];
    if (!myEmployeeId) return items;
    return items.filter((item) => item.employeeId !== myEmployeeId);
  }, [siteRegister, myEmployeeId]);

  const nextCursor = siteRegister?.nextCursor || null;
  const isLabour = workerType === "LABOUR";

  return (
    <div className="space-y-4">
      {/* Controls & Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400 dark:text-slate-500">
              Month
            </label>
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-primary-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/30 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-200"
            />
          </div>

          <div className="min-w-[220px]">
            <label className="mb-1 block text-[11px] font-medium text-slate-400 dark:text-slate-500">
              Search {isLabour ? "Labour" : "Employee"}
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={
                  isLabour
                    ? "Search name or Labour ID..."
                    : "Search name or Employee code..."
                }
                className="w-full rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-700 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/30 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-200"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {LEGEND_ITEMS.map((item) => (
              <span
                key={item.code}
                className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400"
              >
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded font-semibold ${STATUS_CELL_STYLE[item.code]}`}
                >
                  {item.code}
                </span>
                <span>{item.label}</span>
              </span>
            ))}
          </div>

          <RefreshButton
            onClick={() => loadRegister()}
            loading={isFetchingSiteRegister}
          />
        </div>
      </div>

      {/* Monthly Register Matrix */}
      <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
        {isFetchingSiteRegister && rows.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">
            Loading {isLabour ? "labour" : "employee"} attendance register...
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 p-10 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800">
              <Users className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              No {isLabour ? "labour" : "employee"} records found
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500">
              No {isLabour ? "labours" : "employees"} matched for {month} at
              this site.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 dark:border-slate-700/60 dark:bg-slate-900/40">
                  <th className="sticky left-0 z-20 min-w-[200px] border-r border-slate-200 bg-slate-50 px-4 py-2.5 font-semibold text-slate-700 dark:border-slate-700/60 dark:bg-[#161E2E] dark:text-slate-200">
                    {isLabour ? "Labour Name" : "Employee Name"}
                  </th>
                  {dayColumns.map((d) => (
                    <th
                      key={d.key}
                      className="min-w-[36px] px-1 py-2 text-center font-medium text-slate-600 dark:text-slate-300"
                    >
                      <div className="tabular-nums leading-tight">{d.key}</div>
                      <div className="text-[10px] font-normal text-slate-400">
                        {d.weekday}
                      </div>
                    </th>
                  ))}
                  <th className="sticky right-[96px] z-20 min-w-[48px] border-l border-slate-200 bg-slate-50 px-2 py-2.5 text-center font-semibold text-emerald-600 dark:border-slate-700/60 dark:bg-[#161E2E] dark:text-emerald-400">
                    P
                  </th>
                  <th className="sticky right-[48px] z-20 min-w-[48px] bg-slate-50 px-2 py-2.5 text-center font-semibold text-rose-500 dark:bg-[#161E2E] dark:text-rose-400">
                    A
                  </th>
                  <th className="sticky right-0 z-20 min-w-[48px] bg-slate-50 px-2 py-2.5 text-center font-semibold text-amber-600 dark:bg-[#161E2E] dark:text-amber-400">
                    L
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {rows.map((row) => {
                  const days = row.days || {};
                  const totals = row.totals || {};
                  const pCount =
                    totals.present ??
                    Object.values(days).filter((v) => v === "P").length;
                  const aCount =
                    totals.absent ??
                    Object.values(days).filter((v) => v === "A").length;
                  const lCount =
                    totals.leave ??
                    Object.values(days).filter((v) => v === "L").length;

                  return (
                    <tr
                      key={row.employeeId}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
                    >
                      <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-4 py-2.5 dark:border-slate-700/60 dark:bg-[#1C2536]">
                        <div className="font-semibold text-slate-800 dark:text-slate-100">
                          <EntityLink
                            type={isLabour ? "labour" : "employee"}
                            id={row.employeeId}
                          >
                            {row.displayName || "—"}
                          </EntityLink>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">
                          <span className="font-mono tabular-nums">
                            {row.labourId || row.employeeCode || "—"}
                          </span>
                          {row.designation ? ` · ${row.designation}` : ""}
                        </div>
                      </td>

                      {dayColumns.map((d) => {
                        const val = days[d.key] ?? null;
                        return (
                          <td key={d.key} className="px-1 py-2 text-center">
                            {val ? (
                              <span
                                title={`${month}-${d.key}: ${val}`}
                                className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-[11px] font-semibold tabular-nums ${
                                  STATUS_CELL_STYLE[val] ||
                                  "bg-slate-100 text-slate-500"
                                }`}
                              >
                                {val}
                              </span>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-600">
                                —
                              </span>
                            )}
                          </td>
                        );
                      })}

                      <td className="sticky right-[96px] z-10 border-l border-slate-200 bg-white px-2 py-2 text-center font-semibold tabular-nums text-emerald-600 dark:border-slate-700/60 dark:bg-[#1C2536] dark:text-emerald-400">
                        {pCount}
                      </td>
                      <td className="sticky right-[48px] z-10 bg-white px-2 py-2 text-center font-semibold tabular-nums text-rose-500 dark:bg-[#1C2536] dark:text-rose-400">
                        {aCount}
                      </td>
                      <td className="sticky right-0 z-10 bg-white px-2 py-2 text-center font-semibold tabular-nums text-amber-600 dark:bg-[#1C2536] dark:text-amber-400">
                        {lCount}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {nextCursor && (
        <div className="flex justify-center">
          <button
            type="button"
            disabled={isFetchingSiteRegister}
            onClick={() => loadRegister({ cursor: nextCursor, append: true })}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {isFetchingSiteRegister ? "Loading more..." : "Load More"}
          </button>
        </div>
      )}
    </div>
  );
}
