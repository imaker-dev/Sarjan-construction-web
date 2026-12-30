import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Fuel,
  ShieldAlert,
  Truck,
  Users,
  Wrench,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import StatCard from "@components/ui/StatCard";
import StatusBadge from "@components/ui/StatusBadge";
import { ROUTES } from "@constants/routes";
import { formatText } from "@utils/text.utils";
import machineryDashboardApi from "@store/api/machineryDashboard.api";
import QueueCard from "./QueueCard";

const STATUS_COLORS = {
  AVAILABLE: "#10B981",
  IN_USE: "#753CEF",
  HANDED_OVER: "#0EA5E9",
  RESERVED_NOW: "#6366F1",
  LATE_RETURN: "#F43F5E",
  AWAITING_RETURN_CONFIRM: "#F59E0B",
  AWAITING_REQUESTER_REVIEW: "#F59E0B",
  IN_GARAGE: "#64748B",
  UNDER_MAINTENANCE: "#EA580C",
  SAFETY_HOLD: "#DC2626",
  NOT_READY: "#94A3B8",
  UNKNOWN_CONFIGURATION: "#CBD5E1",
  UNAVAILABLE: "#475569",
};

function fmtHoursFromMins(mins) {
  const n = Number(mins || 0);
  if (n <= 0) return "0h";
  const h = Math.floor(n / 60);
  const m = n % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function getPeriodRange(period) {
  const now = new Date();
  const to = now.toISOString();
  const start =
    period === "mtd"
      ? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
      : new Date(now.getTime() - 7 * 86_400_000);
  return { from: start.toISOString(), to };
}

function resolveActionRoute(item) {
  const kind = item?.kind || "";
  if (kind.startsWith("FUEL_")) return ROUTES.MACHINERY.FUEL_RECONCILIATION;
  if (kind.startsWith("INSPECTION_") || kind === "EXTERNAL_EXAM_DUE") {
    return ROUTES.MACHINERY.INSPECTIONS;
  }
  if (kind === "HOLD_RELEASE_PENDING" || kind === "RETURN_TO_SERVICE_PENDING") {
    return ROUTES.MACHINERY.HEALTH;
  }
  if (kind === "REQUEST_REVIEW_PENDING") return ROUTES.MACHINERY.REQUESTS;
  if (
    kind === "LATE_RETURN" ||
    kind === "ADJUSTMENT_DECISION_PENDING" ||
    kind === "MISSING_PRE_WORK_REPORT" ||
    kind === "COMPLETION_REVIEW_PENDING"
  ) {
    return ROUTES.MACHINERY.ALLOCATIONS;
  }
  return ROUTES.MACHINERY.ROOT;
}

export default function MachineryDashboardView({ period = "7d" }) {
  const navigate = useNavigate();
  const [siteId, setSiteId] = useState("");
  const [filters, setFilters] = useState(null);
  const [overview, setOverview] = useState(null);
  const [fleet, setFleet] = useState(null);
  const [bookings, setBookings] = useState(null);
  const [inspections, setInspections] = useState(null);
  const [fuel, setFuel] = useState(null);
  const [operators, setOperators] = useState(null);
  const [actions, setActions] = useState([]);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const range = useMemo(() => getPeriodRange(period), [period]);

  useEffect(() => {
    let active = true;
    machineryDashboardApi
      .getFiltersApi()
      .then((res) => {
        if (!active) return;
        setFilters(res?.data?.data ?? res?.data ?? null);
      })
      .catch(() => {
        // Optional helper
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const scope = siteId ? { siteId } : {};
    const periodScope = { ...scope, from: range.from, to: range.to };

    Promise.resolve().then(() => {
      if (!active) return;
      setLoading(true);
      setError("");
      Promise.allSettled([
        machineryDashboardApi.getOverviewApi(scope),
        machineryDashboardApi.getFleetApi(scope),
        machineryDashboardApi.getBookingsApi(periodScope),
        machineryDashboardApi.getInspectionsApi(scope),
        machineryDashboardApi.getFuelApi(periodScope),
        machineryDashboardApi.getOperatorsApi({ ...periodScope, limit: 10 }),
        machineryDashboardApi.getActionRequiredApi({ ...scope, limit: 8 }),
        machineryDashboardApi.getActivityApi({ ...scope, limit: 8 }),
      ])
        .then((results) => {
          if (!active) return;
          const unwrap = (r) =>
            r.status === "fulfilled" ? (r.value?.data?.data ?? r.value?.data ?? null) : null;

          const ov = unwrap(results[0]);
          if (!ov && results[0].status === "rejected") {
            setError(
              results[0].reason?.response?.data?.error?.message ||
                "Failed to load machinery dashboard.",
            );
          }
          setOverview(ov);
          setFleet(unwrap(results[1]));
          setBookings(unwrap(results[2]));
          setInspections(unwrap(results[3]));
          setFuel(unwrap(results[4]));
          setOperators(unwrap(results[5]));
          setActions(unwrap(results[6])?.items || []);
          setActivity(unwrap(results[7])?.items || []);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    });

    return () => {
      active = false;
    };
  }, [siteId, range.from, range.to]);

  const fleetStatusData = useMemo(() => {
    const map = fleet?.byPrimaryStatus || {};
    return Object.entries(map)
      .filter(([, count]) => Number(count) > 0)
      .map(([status, count]) => ({
        status,
        label: formatText(status),
        count: Number(count),
      }))
      .sort((a, b) => b.count - a.count);
  }, [fleet]);

  if (loading && !overview) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60"
          />
        ))}
      </div>
    );
  }

  const cards = overview?.cards || {};
  const coverage = overview?.coverage || {};
  const sites = Array.isArray(filters?.sites) ? filters.sites : [];

  return (
    <div className="space-y-5">
      {/* Site Filter + Shortcuts */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {sites.length > 0 && (
            <select
              value={siteId}
              onChange={(e) => setSiteId(e.target.value)}
              aria-label="Filter machinery dashboard by site"
              className="form-select form-sm min-w-[210px] rounded-lg border-slate-200 bg-white text-xs font-medium dark:border-slate-700 dark:bg-[#1C2536]"
            >
              <option value="">All Covered Sites ({sites.length})</option>
              {sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} {s.code ? `(${s.code})` : ""}
                </option>
              ))}
            </select>
          )}
          {coverage.closedOut && (
            <StatusBadge label="No coverage for selected filter" tone="amber" size="xs" />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(ROUTES.MACHINERY.REQUESTS)}
            className="btn btn-primary btn-sm"
          >
            Requests
          </button>
          <button
            type="button"
            onClick={() => navigate(ROUTES.MACHINERY.ALLOCATIONS)}
            className="btn btn-outline btn-sm"
          >
            Allocations
          </button>
          <button
            type="button"
            onClick={() => navigate(ROUTES.MACHINERY.INSPECTIONS)}
            className="btn btn-outline btn-sm"
          >
            Inspections
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Headline KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Total Fleet"
          value={cards.machinesTotal ?? 0}
          icon={Truck}
          color="indigo"
        />
        <StatCard
          label="Available Now"
          value={cards.availableNow ?? 0}
          icon={CheckCircle2}
          color="emerald"
        />
        <StatCard
          label="In Use Now"
          value={cards.inUseNow ?? 0}
          icon={Activity}
          color="sky"
        />
        <StatCard
          label="Late Returns"
          value={cards.lateReturns ?? 0}
          icon={Clock}
          color="rose"
        />
        <StatCard
          label="Safety Holds"
          value={cards.safetyHolds ?? 0}
          icon={ShieldAlert}
          color="amber"
        />
        <StatCard
          label="Inspections Overdue"
          value={cards.inspectionsOverdue ?? 0}
          icon={ClipboardCheck}
          color="rose"
        />
      </div>

      {/* Fleet Primary Status Chart + Bookings/Hours */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 dark:border-slate-700/60 dark:bg-[#1C2536]">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-800 dark:text-white">
                Fleet Primary Status
              </h3>
              <p className="text-[11.5px] text-slate-400">
                Mutually exclusive live status ({fleet?.total ?? 0} machines)
              </p>
            </div>
          </div>
          {fleetStatusData.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-xs text-slate-400">
              No machines in your current scope.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={fleetStatusData}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 8, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "#94A3B8" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={130}
                    tick={{ fontSize: 11, fill: "#94A3B8" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 10,
                      border: "1px solid rgba(148,163,184,0.25)",
                      fontSize: 12,
                    }}
                    formatter={(val) => [`${val} machines`, "Count"]}
                  />
                  <Bar dataKey="count" radius={[0, 6, 6, 0]} maxBarSize={20}>
                    {fleetStatusData.map((entry) => (
                      <Cell
                        key={entry.status}
                        fill={STATUS_COLORS[entry.status] || "#753CEF"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Bookings & Work Hours (distinct bases — never conflated) */}
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-800 dark:text-white">
              Bookings &amp; Work Hours
            </h3>
            <p className="text-[11.5px] text-slate-400">
              Booked, recorded, and meter hours shown separately
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-indigo-50/70 p-3 dark:bg-indigo-500/10">
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                Booked Window
              </span>
              <span className="mt-0.5 block text-lg font-bold text-indigo-700 tabular-nums dark:text-indigo-300">
                {fmtHoursFromMins(bookings?.hours?.bookedMinutes)}
              </span>
            </div>
            <div className="rounded-xl bg-emerald-50/70 p-3 dark:bg-emerald-500/10">
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                Recorded Work
              </span>
              <span className="mt-0.5 block text-lg font-bold text-emerald-700 tabular-nums dark:text-emerald-300">
                {fmtHoursFromMins(bookings?.hours?.recordedWorkMinutes)}
              </span>
            </div>
            <div className="rounded-xl bg-amber-50/70 p-3 dark:bg-amber-500/10">
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                Provisional (Running)
              </span>
              <span className="mt-0.5 block text-lg font-bold text-amber-700 tabular-nums dark:text-amber-300">
                {fmtHoursFromMins(bookings?.hours?.provisionalWorkMinutes)}
              </span>
            </div>
            <div className="rounded-xl bg-sky-50/70 p-3 dark:bg-sky-500/10">
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                Engine Hours (Meter)
              </span>
              <span className="mt-0.5 block text-lg font-bold text-sky-700 tabular-nums dark:text-sky-300">
                {Number(bookings?.hours?.engineHours ?? 0).toFixed(1)} hrs
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-700/60 dark:text-slate-300">
            <span>
              Pending review: <strong className="tabular-nums">{bookings?.requests?.currentQueues?.pendingReview ?? 0}</strong>
            </span>
            <span>
              Active jobs: <strong className="tabular-nums">{bookings?.allocations?.activeJobs ?? 0}</strong>
            </span>
            <span>
              Missing pre-work: <strong className="tabular-nums">{bookings?.allocations?.missingPreWorkReports ?? 0}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Fuel + Operators + Inspections (honest restricted states) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Inspections */}
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-white">
              <Wrench size={15} className="text-primary-500" />
              <span>Inspections &amp; Holds</span>
            </h3>
            <button
              type="button"
              onClick={() => navigate(ROUTES.MACHINERY.INSPECTIONS)}
              className="text-[11px] font-semibold text-primary-600 hover:underline dark:text-primary-400"
            >
              View
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-slate-400 block">Open Tasks</span>
              <span className="font-bold tabular-nums">{inspections?.tasks?.open ?? 0}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Overdue</span>
              <span className="font-bold text-rose-600 tabular-nums">{inspections?.tasks?.overdue ?? 0}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Open Defects</span>
              <span className="font-bold tabular-nums">{inspections?.defects?.open ?? 0}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Active Holds</span>
              <span className="font-bold text-amber-600 tabular-nums">{inspections?.safetyHolds?.active ?? 0}</span>
            </div>
          </div>
        </div>

        {/* Operators */}
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-white">
              <Users size={15} className="text-sky-500" />
              <span>Operators</span>
            </h3>
            {operators?.available && (
              <button
                type="button"
                onClick={() => navigate(ROUTES.MACHINERY.OPERATORS)}
                className="text-[11px] font-semibold text-primary-600 hover:underline dark:text-primary-400"
              >
                View
              </button>
            )}
          </div>
          {operators?.available === false ? (
            <p className="py-2 text-xs text-slate-400">
              Restricted: {formatText(operators.reason || "NOT_AUTHORIZED")}
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-slate-400 block">In Scope</span>
                <span className="font-bold tabular-nums">{operators?.summary?.operatorsInScope ?? 0}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Eligible</span>
                <span className="font-bold text-emerald-600 tabular-nums">{operators?.summary?.eligible ?? 0}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Working in Period</span>
                <span className="font-bold tabular-nums">{operators?.summary?.workingInPeriod ?? 0}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Site Suspended</span>
                <span className="font-bold text-rose-600 tabular-nums">{operators?.summary?.siteSuspended ?? 0}</span>
              </div>
            </div>
          )}
        </div>

        {/* Fuel */}
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-white">
              <Fuel size={15} className="text-amber-500" />
              <span>Fuel Ledger</span>
            </h3>
            {fuel?.available && (
              <button
                type="button"
                onClick={() => navigate(ROUTES.MACHINERY.FUEL_STORAGES)}
                className="text-[11px] font-semibold text-primary-600 hover:underline dark:text-primary-400"
              >
                View
              </button>
            )}
          </div>
          {fuel?.available === false ? (
            <p className="py-2 text-xs text-slate-400">
              Restricted: {formatText(fuel.reason || "NOT_AUTHORIZED")}
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-slate-400 block">Available Stock</span>
                <span className="font-bold tabular-nums">{Number(fuel?.stock?.postedLitres ?? 0).toFixed(1)} L</span>
              </div>
              <div>
                <span className="text-slate-400 block">In Transit</span>
                <span className="font-bold text-sky-600 tabular-nums">{Number(fuel?.inTransit?.litres ?? 0).toFixed(1)} L</span>
              </div>
              <div>
                <span className="text-slate-400 block">Low Stock Storages</span>
                <span className="font-bold text-amber-600 tabular-nums">{fuel?.stock?.lowStock ?? 0}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Open Recon Cases</span>
                <span className="font-bold text-rose-600 tabular-nums">{fuel?.reconciliation?.openCases ?? 0}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Action Required + Recent Activity */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <QueueCard
          title="Action Required"
          count={actions.length}
          items={actions}
          emptyText="No urgent machinery actions pending."
          renderItem={(item) => (
            <button
              type="button"
              onClick={() => navigate(resolveActionRoute(item))}
              className="flex w-full items-center justify-between gap-2 text-left"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-800 dark:text-slate-100">
                  {item.label || formatText(item.kind)}
                </p>
                <p className="truncate text-[11px] text-slate-400">
                  {formatText(item.kind)}
                </p>
              </div>
              <StatusBadge
                label={item.severity || "MEDIUM"}
                tone={
                  item.severity === "HIGH"
                    ? "rose"
                    : item.severity === "LOW"
                      ? "slate"
                      : "amber"
                }
                size="xs"
              />
            </button>
          )}
        />

        <QueueCard
          title="Recent Machinery Activity"
          count={activity.length}
          items={activity}
          emptyText="No recent machinery events."
          renderItem={(ev) => (
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-800 dark:text-slate-100">
                  {ev.label || formatText(ev.action || ev.kind)}
                </p>
                <p className="truncate text-[11px] text-slate-400">
                  {formatText(ev.kind)} • {ev.occurredAt ? new Date(ev.occurredAt).toLocaleString("en-IN") : ""}
                </p>
              </div>
              <AlertTriangle size={13} className="mt-0.5 shrink-0 text-slate-300" />
            </div>
          )}
        />
      </div>
    </div>
  );
}
