import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  CalendarClock,
  Edit,
  Pause,
  Play,
  Plus,
} from "lucide-react";
import DataTable from "@components/ui/DataTable";
import EntityLink from "@components/ui/EntityLink";
import ListFilterBar from "@components/ui/ListFilterBar";
import StatusBadge from "@components/ui/StatusBadge";
import {
  createTvtSchedule,
  listTvtSchedules,
  updateTvtSchedule,
} from "@store/slices/tvt.slice";
import { listSites } from "@store/slices/site.slice";
import { extractList } from "@utils/api.utils";
import { formatText } from "@utils/text.utils";
import { handleResponse } from "@utils/async.utils";
import TvtScheduleModal from "./TvtScheduleModal";

const METHOD_LABELS = {
  BOTH: "QR + Manual",
  QR: "QR Scan Only",
  MANUAL: "Manual Checklist",
};

const minsToTime = (mins) => {
  if (mins == null) return "—";
  const h = String(Math.floor(mins / 60)).padStart(2, "0");
  const m = String(mins % 60).padStart(2, "0");
  return `${h}:${m}`;
};

export default function TvtSchedulesPanel({ siteId = null, canManage = false }) {
  const dispatch = useDispatch();
  const { schedules, isListingSchedules, isSavingSchedule } = useSelector(
    (state) => state.tvt,
  );
  const { sitesData } = useSelector((state) => state.site);
  const sites = useMemo(() => extractList(sitesData), [sitesData]);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [siteFilter, setSiteFilter] = useState("");
  const [modalState, setModalState] = useState({ open: false, schedule: null });

  const effectiveSiteId = siteId || siteFilter || sites[0]?.id || "";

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
          <div className="leading-tight">
            <div className="text-[13.5px] font-semibold text-slate-800 dark:text-slate-100">
              {s.title}
            </div>
            {(s.trainerName || s.meetingPoint) && (
              <div className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
                {[s.trainerName, s.meetingPoint].filter(Boolean).join(" · ")}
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
        key: "window",
        header: "Daily Window",
        render: (s) => (
          <div className="text-xs tabular-nums">
            <div className="font-semibold text-slate-800 dark:text-slate-100">
              {s.startTime || minsToTime(s.startMinutes)} –{" "}
              {s.endTime || minsToTime(s.endMinutes)}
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
    [siteId, siteById],
  );

  const actions = useMemo(() => {
    if (!canManage) return undefined;
    return [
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
  }, [canManage, handleToggleStatus]);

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
            "Create a standing daily TVT schedule to auto-generate sessions every day.",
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
