import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  IconCalendarEvent,
  IconCalendarMonth,
  IconChevronLeft,
  IconChevronRight,
  IconDownload,
  IconFilterOff,
  IconSearch,
  IconUsers,
} from "@tabler/icons-react";
import { toast } from "sonner";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import RefreshButton from "@components/ui/RefreshButton";
import StatCard from "@components/ui/StatCard";
import { SelectField } from "@components/fields/SelectField";
import { InputField } from "@components/fields/InputField";
import attendanceApi from "@store/api/attendance.api";
import { listProjects } from "@store/slices/project.slice";
import { listSites } from "@store/slices/site.slice";
import { listDepartments } from "@store/slices/department.slice";
import { extractList } from "@utils/api.utils";
import { extractApiError } from "@utils/error.handlers";
import EmployeeMonthlyCalendarModal from "../components/EmployeeMonthlyCalendarModal";

const CELL_STYLES = {
  P: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300",
  A: "bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300",
  L: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300",
  H: "bg-slate-200 text-slate-700 dark:bg-slate-600/40 dark:text-slate-200",
  O: "bg-slate-100 text-slate-600 dark:bg-slate-700/50 dark:text-slate-300",
  HD: "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300",
};

const getCurrentMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

const getTodayIso = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
};

const MONTH_FMT = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const shiftMonth = (monthStr, delta) => {
  const [y, m] = monthStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
};

const TOTAL_COLUMNS = [
  { key: "P", label: "P", cls: "text-emerald-600 dark:text-emerald-400" },
  { key: "A", label: "A", cls: "text-rose-600 dark:text-rose-400" },
  { key: "L", label: "L", cls: "text-amber-600 dark:text-amber-400" },
  { key: "H", label: "H", cls: "text-slate-600 dark:text-slate-300" },
  { key: "O", label: "O", cls: "text-slate-500 dark:text-slate-300" },
  { key: "HD", label: "HD", cls: "text-sky-600 dark:text-sky-400" },
];

export default function MonthlyAttendanceReportPage({ embedded = false }) {
  const dispatch = useDispatch();
  const projectsState = useSelector((s) => s.project?.projectsData);
  const sitesState = useSelector((s) => s.site?.sitesData);
  const deptsState = useSelector((s) => s.department?.departmentsData);

  const projects = useMemo(() => extractList(projectsState, "items"), [projectsState]);
  const sites = useMemo(() => extractList(sitesState, "items"), [sitesState]);
  const departments = useMemo(() => extractList(deptsState, "items"), [deptsState]);

  const currentMonth = useMemo(() => getCurrentMonth(), []);
  const todayIso = useMemo(() => getTodayIso(), []);

  const [month, setMonth] = useState(getCurrentMonth);
  const [workerClass, setWorkerClass] = useState("EMPLOYEE");
  const [projectId, setProjectId] = useState("");
  const [siteId, setSiteId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [search, setSearch] = useState("");

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [modalState, setModalState] = useState({ employee: null, day: null });

  useEffect(() => {
    dispatch(listProjects({ limit: 100 }));
    dispatch(listSites({ limit: 100 }));
    dispatch(listDepartments({ limit: 100 }));
  }, [dispatch]);

  const monthTitle = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    return MONTH_FMT.format(new Date(Date.UTC(y, m - 1, 1)));
  }, [month]);

  const filteredSites = useMemo(() => {
    if (!projectId) return sites;
    return sites.filter((s) => s.projectId === projectId);
  }, [sites, projectId]);

  const hasActiveFilters = Boolean(
    workerClass || projectId || siteId || departmentId || search.trim()
  );

  const clearFilters = () => {
    setWorkerClass("EMPLOYEE");
    setProjectId("");
    setSiteId("");
    setDepartmentId("");
    setSearch("");
  };

  const queryParams = useMemo(() => {
    const p = { month };
    if (workerClass) p.workerClass = workerClass;
    if (projectId) p.projectId = projectId;
    if (siteId) p.siteId = siteId;
    if (departmentId) p.departmentId = departmentId;
    if (search.trim()) p.search = search.trim();
    return p;
  }, [month, workerClass, projectId, siteId, departmentId, search]);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await attendanceApi.getMonthlyAttendanceReportApi({
        ...queryParams,
        limit: 200,
      });
      setReport(res.data?.data ?? res.data);
    } catch (err) {
      setError(extractApiError(err, "Failed to load monthly attendance report."));
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [queryParams]);

  const handleLoadMore = async () => {
    if (!report?.nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await attendanceApi.getMonthlyAttendanceReportApi({
        ...queryParams,
        limit: 200,
        cursor: report.nextCursor,
      });
      const next = res.data?.data ?? res.data;
      setReport((prev) => {
        if (!prev) return next;
        const prevRows = Array.isArray(prev.rows) ? prev.rows : [];
        const nextRows = Array.isArray(next?.rows) ? next.rows : [];
        const ps = prev.summary || { totalPeople: 0, P: 0, A: 0, L: 0, H: 0, O: 0, HD: 0 };
        const ns = next?.summary || { totalPeople: 0, P: 0, A: 0, L: 0, H: 0, O: 0, HD: 0 };
        return {
          ...prev,
          rows: [...prevRows, ...nextRows],
          nextCursor: next?.nextCursor ?? null,
          summary: {
            totalPeople: ps.totalPeople + ns.totalPeople,
            P: ps.P + ns.P,
            A: ps.A + ns.A,
            L: ps.L + ns.L,
            H: ps.H + ns.H,
            O: ps.O + ns.O,
            HD: ps.HD + ns.HD,
          },
        };
      });
    } catch (err) {
      toast.error(extractApiError(err, "Failed to load more rows."));
    } finally {
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(loadReport, search ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [loadReport, search]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const res = await attendanceApi.exportMonthlyAttendanceReportApi(queryParams);
      const blob = new Blob([res.data], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `attendance-monthly-${month}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Exported monthly attendance for ${month}`);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to export monthly report."));
    } finally {
      setExporting(false);
    }
  };

  const days = Array.isArray(report?.days) ? report.days : [];
  const rows = Array.isArray(report?.rows) ? report.rows : [];
  const summary = report?.summary || { totalPeople: 0, P: 0, A: 0, L: 0, H: 0, O: 0, HD: 0 };

  return (
    <div className={`space-y-4 ${embedded ? "" : "pb-8"}`}>
      {!embedded && (
        <PageHeaderBanner
          title="Monthly Attendance Report"
          description="Company-wide employee & site worker attendance matrix with calendar drill-down and CSV export."
          breadcrumbs={[{ label: "Attendance" }, { label: "Monthly Report" }]}
        />
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <StatCard color="blue" icon={IconUsers} label="Total People" value={summary.totalPeople} />
        <StatCard color="emerald" icon={IconCalendarMonth} label="Total Present (P)" value={summary.P} />
        <StatCard color="rose" icon={IconCalendarMonth} label="Total Absent (A)" value={summary.A} />
        <StatCard color="amber" icon={IconCalendarMonth} label="Total Leave (L)" value={summary.L} />
        <StatCard color="slate" icon={IconCalendarMonth} label="Holidays (H)" value={summary.H} />
      </div>

      {/* Filters Toolbar */}
      <section className="rounded-xl border border-slate-200/80 bg-white p-4 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 items-end">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Month
              </label>
              {month !== currentMonth && (
                <button
                  type="button"
                  onClick={() => setMonth(currentMonth)}
                  className="text-[11px] font-semibold text-primary-600 hover:underline dark:text-primary-400"
                >
                  This Month
                </button>
              )}
            </div>
            <div className="inline-flex h-[42px] w-full items-center justify-between gap-1 rounded-xl bg-slate-100/90 p-1 dark:bg-slate-800/70">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setMonth((m) => shiftMonth(m, -1))}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-white hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <IconChevronLeft size={16} />
              </button>
              <span className="truncate px-1 text-center text-xs font-semibold text-slate-800 dark:text-slate-100 tabular-nums">
                {monthTitle}
              </span>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setMonth((m) => shiftMonth(m, 1))}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-white hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <IconChevronRight size={16} />
              </button>
            </div>
          </div>

          <SelectField
            label="Worker Type"
            value={workerClass}
            onChange={(e) => setWorkerClass(e.target.value)}
            options={[
              { value: "", label: "All People" },
              { value: "EMPLOYEE", label: "Office Employees" },
              { value: "LABOUR", label: "Site Workers" },
            ]}
          />

          <SelectField
            label="Project"
            value={projectId}
            onChange={(e) => {
              setProjectId(e.target.value);
              setSiteId("");
            }}
            options={[
              { value: "", label: "All Projects" },
              ...projects.map((p) => ({ value: p.id, label: p.name })),
            ]}
          />

          <SelectField
            label="Site"
            value={siteId}
            onChange={(e) => setSiteId(e.target.value)}
            options={[
              { value: "", label: "All Sites" },
              ...filteredSites.map((s) => ({ value: s.id, label: s.name })),
            ]}
          />

          <SelectField
            label="Department"
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            options={[
              { value: "", label: "All Departments" },
              ...departments.map((d) => ({ value: d.id, label: d.name })),
            ]}
          />

          <InputField
            label="Search Employee"
            placeholder="Name or code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            icon={IconSearch}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-700/60">
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {[
              ["P", "Present"],
              ["A", "Absent"],
              ["L", "Leave"],
              ["H", "Holiday"],
              ["O", "Week Off"],
              ["HD", "Half Day"],
            ].map(([code, label]) => (
              <span key={code} className="inline-flex items-center gap-1">
                <span
                  className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded px-1 text-[10px] font-bold ${CELL_STYLES[code]}`}
                >
                  {code}
                </span>
                <span>{label}</span>
              </span>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="btn btn-outline btn-sm inline-flex h-9 items-center gap-1.5"
              >
                <IconFilterOff size={14} />
                <span>Clear Filters</span>
              </button>
            )}
            <RefreshButton onClick={loadReport} loading={loading} />
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={exporting || rows.length === 0}
              className="btn btn-primary btn-sm inline-flex h-9 items-center gap-1.5"
            >
              <IconDownload size={15} />
              <span>{exporting ? "Exporting..." : "Export CSV"}</span>
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Monthly Matrix Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200/80 bg-white dark:border-slate-700/60 dark:bg-[#1C2536]">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 dark:border-slate-700/70 dark:bg-slate-800 dark:text-slate-300">
                <th className="sticky left-0 z-30 min-w-[210px] border-r border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-700/70 dark:bg-slate-800">
                  Employee
                </th>
                {days.map((d) => {
                  const isWeekend = d.weekday === "Sat" || d.weekday === "Sun";
                  const isToday = d.date === todayIso;
                  return (
                    <th
                      key={d.dd}
                      className={`min-w-[34px] px-1 py-2 text-center font-semibold tabular-nums ${
                        isToday
                          ? "bg-primary-50 text-primary-700 dark:bg-primary-500/20 dark:text-primary-200"
                          : isWeekend
                          ? "bg-slate-100/80 text-slate-500 dark:bg-slate-700/40 dark:text-slate-400"
                          : ""
                      }`}
                    >
                      <div className="text-[10px] font-normal opacity-80">
                        {d.weekday.slice(0, 1)}
                      </div>
                      <div>{d.day}</div>
                    </th>
                  );
                })}
                {/* Sticky Right Totals */}
                {TOTAL_COLUMNS.map((col, i) => (
                  <th
                    key={col.key}
                    style={{ right: `${(TOTAL_COLUMNS.length - 1 - i) * 38}px` }}
                    className={`sticky z-30 w-[38px] min-w-[38px] max-w-[38px] bg-slate-50 px-1 py-2 text-center font-bold dark:bg-slate-800 ${
                      i === 0 ? "border-l border-slate-200 dark:border-slate-700/70 shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.08)]" : "border-l border-slate-200/60 dark:border-slate-700/60"
                    }`}
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
              {loading && rows.length === 0 ? (
                Array.from({ length: 6 }).map((_, rIdx) => (
                  <tr key={`skeleton-${rIdx}`}>
                    <td className="sticky left-0 z-10 border-r border-slate-100 bg-white px-3 py-2.5 dark:border-slate-700/60 dark:bg-[#1C2536]">
                      <div className="h-3.5 w-32 animate-pulse rounded bg-slate-200/80 dark:bg-slate-700/60" />
                      <div className="mt-1.5 h-2.5 w-20 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
                    </td>
                    <td
                      colSpan={Math.max(days.length, 15) + TOTAL_COLUMNS.length}
                      className="px-3 py-2.5"
                    >
                      <div className="h-5 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-800/50" />
                    </td>
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={days.length + 7}
                    className="px-4 py-10 text-center text-xs text-slate-500"
                  >
                    No employees or workers match the selected filters.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr
                    key={row.employeeId}
                    onClick={() => setModalState({ employee: row, day: null })}
                    className="group cursor-pointer hover:bg-primary-50/40 dark:hover:bg-primary-500/10 transition-colors"
                  >
                    <td className="sticky left-0 z-20 border-r border-slate-100 bg-white px-3 py-2 group-hover:bg-primary-50/60 dark:border-slate-700/60 dark:bg-[#1C2536] dark:group-hover:bg-[#222B3F]">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-primary-600 group-hover:underline dark:text-primary-300 truncate max-w-[175px]">
                            {row.displayName}
                          </div>
                          <div className="text-[10.5px] text-slate-400 truncate max-w-[175px]">
                            {row.employeeCode}
                            {row.siteName
                              ? ` • ${row.siteName}`
                              : row.departmentName
                              ? ` • ${row.departmentName}`
                              : ""}
                          </div>
                        </div>
                        <IconCalendarEvent
                          size={14}
                          className="shrink-0 text-primary-500 opacity-0 transition-opacity group-hover:opacity-100"
                        />
                      </div>
                    </td>

                    {days.map((d) => {
                      const code = row.days?.[d.dd] ?? null;
                      const isToday = d.date === todayIso;
                      return (
                        <td
                          key={d.dd}
                          onClick={(e) => {
                            if (!code) return;
                            e.stopPropagation();
                            setModalState({ employee: row, day: d.day });
                          }}
                          className={`px-0.5 py-1.5 text-center ${
                            isToday ? "bg-primary-50/50 dark:bg-primary-500/10" : ""
                          }`}
                        >
                          {code ? (
                            <span
                              title={`${d.date} — Click for details`}
                              className={`inline-flex h-6 min-w-[24px] items-center justify-center rounded px-1 text-[10.5px] font-bold transition-transform hover:scale-110 ${
                                CELL_STYLES[code] || CELL_STYLES.O
                              }`}
                            >
                              {code}
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-300 dark:text-slate-600">
                              –
                            </span>
                          )}
                        </td>
                      );
                    })}

                    {TOTAL_COLUMNS.map((col, i) => (
                      <td
                        key={col.key}
                        style={{ right: `${(TOTAL_COLUMNS.length - 1 - i) * 38}px` }}
                        className={`sticky z-20 w-[38px] min-w-[38px] max-w-[38px] bg-white px-1 py-1.5 text-center font-bold tabular-nums group-hover:bg-primary-50/60 dark:bg-[#1C2536] dark:group-hover:bg-[#222B3F] ${
                          col.cls
                        } ${
                          i === 0
                            ? "border-l border-slate-200 dark:border-slate-700/70 shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.08)]"
                            : "border-l border-slate-100 dark:border-slate-700/50"
                        }`}
                      >
                        {row.totals?.[col.key] ?? 0}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Row count & pagination footer */}
        {(rows.length > 0 || report?.nextCursor) && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5 text-xs text-slate-500 dark:border-slate-700/60 dark:text-slate-400">
            <span>
              Showing <strong className="text-slate-700 dark:text-slate-200 tabular-nums">{rows.length}</strong>{" "}
              {rows.length === 1 ? "person" : "people"}
              {report?.nextCursor ? " (more available)" : ""}
            </span>
            {report?.nextCursor && (
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="btn btn-outline btn-xs"
              >
                {loadingMore ? "Loading more..." : "Load More"}
              </button>
            )}
          </div>
        )}
      </section>

      {modalState.employee && (
        <EmployeeMonthlyCalendarModal
          key={`${modalState.employee.employeeId}-${month}-${modalState.day ?? "all"}`}
          isOpen
          onClose={() => setModalState({ employee: null, day: null })}
          employee={modalState.employee}
          initialMonth={month}
          initialSelectedDay={modalState.day}
        />
      )}
    </div>
  );
}
