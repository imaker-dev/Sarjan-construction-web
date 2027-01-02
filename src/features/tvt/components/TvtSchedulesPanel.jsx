import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarClock,
  Edit,
  Eye,
  Pause,
  Play,
  Plus,
} from "lucide-react";
import DataTable from "@components/ui/DataTable";
import EntityLink from "@components/ui/EntityLink";
import ListFilterBar from "@components/ui/ListFilterBar";
import StatusBadge from "@components/ui/StatusBadge";
import { ROUTES } from "@constants/routes";
import {
  createTvtSchedule,
  listTvtSchedules,
  updateTvtSchedule,
} from "@store/slices/tvt.slice";
import { fetchSiteTeam, listSites } from "@store/slices/site.slice";
import tvtApi from "@store/api/tvt.api";
import { extractList } from "@utils/api.utils";
import { formatDate } from "@utils/date.utils";
import { formatTimeRange12h } from "@utils/time.utils";
import { formatText } from "@utils/text.utils";
import { handleResponse } from "@utils/async.utils";
import TvtScheduleModal from "./TvtScheduleModal";

const SESSION_STATUS_TONE = {
  SCHEDULED: "indigo",
  OPEN: "emerald",
  CLOSED: "slate",
  CANCELLED: "rose",
};

const METHOD_LABELS = {
  BOTH: "QR + Manual",
  QR: "QR Scan Only",
  MANUAL: "Manual Checklist",
};

const ASSIGNMENT_STATE_META = {
  ASSIGNED: { label: "Assigned", tone: "emerald" },
  NEEDS_ATTENTION: { label: "Needs Attention", tone: "rose" },
  UNASSIGNED: { label: "Unassigned", tone: "amber" },
};

function getSessionAssignmentState(session) {
  if (!session?.assignedToEmployeeId) return "UNASSIGNED";
  if (session.assignmentState === "NEEDS_ATTENTION") return "NEEDS_ATTENTION";
  return "ASSIGNED";
}

export default function TvtSchedulesPanel({ siteId = null, canManage = false }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { schedules, isListingSchedules, isSavingSchedule } = useSelector(
    (state) => state.tvt,
  );
  const { sitesData, siteTeam } = useSelector((state) => state.site);
  const sites = useMemo(() => extractList(sitesData), [sitesData]);
  const siteMembers = useMemo(() => extractList(siteTeam), [siteTeam]);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [siteFilter, setSiteFilter] = useState("");
  const [assignmentFilter, setAssignmentFilter] = useState("ALL");
  const [modalState, setModalState] = useState({ open: false, schedule: null });
  const [selectedSchedule, setSelectedSchedule] = useState(null);
  const [historySessions, setHistorySessions] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const effectiveSiteId = siteId || siteFilter || sites[0]?.id || "";

  const loadScheduleHistory = useCallback(async (schedule) => {
    if (!schedule?.id || !schedule?.siteId) return;
    setLoadingHistory(true);
    try {
      const collected = [];
      let cursor = undefined;
      for (let page = 0; page < 5; page += 1) {
        const res = await tvtApi.listSessionsApi({
          siteId: schedule.siteId,
          limit: 100,
          ...(cursor ? { cursor } : {}),
        });
        const payload = res?.data?.data ?? res?.data;
        const items = Array.isArray(payload)
          ? payload
          : Array.isArray(payload?.items)
            ? payload.items
            : [];
        collected.push(...items.filter((s) => s.scheduleId === schedule.id));
        const nextCursor = payload?.nextCursor;
        if (!nextCursor || items.length === 0) break;
        cursor = nextCursor;
      }
      collected.sort((a, b) =>
        String(b.businessDate || b.scheduledStartAt || "").localeCompare(
          String(a.businessDate || a.scheduledStartAt || ""),
        ),
      );
      setHistorySessions(collected);
    } catch {
      setHistorySessions([]);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  const openScheduleHistory = useCallback(
    (schedule) => {
      setSelectedSchedule(schedule);
      setAssignmentFilter("ALL");
      loadScheduleHistory(schedule);
    },
    [loadScheduleHistory],
  );

  const loadSchedules = useCallback(() => {
    if (!effectiveSiteId) return;
    const params = { siteId: effectiveSiteId };
    if (statusFilter !== "ALL") params.status = statusFilter;
    dispatch(listTvtSchedules(params));
  }, [dispatch, effectiveSiteId, statusFilter]);

  useEffect(() => {
    loadSchedules();
  }, [loadSchedules]);

  useEffect(() => {
    if (sites.length === 0) dispatch(listSites());
  }, [dispatch, sites.length]);

  useEffect(() => {
    if (!effectiveSiteId) return;
    dispatch(
      fetchSiteTeam({
        siteId: effectiveSiteId,
        params: { status: "ACTIVE" },
      }),
    );
  }, [dispatch, effectiveSiteId]);

  const memberById = useMemo(() => {
    const map = new Map();
    for (const m of siteMembers) {
      const emp = m?.employee || m;
      if (emp?.id) map.set(emp.id, emp);
    }
    return map;
  }, [siteMembers]);

  const resolveEmployeeLabel = useCallback(
    (id) => {
      if (!id) return null;
      const emp = memberById.get(id);
      if (!emp) return `Employee ${String(id).slice(0, 6)}`;
      return emp.employeeCode
        ? `${emp.displayName || emp.name} (${emp.employeeCode})`
        : emp.displayName || emp.name;
    },
    [memberById],
  );

  const siteById = useMemo(() => {
    const map = new Map();
    for (const s of sites) {
      if (s?.id) map.set(s.id, s);
    }
    return map;
  }, [sites]);

  const statusOptions = useMemo(() => {
    const counts = new Map();
    for (const s of schedules) {
      counts.set(s.status, (counts.get(s.status) || 0) + 1);
    }
    return [
      { value: "ALL", label: "All", count: schedules.length },
      { value: "ACTIVE", label: "Active", count: counts.get("ACTIVE") || 0 },
      { value: "PAUSED", label: "Paused", count: counts.get("PAUSED") || 0 },
    ];
  }, [schedules]);

  const siteFilterOptions = useMemo(
    () =>
      sites.length > 0
        ? sites.map((s) => ({
            value: s.id,
            label: s.code ? `${s.name} (${s.code})` : s.name,
          }))
        : [{ value: "", label: "Loading sites..." }],
    [sites],
  );

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return schedules;
    return schedules.filter((s) => {
      const siteName = s.site?.name || siteById.get(s.siteId)?.name || "";
      return [s.title, s.trainerName, s.meetingPoint, siteName]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [schedules, searchTerm, siteById]);

  const handleModalSubmit = async (values) => {
    if (modalState.schedule?.id) {
      await handleResponse(
        dispatch(updateTvtSchedule({ id: modalState.schedule.id, values })),
        () => {
          setModalState({ open: false, schedule: null });
          loadSchedules();
        },
      );
    } else {
      await handleResponse(dispatch(createTvtSchedule(values)), () => {
        setModalState({ open: false, schedule: null });
        loadSchedules();
      });
    }
  };

  const handleToggleStatus = useCallback(
    async (row, nextStatus) => {
      await handleResponse(
        dispatch(
          updateTvtSchedule({
            id: row.id,
            values: { status: nextStatus, expectedVersion: row.version ?? 0 },
          }),
        ),
        () => loadSchedules(),
      );
    },
    [dispatch, loadSchedules],
  );

  const columns = useMemo(
    () => [
      {
        key: "title",
        header: "Schedule",
        render: (s) => (
          <button
            type="button"
            onClick={() => openScheduleHistory(s)}
            className="text-left leading-tight group cursor-pointer"
          >
            <div className="text-[13.5px] font-semibold text-slate-800 transition-colors group-hover:text-primary-600 dark:text-slate-100 dark:group-hover:text-primary-400">
              {s.title}
            </div>
            {(s.trainerName || s.meetingPoint) && (
              <div className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
                {[s.trainerName, s.meetingPoint].filter(Boolean).join(" · ")}
              </div>
            )}
          </button>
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
        key: "window",
        header: "Daily Window",
        render: (s) => (
          <div className="text-xs tabular-nums">
            <div className="font-semibold text-slate-800 dark:text-slate-100">
              {formatTimeRange12h(
                s.startTime ?? s.startMinutes,
                s.endTime ?? s.endMinutes,
              )}
            </div>
            <div className="text-slate-400">
              {s.timezone || "Asia/Kolkata"}
            </div>
          </div>
        ),
      },
      {
        key: "method",
        header: "Method & Reminders",
        render: (s) => (
          <div className="text-xs">
            <div className="font-medium text-slate-700 dark:text-slate-200">
              {METHOD_LABELS[s.attendanceMethod] ||
                formatText(s.attendanceMethod || "BOTH")}
            </div>
            {Array.isArray(s.reminderOffsetsMin) && (
              <div className="text-slate-400 tabular-nums">
                {s.reminderOffsetsMin.map((m) => `${m} min before`).join(", ")}
              </div>
            )}
          </div>
        ),
      },
      {
        key: "responsible",
        header: "Responsible",
        render: (s) => {
          const name = resolveEmployeeLabel(s.defaultAssigneeId);
          if (!name) {
            return (
              <StatusBadge label="Unassigned" tone="amber" size="xs" />
            );
          }
          return (
            <div className="leading-tight">
              <div className="text-xs font-medium text-slate-800 dark:text-slate-100">
                {name}
              </div>
              <div className="mt-0.5">
                <StatusBadge label="Assigned" tone="emerald" size="xs" />
              </div>
            </div>
          );
        },
      },
      {
        key: "expectedCount",
        header: "Expected",
        render: (s) => (
          <span className="font-mono text-xs tabular-nums">
            {s.expectedCount ?? "—"}
          </span>
        ),
      },
      {
        key: "status",
        header: "Status",
        render: (s) => (
          <StatusBadge
            label={formatText(s.status || "ACTIVE")}
            tone={s.status === "ACTIVE" ? "emerald" : "amber"}
            size="xs"
          />
        ),
      },
    ],
    [siteId, siteById, openScheduleHistory, resolveEmployeeLabel],
  );

  const actions = useMemo(() => {
    const base = [
      {
        label: "Open / Past Sessions",
        icon: Eye,
        onClick: (row) => openScheduleHistory(row),
      },
    ];
    if (!canManage) return base;
    return [
      ...base,
      {
        label: "Edit",
        icon: Edit,
        onClick: (row) => setModalState({ open: true, schedule: row }),
      },
      {
        label: "Pause",
        icon: Pause,
        hidden: (r) => r.status !== "ACTIVE",
        onClick: (r) => handleToggleStatus(r, "PAUSED"),
      },
      {
        label: "Resume",
        icon: Play,
        hidden: (r) => r.status !== "PAUSED",
        onClick: (r) => handleToggleStatus(r, "ACTIVE"),
      },
    ];
  }, [canManage, handleToggleStatus, openScheduleHistory]);

  const todayIso = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Kolkata",
  });

  const historyColumns = useMemo(
    () => [
      {
        key: "businessDate",
        header: "Date",
        render: (s) => {
          const dateKey = String(s.businessDate || "").slice(0, 10);
          const isToday = dateKey && dateKey === todayIso;
          const isFuture = dateKey && dateKey > todayIso;
          return (
            <div className="flex items-center gap-2 whitespace-nowrap">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                {s.scheduledStartAt
                  ? formatDate(s.scheduledStartAt)
                  : s.businessDate
                    ? formatDate(s.businessDate)
                    : "—"}
              </span>
              {isToday && (
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                  Today
                </span>
              )}
              {isFuture && (
                <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
                  Tomorrow
                </span>
              )}
            </div>
          );
        },
      },
      {
        key: "window",
        header: "Window",
        render: (s) => (
          <div className="leading-tight">
            <div className="text-xs font-medium text-slate-700 tabular-nums dark:text-slate-200">
              {formatTimeRange12h(
                s.scheduledStartAt ?? s.startMinutes,
                s.scheduledEndAt ?? s.endMinutes,
              )}
            </div>
            <div className="text-[11px] text-slate-400">
              {METHOD_LABELS[s.attendanceMethod] ||
                formatText(s.attendanceMethod || "BOTH")}
            </div>
          </div>
        ),
      },
      {
        key: "expectedCount",
        header: "Expected Labour",
        render: (s) => (
          <span className="font-mono text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200">
            {s.expectedCount ?? 0}
          </span>
        ),
      },
      {
        key: "responsible",
        header: "Responsible",
        render: (s) => {
          const state = getSessionAssignmentState(s);
          const meta = ASSIGNMENT_STATE_META[state];
          const name = resolveEmployeeLabel(s.assignedToEmployeeId);
          return (
            <div className="leading-tight">
              {name && (
                <div className="mb-0.5 text-xs font-medium text-slate-800 dark:text-slate-100">
                  {name}
                </div>
              )}
              <StatusBadge label={meta.label} tone={meta.tone} size="xs" />
            </div>
          );
        },
      },
      {
        key: "status",
        header: "Status",
        render: (s) => (
          <StatusBadge
            label={formatText(s.status || "SCHEDULED")}
            tone={SESSION_STATUS_TONE[s.status] || "slate"}
            size="xs"
          />
        ),
      },
      {
        key: "closure",
        header: "Conducted / Closure",
        render: (s) => {
          if (s.status !== "CLOSED") {
            return <span className="text-xs text-slate-400">—</span>;
          }
          if (s.closedByPrincipalId) {
            return (
              <span
                className="text-xs font-medium text-indigo-600 dark:text-indigo-300"
                title={s.closedAt ? `Closed at ${formatDate(s.closedAt, "shortTime")}` : undefined}
              >
                Manual close
              </span>
            );
          }
          if (!s.startedAt) {
            return (
              <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                Not started (auto-closed)
              </span>
            );
          }
          return (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Auto-closed
            </span>
          );
        },
      },
    ],
    [todayIso, resolveEmployeeLabel],
  );

  const assignmentFilterOptions = useMemo(() => {
    const counts = { ASSIGNED: 0, UNASSIGNED: 0, NEEDS_ATTENTION: 0 };
    for (const s of historySessions) {
      const state = getSessionAssignmentState(s);
      counts[state] = (counts[state] || 0) + 1;
    }
    return [
      { value: "ALL", label: "All", count: historySessions.length },
      { value: "ASSIGNED", label: "Assigned", count: counts.ASSIGNED },
      { value: "UNASSIGNED", label: "Unassigned", count: counts.UNASSIGNED },
      {
        value: "NEEDS_ATTENTION",
        label: "Needs Attention",
        count: counts.NEEDS_ATTENTION,
      },
    ];
  }, [historySessions]);

  const filteredHistorySessions = useMemo(() => {
    if (assignmentFilter === "ALL") return historySessions;
    return historySessions.filter(
      (s) => getSessionAssignmentState(s) === assignmentFilter,
    );
  }, [historySessions, assignmentFilter]);

  if (selectedSchedule) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-700/60 dark:bg-slate-800">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedSchedule(null);
                setHistorySessions([]);
              }}
              className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
            >
              <ArrowLeft size={14} />
              Back to Daily Schedules
            </button>
            <div className="leading-tight">
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {selectedSchedule.title}
              </div>
              <div className="text-xs text-slate-400">
                {[
                  selectedSchedule.site?.name ||
                    siteById.get(selectedSchedule.siteId)?.name,
                  selectedSchedule.trainerName,
                  selectedSchedule.meetingPoint,
                  formatTimeRange12h(
                    selectedSchedule.startTime ?? selectedSchedule.startMinutes,
                    selectedSchedule.endTime ?? selectedSchedule.endMinutes,
                  ),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
            </div>
          </div>
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-700/60 dark:text-slate-300">
            {historySessions.length} session{historySessions.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {assignmentFilterOptions.map((opt) => {
            const active = assignmentFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setAssignmentFilter(opt.value)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "border-primary-500 bg-primary-500/15 text-primary-600 dark:text-primary-300"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700/60 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700/60"
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                    active
                      ? "bg-primary-500/20 text-primary-700 dark:text-primary-200"
                      : "bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300"
                  }`}
                >
                  {opt.count}
                </span>
              </button>
            );
          })}
        </div>

        <DataTable
          title={`Past Daily Sessions (${filteredHistorySessions.length})`}
          columns={historyColumns}
          data={filteredHistorySessions}
          loading={loadingHistory}
          actions={[
            {
              label: "View Attendance",
              icon: Eye,
              onClick: (row) =>
                navigate(`${ROUTES.TVT.SESSION_DETAILS}?sessionId=${row.id}`),
            },
          ]}
          empty={{
            icon: CalendarClock,
            title:
              assignmentFilter === "ALL"
                ? "No sessions generated yet"
                : "No matching sessions",
            description:
              assignmentFilter === "ALL"
                ? "Daily sessions generated by this schedule will appear here."
                : "No sessions match the selected assignment filter.",
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ListFilterBar
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search recurring schedules by title, trainer, or site..."
        statusValue={statusFilter}
        onStatusChange={setStatusFilter}
        statusOptions={statusOptions}
        filters={
          !siteId
            ? [
                {
                  id: "tvt-sched-site-filter",
                  label: "Site",
                  value: effectiveSiteId,
                  onChange: setSiteFilter,
                  options: siteFilterOptions,
                },
              ]
            : []
        }
        totalCount={schedules.length}
        filteredCount={filteredRows.length}
        onReset={() => {
          setSearchTerm("");
          setStatusFilter("ALL");
          setSiteFilter(sites[0]?.id || "");
        }}
      />

      <DataTable
        title="Recurring Daily Schedules"
        columns={columns}
        data={filteredRows}
        actions={actions}
        loading={isListingSchedules}
        headerActions={
          canManage
            ? [
                {
                  label: "New Daily Schedule",
                  icon: Plus,
                  variant: "primary",
                  onClick: () => setModalState({ open: true, schedule: null }),
                },
              ]
            : []
        }
        empty={{
          icon: CalendarClock,
          title: "No recurring schedules",
          description:
            "Create a standing daily TBT schedule to auto-generate sessions every day.",
        }}
      />

      {canManage && (
        <TvtScheduleModal
          isOpen={modalState.open}
          onClose={() => setModalState({ open: false, schedule: null })}
          schedule={modalState.schedule}
          fixedSiteId={siteId}
          sites={sites}
          loading={isSavingSchedule}
          onSubmit={handleModalSubmit}
        />
      )}
    </div>
  );
}
