import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  Edit,
  Eye,
  Play,
  Plus,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import DataTable from "@components/ui/DataTable";
import EntityLink from "@components/ui/EntityLink";
import ListFilterBar from "@components/ui/ListFilterBar";
import ModalBasic from "@components/ui/ModalBasic";
import StatusBadge from "@components/ui/StatusBadge";
import { InputField } from "@components/fields/InputField";
import { ROUTES } from "@constants/routes";
import { ROLES } from "@constants/roles";
import { useAccess } from "@hooks/useAccess";
import {
  cancelTvtScheduledSession,
  closeTvtScheduledSession,
  createTvtScheduledSession,
  listTvtSessions,
  startTvtScheduledSession,
  updateTvtScheduledSession,
} from "@store/slices/tvt.slice";
import { listSites } from "@store/slices/site.slice";
import { extractList } from "@utils/api.utils";
import { formatDate, getTodayIsoDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";
import { handleResponse } from "@utils/async.utils";
import TvtSessionModal from "./TvtSessionModal";

const METHOD_LABELS = {
  BOTH: "QR + Manual",
  QR: "QR Scan Only",
  MANUAL: "Manual Checklist",
};

function addDaysIso(isoDate, days) {
  const d = new Date(`${isoDate}T00:00:00`);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const STATUS_TONE = {
  SCHEDULED: "indigo",
  OPEN: "emerald",
  CLOSED: "slate",
  CANCELLED: "rose",
};

export default function TvtSessionsPanel({
  siteId = null,
  canManage = false,
  canConduct = false,
}) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { roles } = useAccess();
  const isCompanyWide = roles.some(
    (r) => r === ROLES.COMPANY_OWNER || r === ROLES.HO_ADMIN,
  );
  const {
    sessions,
    sessionsNextCursor,
    isListingSessions,
    isSavingSession,
    isTransitioningSession,
  } = useSelector((state) => state.tvt);
  const { sitesData } = useSelector((state) => state.site);
  const sites = useMemo(() => extractList(sitesData), [sitesData]);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [siteFilter, setSiteFilter] = useState("ALL");
  const [dateRangePreset, setDateRangePreset] = useState("ALL");
  const [modalState, setModalState] = useState({ open: false, session: null });
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState("");

  const effectiveSiteId =
    siteId ||
    (siteFilter !== "ALL"
      ? siteFilter
      : !isCompanyWide && sites[0]?.id
        ? sites[0].id
        : null);

  const fetchSessions = useCallback(
    ({ cursor = null, append = false } = {}) => {
      if (!isCompanyWide && !effectiveSiteId) return;
      const today = getTodayIsoDate();
      const dateParams =
        dateRangePreset === "TODAY"
          ? { dateFrom: today, dateTo: today }
          : dateRangePreset === "UPCOMING"
            ? { dateFrom: today, dateTo: addDaysIso(today, 7) }
            : {};

      const params = {
        limit: 50,
        ...(effectiveSiteId ? { siteId: effectiveSiteId } : {}),
        ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
        ...dateParams,
        ...(cursor ? { cursor } : {}),
        append,
      };
      dispatch(listTvtSessions(params));
    },
    [dispatch, isCompanyWide, effectiveSiteId, statusFilter, dateRangePreset],
  );

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  useEffect(() => {
    if (sites.length === 0) dispatch(listSites());
  }, [dispatch, sites.length]);

  const siteById = useMemo(() => {
    const map = new Map();
    for (const s of sites) {
      if (s?.id) map.set(s.id, s);
    }
    return map;
  }, [sites]);

  const statusOptions = useMemo(() => {
    const counts = new Map();
    for (const s of sessions) {
      counts.set(s.status, (counts.get(s.status) || 0) + 1);
    }
    return [
      { value: "ALL", label: "All", count: sessions.length },
      {
        value: "SCHEDULED",
        label: "Scheduled",
        count: counts.get("SCHEDULED") || 0,
      },
      { value: "OPEN", label: "Open", count: counts.get("OPEN") || 0 },
      { value: "CLOSED", label: "Closed", count: counts.get("CLOSED") || 0 },
      {
        value: "CANCELLED",
        label: "Cancelled",
        count: counts.get("CANCELLED") || 0,
      },
    ];
  }, [sessions]);

  const siteFilterOptions = useMemo(
    () => [
      { value: "ALL", label: "All Sites" },
      ...sites.map((s) => ({
        value: s.id,
        label: s.code ? `${s.name} (${s.code})` : s.name,
      })),
    ],
    [sites],
  );

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter((s) => {
      const siteName = s.site?.name || siteById.get(s.siteId)?.name || "";
      return [s.title, s.topic, s.trainerName, s.meetingPoint, siteName]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [sessions, searchTerm, siteById]);

  const handleModalSubmit = async (values) => {
    if (modalState.session?.id) {
      await handleResponse(
        dispatch(
          updateTvtScheduledSession({ id: modalState.session.id, values }),
        ),
        () => {
          setModalState({ open: false, session: null });
          fetchSessions();
        },
      );
    } else {
      await handleResponse(dispatch(createTvtScheduledSession(values)), () => {
        setModalState({ open: false, session: null });
        fetchSessions();
      });
    }
  };

  const handleStart = useCallback(
    async (row) => {
      await handleResponse(
        dispatch(
          startTvtScheduledSession({
            id: row.id,
            values: { expectedVersion: row.version ?? 0 },
          }),
        ),
        () => fetchSessions(),
      );
    },
    [dispatch, fetchSessions],
  );

  const handleCloseSession = useCallback(
    async (row) => {
      await handleResponse(
        dispatch(
          closeTvtScheduledSession({
            id: row.id,
            values: { expectedVersion: row.version ?? 0 },
          }),
        ),
        () => fetchSessions(),
      );
    },
    [dispatch, fetchSessions],
  );

  const handleCancelSubmit = async (e) => {
    e.preventDefault();
    if (!cancelTarget || !cancelReason.trim()) return;
    await handleResponse(
      dispatch(
        cancelTvtScheduledSession({
          id: cancelTarget.id,
          values: {
            reason: cancelReason.trim(),
            expectedVersion: cancelTarget.version ?? 0,
          },
        }),
      ),
      () => {
        setCancelTarget(null);
        setCancelReason("");
        fetchSessions();
      },
    );
  };

  const columns = useMemo(
    () => [
      {
        key: "title",
        header: "Session",
        render: (s) => (
          <div className="leading-tight">
            <div className="flex flex-wrap items-center gap-2">
              <EntityLink
                type="tvtSession"
                id={s.id}
                className="text-[13.5px] font-semibold text-slate-800 dark:text-slate-100"
              >
                {s.title}
              </EntityLink>
              {s.scheduleId && (
                <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
                  Daily Schedule
                </span>
              )}
            </div>
            {(s.topic || s.trainerName) && (
              <div className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
                {[s.topic, s.trainerName].filter(Boolean).join(" · ")}
              </div>
            )}
          </div>
        ),
      },
      ...(!siteId
        ? [
            {
              key: "siteId",
              header: "Site",
              render: (s) => (
                <EntityLink type="site" id={s.siteId}>
                  {s.site?.name || siteById.get(s.siteId)?.name || s.siteId || "—"}
                </EntityLink>
              ),
            },
          ]
        : []),
      {
        key: "scheduledStartAt",
        header: "Window",
        render: (s) => (
          <div className="text-xs tabular-nums">
            <div className="font-medium text-slate-800 dark:text-slate-100">
              {s.scheduledStartAt
                ? formatDate(s.scheduledStartAt)
                : s.localDate
                  ? formatDate(s.localDate)
                  : "—"}
            </div>
            <div className="text-slate-400">
              {s.scheduledStartAt
                ? `${formatDate(s.scheduledStartAt, "shortTime")} – ${
                    s.scheduledEndAt
                      ? formatDate(s.scheduledEndAt, "shortTime")
                      : ""
                  }`
                : `${s.startTime || ""} – ${s.endTime || ""}`}
            </div>
          </div>
        ),
      },
      {
        key: "attendanceMethod",
        header: "Method",
        render: (s) => (
          <span className="text-xs text-slate-600 dark:text-slate-300">
            {METHOD_LABELS[s.attendanceMethod] ||
              formatText(s.attendanceMethod || "BOTH")}
          </span>
        ),
      },
      {
        key: "expectedCount",
        header: "Roster",
        render: (s) => (
          <span className="font-mono text-xs tabular-nums">
            {s.expectedCount ?? 0} expected
          </span>
        ),
      },
      {
        key: "status",
        header: "Status",
        mobilePosition: "header",
        render: (s) => (
          <StatusBadge
            label={formatText(s.status || "SCHEDULED")}
            tone={STATUS_TONE[s.status] || "slate"}
            size="xs"
          />
        ),
      },
      {
        key: "_quickAction",
        header: "Attendance",
        render: (s) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              navigate(`${ROUTES.TVT.SESSION_DETAILS}?sessionId=${s.id}`);
            }}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
              s.status === "OPEN"
                ? "bg-emerald-600 text-white hover:bg-emerald-700"
                : "border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            }`}
          >
            {s.status === "OPEN" ? "Take Attendance" : "View Roster"}
          </button>
        ),
      },
    ],
    [siteId, siteById, navigate],
  );

  const actions = useMemo(
    () => [
      {
        label: "Open Roster & Attendance",
        icon: Eye,
        onClick: (row) =>
          navigate(`${ROUTES.TVT.SESSION_DETAILS}?sessionId=${row.id}`),
      },
      ...(canManage
        ? [
            {
              label: "Edit",
              icon: Edit,
              hidden: (r) => r.status !== "SCHEDULED",
              onClick: (r) => setModalState({ open: true, session: r }),
            },
          ]
        : []),
      ...(canConduct
        ? [
            {
              label: "Start Session",
              icon: Play,
              hidden: (r) => r.status !== "SCHEDULED",
              onClick: handleStart,
            },
            {
              label: "Close Session",
              icon: CheckCircle2,
              hidden: (r) => r.status !== "OPEN",
              onClick: handleCloseSession,
            },
          ]
        : []),
      ...(canManage
        ? [
            {
              label: "Cancel Session",
              icon: XCircle,
              danger: true,
              hidden: (r) => r.status !== "SCHEDULED",
              onClick: (r) => {
                setCancelTarget(r);
                setCancelReason("");
              },
            },
          ]
        : []),
    ],
    [navigate, canManage, canConduct, handleStart, handleCloseSession],
  );

  return (
    <div className="space-y-4">
      <ListFilterBar
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search sessions by title, topic, trainer, or site..."
        statusValue={statusFilter}
        onStatusChange={setStatusFilter}
        statusOptions={statusOptions}
        filters={[
          {
            id: "tvt-sess-date-filter",
            label: "Date Range",
            value: dateRangePreset,
            onChange: setDateRangePreset,
            options: [
              { value: "ALL", label: "All Dates" },
              { value: "TODAY", label: "Today" },
              { value: "UPCOMING", label: "Next 7 Days" },
            ],
          },
          ...(!siteId
            ? [
                {
                  id: "tvt-sess-site-filter",
                  label: "Site",
                  value: effectiveSiteId || "ALL",
                  onChange: setSiteFilter,
                  options: siteFilterOptions,
                },
              ]
            : []),
        ]}
        totalCount={sessions.length}
        filteredCount={filteredRows.length}
        onReset={() => {
          setSearchTerm("");
          setStatusFilter("ALL");
          setSiteFilter("ALL");
          setDateRangePreset("ALL");
        }}
      />

      <DataTable
        title="Scheduled TVT Sessions"
        columns={columns}
        data={filteredRows}
        actions={actions}
        loading={isListingSessions && sessions.length === 0}
        headerActions={
          canManage
            ? [
                {
                  label: "Schedule Session",
                  icon: Plus,
                  variant: "primary",
                  onClick: () => setModalState({ open: true, session: null }),
                },
              ]
            : []
        }
        empty={{
          icon: ShieldCheck,
          title: "No scheduled TVT sessions",
          description:
            "Schedule an ad-hoc session or configure a recurring daily schedule.",
        }}
      />

      {sessionsNextCursor && (
        <div className="flex justify-center">
          <button
            type="button"
            disabled={isListingSessions}
            onClick={() =>
              fetchSessions({ cursor: sessionsNextCursor, append: true })
            }
            className="btn btn-outline btn-sm"
          >
            {isListingSessions ? "Loading..." : "Load More Sessions"}
          </button>
        </div>
      )}

      {canManage && (
        <TvtSessionModal
          isOpen={modalState.open}
          onClose={() => setModalState({ open: false, session: null })}
          session={modalState.session}
          fixedSiteId={siteId}
          sites={sites}
          loading={isSavingSession}
          onSubmit={handleModalSubmit}
        />
      )}

      <ModalBasic
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel TVT Session"
        description="Cancelled sessions cannot be reopened and never dispatch reminders."
        size="sm"
      >
        <form onSubmit={handleCancelSubmit} className="space-y-4 p-6">
          <InputField
            id="cancelTvtReason"
            label="Cancellation Reason"
            required
            placeholder="e.g. Rain — postponed to Friday"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
          />
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700/60">
            <button
              type="button"
              onClick={() => setCancelTarget(null)}
              className="btn btn-outline btn-sm"
            >
              Back
            </button>
            <button
              type="submit"
              disabled={!cancelReason.trim() || isTransitioningSession}
              className="btn btn-sm bg-rose-600 text-white hover:bg-rose-700"
            >
              {isTransitioningSession ? "Cancelling..." : "Confirm Cancel"}
            </button>
          </div>
        </form>
      </ModalBasic>
    </div>
  );
}
