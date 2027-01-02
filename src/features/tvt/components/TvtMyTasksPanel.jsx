import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarClock, Eye } from "lucide-react";
import DataTable from "@components/ui/DataTable";
import StatusBadge from "@components/ui/StatusBadge";
import { ROUTES } from "@constants/routes";
import { formatDate } from "@utils/date.utils";
import { formatTimeRange12h } from "@utils/time.utils";
import { formatText } from "@utils/text.utils";

const STATUS_TONE = {
  SCHEDULED: "indigo",
  OPEN: "emerald",
  CLOSED: "slate",
  CANCELLED: "rose",
};

export default function TvtMyTasksPanel({
  items = [],
  loading = false,
  sites = [],
}) {
  const navigate = useNavigate();

  const siteById = useMemo(() => {
    const map = new Map();
    for (const s of sites) {
      if (s?.id) map.set(s.id, s);
    }
    return map;
  }, [sites]);

  const columns = useMemo(
    () => [
      {
        key: "title",
        header: "Session",
        render: (t) => (
          <div className="leading-tight">
            <div className="text-[13.5px] font-semibold text-slate-800 dark:text-slate-100">
              {t.title || t.topic}
            </div>
            <div className="mt-0.5 text-xs text-slate-400">
              {[
                siteById.get(t.siteId)?.name,
                t.meetingPoint,
              ]
                .filter(Boolean)
                .join(" · ") || "—"}
            </div>
          </div>
        ),
      },
      {
        key: "window",
        header: "Schedule",
        render: (t) => (
          <div className="text-xs tabular-nums">
            <div className="font-semibold text-slate-800 dark:text-slate-100">
              {t.businessDate ? formatDate(t.businessDate) : "—"}
            </div>
            <div className="text-slate-400">
              {formatTimeRange12h(t.scheduledStartAt, t.scheduledEndAt)}
            </div>
          </div>
        ),
      },
      {
        key: "counts",
        header: "Attendance",
        render: (t) => {
          const c = t.counts || {};
          return (
            <span className="text-xs tabular-nums text-slate-600 dark:text-slate-300">
              {c.present ?? 0}/{c.total ?? 0} present
            </span>
          );
        },
      },
      {
        key: "assignmentState",
        header: "Assignment",
        render: (t) => (
          <StatusBadge
            label={
              t.assignmentState === "NEEDS_ATTENTION"
                ? "Needs Attention"
                : "Assigned"
            }
            tone={t.assignmentState === "NEEDS_ATTENTION" ? "rose" : "emerald"}
            size="xs"
          />
        ),
      },
      {
        key: "status",
        header: "Status",
        render: (t) => (
          <StatusBadge
            label={formatText(t.status || "SCHEDULED")}
            tone={STATUS_TONE[t.status] || "slate"}
            size="xs"
          />
        ),
      },
    ],
    [siteById],
  );

  return (
    <DataTable
      title="My Assigned TBT Tasks"
      columns={columns}
      data={items}
      loading={loading}
      actions={[
        {
          label: "Open Session",
          icon: Eye,
          onClick: (row) =>
            navigate(`${ROUTES.TVT.SESSION_DETAILS}?sessionId=${row.sessionId}`),
        },
      ]}
      empty={{
        icon: CalendarClock,
        title: "No assigned TBT sessions",
        description:
          "Sessions assigned specifically to you will appear here.",
      }}
    />
  );
}
