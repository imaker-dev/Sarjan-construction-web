import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  IconArrowLeft,
  IconCalendarEvent,
  IconEye,
  IconUsers,
} from "@tabler/icons-react";
import { toast } from "sonner";
import Avatar from "@components/ui/Avatar";
import DataTable from "@components/ui/DataTable";
import ListFilterBar from "@components/ui/ListFilterBar";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import RefreshButton from "@components/ui/RefreshButton";
import StatusBadge from "@components/ui/StatusBadge";
import { ROUTES } from "@constants/routes";
import { useQueryParams } from "@hooks/useQueryParams";
import safetyRecordsApi from "@store/api/safetyRecords.api";
import { listEmployees } from "@store/slices/employee.slice";
import { listSites } from "@store/slices/site.slice";
import { extractList } from "@utils/api.utils";
import { formatDate } from "@utils/date.utils";
import { extractApiError } from "@utils/error.handlers";
import { formatText } from "@utils/text.utils";

const STATUS_STYLE = {
  DRAFT: { label: "Draft", tone: "slate", dot: "bg-slate-400 dark:bg-slate-500" },
  SUBMITTED: { label: "Submitted", tone: "amber", dot: "bg-amber-500" },
  UNDER_REVIEW: { label: "Under Review", tone: "indigo", dot: "bg-indigo-500" },
  RETURNED: { label: "Returned", tone: "rose", dot: "bg-rose-500" },
  ACCEPTED: { label: "Accepted", tone: "emerald", dot: "bg-emerald-500" },
};

const STATUS_ORDER = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "ACCEPTED",
  "RETURNED",
  "DRAFT",
];

function getSubmitterKey(r) {
  return (
    r?.submittedByEmployeeId ||
    r?.submittedByPrincipalId ||
    r?.createdByPrincipalId ||
    r?.id ||
    "unknown"
  );
}

export default function SafetyRecordsDayPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { get } = useQueryParams();

  const dateParam = get("date") || "";
  const initialSiteId = get("siteId") || "";
  const initialStatus = get("status") || "ALL";

  const { sitesData } = useSelector((state) => state.site);
  const { employeesData } = useSelector((state) => state.employee);
  const sites = useMemo(() => extractList(sitesData), [sitesData]);
  const employees = useMemo(() => extractList(employeesData), [employeesData]);

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [siteFilter, setSiteFilter] = useState(initialSiteId);

  useEffect(() => {
    if (sites.length === 0) dispatch(listSites());
    if (employees.length === 0) dispatch(listEmployees({ status: "ACTIVE" }));
  }, [dispatch, sites.length, employees.length]);

  const loadDayRecords = useCallback(async () => {
    if (!dateParam || !/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) return;
    setLoading(true);
    try {
      const res = await safetyRecordsApi.listRecordsApi({
        limit: 100,
        workDate: dateParam,
        ...(siteFilter ? { siteId: siteFilter } : {}),
        ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
      });
      const payload = res?.data?.data ?? res?.data;
      const items = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.items)
          ? payload.items
          : Array.isArray(payload?.records)
            ? payload.records
            : [];
      setRecords(items);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to load daily safety reports"));
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, [dateParam, siteFilter, statusFilter]);

  useEffect(() => {
    Promise.resolve().then(() => {
      loadDayRecords();
    });
  }, [loadDayRecords]);

  const employeeMaps = useMemo(() => {
    const byId = new Map();
    const byPrincipal = new Map();
    for (const emp of employees) {
      if (emp?.id) byId.set(emp.id, emp);
      if (emp?.principalId) byPrincipal.set(emp.principalId, emp);
      if (emp?.userId) byPrincipal.set(emp.userId, emp);
    }
    return { byId, byPrincipal };
  }, [employees]);

  const siteById = useMemo(() => {
    const map = new Map();
    for (const s of sites) {
      if (s?.id) map.set(s.id, s);
    }
    return map;
  }, [sites]);

  const resolveSubmitter = useCallback(
    (r) => {
      const emp =
        (r.submittedByEmployeeId &&
          employeeMaps.byId.get(r.submittedByEmployeeId)) ||
        (r.submittedByPrincipalId &&
          employeeMaps.byPrincipal.get(r.submittedByPrincipalId)) ||
        null;
      if (emp) {
        return {
          name: emp.displayName || emp.name || "User",
          code: emp.employeeCode || emp.designation || null,
          photoUrl: emp.photoUrl || undefined,
        };
      }
      const fallbackId = r.submittedByEmployeeId || r.submittedByPrincipalId;
      return {
        name:
          r.submittedByName ||
          (fallbackId
            ? `User ${String(fallbackId).slice(0, 6)}`
            : "Unknown user"),
        code: null,
        photoUrl: undefined,
      };
    },
    [employeeMaps],
  );

  const uniqueUserCount = useMemo(
    () => new Set(records.map(getSubmitterKey)).size,
    [records],
  );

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

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) => {
      const sub = resolveSubmitter(r);
      const siteName = siteById.get(r.siteId)?.name || "";
      return `${sub.name} ${sub.code || ""} ${r.code || ""} ${r.recordTypeName || ""} ${siteName} ${r.workActivity || ""} ${r.zone || ""} ${r.floor || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [records, search, resolveSubmitter, siteById]);

  const siteOptions = useMemo(
    () => [
      { label: "All Sites", value: "" },
      ...sites.map((s) => ({
        label: s.code ? `${s.name} (${s.code})` : s.name || s.id,
        value: s.id,
      })),
    ],
    [sites],
  );

  const openReport = useCallback(
    (row) => {
      if (!row?.id) return;
      navigate(`${ROUTES.SAFETY.RECORD_DETAILS}?recordId=${row.id}`, {
        state: {
          record: row,
          backTo: `${ROUTES.SAFETY.RECORD_DAY}?date=${dateParam}${siteFilter ? `&siteId=${siteFilter}` : ""}`,
          backLabel: `Back to ${formatDate(dateParam)}`,
        },
      });
    },
    [navigate, dateParam, siteFilter],
  );

  const columns = useMemo(
    () => [
      {
        key: "submitter",
        header: "Submitted By",
        render: (r) => {
          const sub = resolveSubmitter(r);
          return (
            <div className="flex items-center gap-3">
              <Avatar src={sub.photoUrl} name={sub.name} size={36} />
              <div className="min-w-0 leading-tight">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="truncate text-[13px] font-semibold text-slate-800 dark:text-slate-100">
                    {sub.name}
                  </span>
                  {sub.code && (
                    <span className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                      {sub.code}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-indigo-600 dark:text-indigo-400">
                  {r.code || r.id?.slice(0, 8)}
                </div>
              </div>
            </div>
          );
        },
      },
      {
        key: "typeAndSite",
        header: "Report Type / Site",
        render: (r) => {
          const siteName = siteById.get(r.siteId)?.name;
          return (
            <div className="leading-tight">
              <div className="text-xs font-medium text-slate-800 dark:text-slate-100">
                {r.recordTypeName || r.recordType?.name || "Safety Report"}
              </div>
              {siteName && (
                <div className="mt-0.5 text-[11.5px] text-slate-500 dark:text-slate-400">
                  {siteName}
                </div>
              )}
            </div>
          );
        },
      },
      {
        key: "activity",
        header: "Activity / Area",
        render: (r) => {
          const parts = [r.workActivity, r.zone, r.floor].filter(Boolean);
          return (
            <span className="text-xs text-slate-600 dark:text-slate-300">
              {parts.length > 0 ? parts.join(" · ") : "—"}
            </span>
          );
        },
      },
      {
        key: "submittedAt",
        header: "Time",
        className: "whitespace-nowrap",
        render: (r) => {
          const ts = r.submittedAt || r.createdAt;
          return (
            <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {ts ? formatDate(ts, "time") : "—"}
            </span>
          );
        },
      },
      {
        key: "status",
        header: "Status",
        className: "whitespace-nowrap",
        render: (r) => {
          const meta = STATUS_STYLE[r.status] || STATUS_STYLE.DRAFT;
          return (
            <StatusBadge
              label={formatText(r.status || "DRAFT")}
              tone={meta.tone}
              size="xs"
            />
          );
        },
      },
    ],
    [resolveSubmitter, siteById],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate(ROUTES.SAFETY.RECORDS)}
          className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
        >
          <IconArrowLeft size={15} />
          <span>Back to Safety Reports</span>
        </button>

        <RefreshButton
          loading={loading}
          onClick={loadDayRecords}
          className="h-9 w-9 inline-flex items-center justify-center border border-slate-200 dark:border-slate-700/60"
        />
      </div>

      <PageHeaderBanner
        title={
          dateParam ? `Safety Reports — ${formatDate(dateParam)}` : "Daily Safety Reports"
        }
        description={`${records.length} report${records.length === 1 ? "" : "s"} submitted by ${uniqueUserCount} user${uniqueUserCount === 1 ? "" : "s"}`}
      />

      {!dateParam || !/^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-700 dark:text-rose-300">
          Invalid or missing date. Return to Safety Reports and select a date from the calendar.
        </div>
      ) : (
        <>
          {/* Compact Status Summary Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-700 dark:text-indigo-300">
              <IconUsers size={13} />
              <span>
                {uniqueUserCount} {uniqueUserCount === 1 ? "user" : "users"}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setStatusFilter("ALL")}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                statusFilter === "ALL"
                  ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300"
              }`}
            >
              <span>All</span>
              <span className="tabular-nums font-semibold">
                {statusCounts.ALL}
              </span>
            </button>
            {STATUS_ORDER.map((k) => {
              const meta = STATUS_STYLE[k];
              const isActive = statusFilter === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setStatusFilter(isActive ? "ALL" : k)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                    isActive
                      ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300"
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
                  <span>{meta.label}</span>
                  <span className="tabular-nums font-semibold">
                    {statusCounts[k]}
                  </span>
                </button>
              );
            })}
          </div>

          <ListFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search user, employee code, site, or activity..."
            filters={[
              {
                key: "siteId",
                value: siteFilter,
                onChange: setSiteFilter,
                options: siteOptions,
              },
            ]}
            onClear={() => {
              setSearch("");
              setStatusFilter("ALL");
              setSiteFilter("");
            }}
            resultCount={filteredRecords.length}
            totalCount={records.length}
          />

          <DataTable
            columns={columns}
            data={filteredRecords}
            loading={loading}
            actions={[
              {
                label: "View / Review",
                icon: IconEye,
                onClick: openReport,
              },
            ]}
            empty={{
              icon: IconCalendarEvent,
              title: "No safety reports for this date",
              description:
                "Reports submitted by site users for this work date will appear here.",
            }}
          />
        </>
      )}
    </div>
  );
}
