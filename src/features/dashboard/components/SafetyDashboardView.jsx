import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertOctagon,
  AlertTriangle,
  ClipboardCheck,
  FileWarning,
  ShieldCheck,
  Users,
  Wrench,
} from "lucide-react";
import StatCard from "@components/ui/StatCard";
import StatusBadge from "@components/ui/StatusBadge";
import { ROUTES } from "@constants/routes";
import { formatText } from "@utils/text.utils";
import safetyDashboardApi from "@store/api/safetyDashboard.api";
import QueueCard from "./QueueCard";

function getPeriodRange(period) {
  const now = new Date();
  const to = now.toISOString();
  const start =
    period === "mtd"
      ? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
      : new Date(now.getTime() - 7 * 86_400_000);
  return { from: start.toISOString(), to };
}

function readCardValue(card) {
  if (!card || card.available === false) return null;
  if (typeof card === "number") return card;
  if (typeof card.value === "number") return card.value;
  if (typeof card.count === "number") return card.count;
  return null;
}

function RestrictedNote({ reason }) {
  return (
    <p className="py-2 text-xs text-slate-400">
      Restricted: {formatText(reason || "NOT_AUTHORIZED")}
    </p>
  );
}

export default function SafetyDashboardView({ period = "7d" }) {
  const navigate = useNavigate();
  const [siteId, setSiteId] = useState("");
  const [filterOptions, setFilterOptions] = useState(null);
  const [overview, setOverview] = useState(null);
  const [hazards, setHazards] = useState(null);
  const [tvt, setTvt] = useState(null);
  const [records, setRecords] = useState(null);
  const [documents, setDocuments] = useState(null);
  const [inspections, setInspections] = useState(null);
  const [labour, setLabour] = useState(null);
  const [workforce, setWorkforce] = useState(null);
  const [actions, setActions] = useState([]);
  const [activity, setActivity] = useState([]);
  const [upcoming, setUpcoming] = useState(null);
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const range = useMemo(() => getPeriodRange(period), [period]);

  useEffect(() => {
    let active = true;
    safetyDashboardApi
      .getFilterOptionsApi()
      .then((res) => {
        if (!active) return;
        setFilterOptions(res?.data?.data ?? res?.data ?? null);
      })
      .catch(() => {
        // Optional helper; overview still enforces scope server-side.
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
        safetyDashboardApi.getOverviewApi(scope),
        safetyDashboardApi.getHazardsApi(periodScope),
        safetyDashboardApi.getTvtApi(scope),
        safetyDashboardApi.getRecordsApi(periodScope),
        safetyDashboardApi.getDocumentsApi(scope),
        safetyDashboardApi.getInspectionsApi(scope),
        safetyDashboardApi.getLabourApi(periodScope),
        safetyDashboardApi.getWorkforceApi(scope),
        safetyDashboardApi.getActionsApi({ ...scope, limit: 8 }),
        safetyDashboardApi.getActivityApi({ ...scope, limit: 8 }),
        safetyDashboardApi.getUpcomingApi({
          ...scope,
          dueWithinDays: 7,
          ...(overdueOnly ? { overdueOnly: "true" } : {}),
        }),
      ])
        .then((results) => {
          if (!active) return;
          const unwrap = (r) =>
            r.status === "fulfilled"
              ? (r.value?.data?.data ?? r.value?.data ?? null)
              : null;

          const ov = unwrap(results[0]);
          if (!ov && results[0].status === "rejected") {
            setError(
              results[0].reason?.response?.data?.error?.message ||
                "Failed to load safety dashboard.",
            );
          }
          setOverview(ov);
          setHazards(unwrap(results[1]));
          setTvt(unwrap(results[2]));
          setRecords(unwrap(results[3]));
          setDocuments(unwrap(results[4]));
          setInspections(unwrap(results[5]));
          setLabour(unwrap(results[6]));
          setWorkforce(unwrap(results[7]));
          setActions(unwrap(results[8])?.items || []);
          setActivity(unwrap(results[9])?.items || []);
          setUpcoming(unwrap(results[10]));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    });

    return () => {
      active = false;
    };
  }, [siteId, range.from, range.to, overdueOnly]);

  if (loading && !overview) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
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
  const sites = Array.isArray(filterOptions?.sites) ? filterOptions.sites : [];

  const openHazardsVal = readCardValue(cards.hazardsOpen);
  const criticalHazardsVal = readCardValue(cards.hazardsCriticalOpen);
  const capaOverdueVal = readCardValue(cards.capaOverdue);
  const recordsPendingVal = readCardValue(cards.recordsPendingReview);
  const docsPendingVal = readCardValue(cards.documentsPendingVerification);
  const safetyInspectionsVal = readCardValue(cards.safetyInspectionsOpen);

  return (
    <div className="space-y-5">
      {/* Site Filter + Shortcuts */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {sites.length > 0 && (
            <select
              value={siteId}
              onChange={(e) => setSiteId(e.target.value)}
              aria-label="Filter safety dashboard by site"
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
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(ROUTES.SAFETY.HAZARDS)}
            className="btn btn-primary btn-sm"
          >
            Hazards &amp; CAPA
          </button>
          <button
            type="button"
            onClick={() => navigate(ROUTES.TVT.ROOT)}
            className="btn btn-outline btn-sm"
          >
            TBT Sessions
          </button>
          <button
            type="button"
            onClick={() => navigate(ROUTES.LABOUR.ROOT)}
            className="btn btn-outline btn-sm"
          >
            Labour Directory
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
          label="Open Hazards"
          value={openHazardsVal ?? "—"}
          icon={AlertTriangle}
          color="amber"
        />
        <StatCard
          label="High / Critical Open"
          value={criticalHazardsVal ?? "—"}
          icon={AlertOctagon}
          color="rose"
        />
        <StatCard
          label="CAPA Overdue"
          value={capaOverdueVal ?? "—"}
          icon={FileWarning}
          color="rose"
        />
        <StatCard
          label="Records Pending Review"
          value={recordsPendingVal ?? "—"}
          icon={ClipboardCheck}
          color="indigo"
        />
        <StatCard
          label="Docs Pending Verify"
          value={docsPendingVal ?? "—"}
          icon={ShieldCheck}
          color="sky"
        />
        <StatCard
          label="Open Inspections"
          value={safetyInspectionsVal ?? "—"}
          icon={Wrench}
          color="emerald"
        />
      </div>

      {/* Section Cards (honest restricted states) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* TBT Today */}
        <div className="space-y-2.5 rounded-xl border border-slate-200/80 bg-white p-4 dark:border-slate-700/60 dark:bg-[#1C2536]">
          <div className="flex items-center justify-between">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-white">
              <ShieldCheck size={15} className="text-emerald-500" />
              <span>TBT Today</span>
            </h3>
            <button
              type="button"
              onClick={() => navigate(ROUTES.TVT.ROOT)}
              className="text-[11px] font-semibold text-primary-600 hover:underline dark:text-primary-400"
            >
              View
            </button>
          </div>
          {tvt?.available === false ? (
            <RestrictedNote reason={tvt.reason} />
          ) : (
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="block text-slate-400">Expected</span>
                <span className="font-bold tabular-nums">
                  {tvt?.roster?.uniqueExpectedPersons ?? 0}
                </span>
              </div>
              <div>
                <span className="block text-slate-400">Present</span>
                <span className="font-bold text-emerald-600 tabular-nums">
                  {tvt?.roster?.uniquePresentPersons ?? 0}
                </span>
              </div>
              <div>
                <span className="block text-slate-400">Walk-ins</span>
                <span className="font-bold text-sky-600 tabular-nums">
                  {tvt?.roster?.uniqueWalkInPersons ?? 0}
                </span>
              </div>
              <div>
                <span className="block text-slate-400">Attendance Rate</span>
                <span className="font-bold tabular-nums">
                  {typeof tvt?.attendanceRate?.rate === "number"
                    ? `${Math.round(tvt.attendanceRate.rate * 100)}%`
                    : typeof tvt?.attendanceRate === "number"
                      ? `${Math.round(tvt.attendanceRate * 100)}%`
                      : "—"}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Workforce & Labour */}
        <div className="space-y-2.5 rounded-xl border border-slate-200/80 bg-white p-4 dark:border-slate-700/60 dark:bg-[#1C2536]">
          <div className="flex items-center justify-between">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-white">
              <Users size={15} className="text-sky-500" />
              <span>Workforce &amp; Labour</span>
            </h3>
            <button
              type="button"
              onClick={() => navigate(ROUTES.LABOUR.ROOT)}
              className="text-[11px] font-semibold text-primary-600 hover:underline dark:text-primary-400"
            >
              View
            </button>
          </div>
          {labour?.available === false ? (
            <RestrictedNote reason={labour.reason} />
          ) : (
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="block text-slate-400">Registered Labour</span>
                <span className="font-bold tabular-nums">
                  {labour?.totals?.registeredLabour ?? 0}
                </span>
              </div>
              <div>
                <span className="block text-slate-400">Onboarding Pending</span>
                <span className="font-bold text-amber-600 tabular-nums">
                  {labour?.totals?.onboardingPending ?? 0}
                </span>
              </div>
              <div>
                <span className="block text-slate-400">Clocked In (Safety)</span>
                <span className="font-bold text-emerald-600 tabular-nums">
                  {workforce?.attendance?.clockedIn ?? 0}
                </span>
              </div>
              <div>
                <span className="block text-slate-400">Pending Leaves</span>
                <span className="font-bold tabular-nums">
                  {workforce?.leave?.pendingRequests?.available === false
                    ? "—"
                    : (workforce?.leave?.pendingRequests?.count ??
                      workforce?.leave?.pendingRequests ??
                      0)}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Inspections, Records & Documents */}
        <div className="space-y-2.5 rounded-xl border border-slate-200/80 bg-white p-4 dark:border-slate-700/60 dark:bg-[#1C2536]">
          <div className="flex items-center justify-between">
            <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-white">
              <ClipboardCheck size={15} className="text-primary-500" />
              <span>Compliance &amp; Holds</span>
            </h3>
            <button
              type="button"
              onClick={() => navigate(ROUTES.SAFETY.HAZARDS)}
              className="text-[11px] font-semibold text-primary-600 hover:underline dark:text-primary-400"
            >
              View
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="block text-slate-400">Missing Daily Records</span>
              <span className="font-bold text-rose-600 tabular-nums">
                {records?.available === false ? "—" : (records?.records?.missing ?? 0)}
              </span>
            </div>
            <div>
              <span className="block text-slate-400">Docs Expiring Soon</span>
              <span className="font-bold text-amber-600 tabular-nums">
                {documents?.available === false
                  ? "—"
                  : (documents?.expiringSoon ?? documents?.summary?.expiringSoon ?? 0)}
              </span>
            </div>
            <div>
              <span className="block text-slate-400">Machine Tasks Due</span>
              <span className="font-bold tabular-nums">
                {inspections?.machineryTasks?.available === false
                  ? "—"
                  : (inspections?.machineryTasks?.dueToday ?? 0)}
              </span>
            </div>
            <div>
              <span className="block text-slate-400">Machine Safety Holds</span>
              <span className="font-bold text-rose-600 tabular-nums">
                {inspections?.machineSafetyHolds?.available === false
                  ? "—"
                  : (inspections?.machineSafetyHolds?.count ?? 0)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Hazards Breakdown Summary (when authorized) */}
      {hazards && hazards.available !== false && (
        <div className="flex flex-wrap items-center gap-6 rounded-xl border border-slate-200/80 bg-white px-5 py-3 text-xs text-slate-600 dark:border-slate-700/60 dark:bg-[#1C2536] dark:text-slate-300">
          <span>
            Open Hazards:{" "}
            <strong className="tabular-nums text-slate-900 dark:text-white">
              {openHazardsVal ?? hazards?.totals?.open ?? 0}
            </strong>
          </span>
          {hazards?.correctiveActions?.available !== false && (
            <span>
              Overdue CAPAs:{" "}
              <strong className="tabular-nums text-rose-600 dark:text-rose-400">
                {capaOverdueVal ?? hazards?.correctiveActions?.overdue ?? 0}
              </strong>
            </span>
          )}
          {hazards?.incidents?.available !== false && (
            <span>
              Incidents in Period:{" "}
              <strong className="tabular-nums text-slate-900 dark:text-white">
                {hazards?.incidents?.inPeriod ?? hazards?.incidents?.total ?? 0}
              </strong>
            </span>
          )}
        </div>
      )}

      {/* Upcoming Schedule + Action Queue + Recent Safety Activity */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <QueueCard
          title="Upcoming (7 Days)"
          count={upcoming?.totals?.items ?? 0}
          items={(upcoming?.items || []).slice(0, 8)}
          emptyText={
            overdueOnly
              ? "No overdue scheduled items."
              : "Nothing scheduled in the next 7 days."
          }
          headerExtra={
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <input
                type="checkbox"
                checked={overdueOnly}
                onChange={(e) => setOverdueOnly(e.target.checked)}
                className="form-checkbox h-3.5 w-3.5"
              />
              Overdue only
              {upcoming?.totals?.overdue > 0 && (
                <span className="font-semibold text-rose-600 dark:text-rose-400">
                  ({upcoming.totals.overdue})
                </span>
              )}
            </label>
          }
          renderItem={(item) => {
            const targetRoute =
              item.type === "TVT_SESSION"
                ? ROUTES.TVT.ROOT
                : item.type === "MACHINE_INSPECTION_TASK"
                  ? ROUTES.MACHINERY.INSPECTIONS
                  : item.type === "DOCUMENT_EXPIRY"
                    ? ROUTES.EMPLOYEES.DOCUMENTS
                    : ROUTES.SAFETY.HAZARDS;
            const dueLabel = item.at
              ? new Date(item.at).toLocaleString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : item.businessDate || "";
            return (
              <button
                type="button"
                onClick={() => navigate(targetRoute)}
                className="flex w-full items-center justify-between gap-2 text-left"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-800 dark:text-slate-100">
                    {item.title || formatText(item.type || "ITEM")}
                  </p>
                  <p className="truncate text-[11px] text-slate-400">
                    {formatText(item.type || "Item")}
                    {dueLabel ? ` • ${dueLabel}` : ""}
                  </p>
                </div>
                <StatusBadge
                  label={item.overdue ? "OVERDUE" : item.status || "DUE"}
                  tone={item.overdue ? "rose" : "amber"}
                  size="xs"
                />
              </button>
            );
          }}
        />

        <QueueCard
          title="My Safety Actions"
          count={actions.length}
          items={actions}
          emptyText="No urgent safety actions pending."
          renderItem={(item) => (
            <button
              type="button"
              onClick={() => navigate(ROUTES.SAFETY.HAZARDS)}
              className="flex w-full items-center justify-between gap-2 text-left"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-800 dark:text-slate-100">
                  {item.label || item.title || formatText(item.type || item.kind || "ACTION")}
                </p>
                <p className="truncate text-[11px] text-slate-400">
                  {formatText(item.type || item.kind || "Action")}
                </p>
              </div>
              <StatusBadge
                label={item.severity || item.priority || "OPEN"}
                tone={
                  item.severity === "CRITICAL" || item.severity === "HIGH"
                    ? "rose"
                    : "amber"
                }
                size="xs"
              />
            </button>
          )}
        />

        <QueueCard
          title="Recent Safety Activity"
          count={activity.length}
          items={activity}
          emptyText="No recent safety events."
          renderItem={(ev) => (
            <div className="min-w-0">
              <p className="truncate font-semibold text-slate-800 dark:text-slate-100">
                {ev.label || formatText(ev.type || ev.action || "EVENT")}
              </p>
              <p className="truncate text-[11px] text-slate-400">
                {formatText(ev.type || "Event")}
                {ev.at ? ` • ${new Date(ev.at).toLocaleString("en-IN")}` : ""}
              </p>
            </div>
          )}
        />
      </div>
    </div>
  );
}
