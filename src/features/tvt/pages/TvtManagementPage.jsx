import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import {
  CalendarClock,
  CheckCircle2,
  Inbox,
  PlayCircle,
  Users,
} from "lucide-react";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import SlidingTabs from "@components/ui/SlidingTabs";
import StatCard from "@components/ui/StatCard";
import { PERMISSIONS } from "@constants/permissions";
import { useAccess } from "@hooks/useAccess";
import tvtApi from "@store/api/tvt.api";
import { extractList } from "@utils/api.utils";
import TvtMyTasksPanel from "../components/TvtMyTasksPanel";
import TvtSchedulesPanel from "../components/TvtSchedulesPanel";

export default function TvtManagementPage() {
  const { can, isCompanyAdmin } = useAccess();
  const canManage =
    isCompanyAdmin || can({ permissions: [PERMISSIONS.TVT.SESSION_MANAGE] });

  const { schedules } = useSelector((state) => state.tvt);
  const { sitesData } = useSelector((state) => state.site);
  const sites = useMemo(() => extractList(sitesData), [sitesData]);

  const [activeTab, setActiveTab] = useState("schedules");
  const [myTasks, setMyTasks] = useState([]);
  const [loadingMyTasks, setLoadingMyTasks] = useState(true);

  useEffect(() => {
    let cancelled = false;
    tvtApi
      .getMyTasksApi({ limit: 50 })
      .then((res) => {
        if (cancelled) return;
        const payload = res?.data?.data ?? res?.data;
        const items = Array.isArray(payload?.items)
          ? payload.items
          : Array.isArray(payload)
            ? payload
            : [];
        setMyTasks(items);
      })
      .catch(() => {
        if (!cancelled) setMyTasks([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingMyTasks(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const kpis = useMemo(() => {
    let activeCount = 0;
    let pausedCount = 0;
    let expectedTotal = 0;

    for (const s of schedules) {
      if (s.status === "ACTIVE") {
        activeCount += 1;
        expectedTotal += Number(s.expectedCount || 0);
      } else if (s.status === "PAUSED") {
        pausedCount += 1;
      }
    }
    return { activeCount, pausedCount, totalCount: schedules.length, expectedTotal };
  }, [schedules]);

  return (
    <div className="space-y-5 pb-10">
      <PageHeaderBanner
        title="Safety Toolbox Talks (TBT)"
        description="Open a daily schedule to inspect all past sessions and worker attendance by day."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Active Daily Schedules"
          value={kpis.activeCount}
          icon={PlayCircle}
          color="emerald"
        />
        <StatCard
          label="Total Schedules"
          value={kpis.totalCount}
          icon={CalendarClock}
          color="indigo"
        />
        <StatCard
          label="Paused Schedules"
          value={kpis.pausedCount}
          icon={CheckCircle2}
          color="gray"
        />
        <StatCard
          label="Expected Labour"
          value={kpis.expectedTotal}
          icon={Users}
          color="amber"
        />
      </div>

      <SlidingTabs
        variant="pill"
        size="sm"
        ariaLabel="TBT management sections"
        value={activeTab}
        onChange={setActiveTab}
        tabs={[
          {
            value: "schedules",
            label: "Daily Schedules",
            icon: CalendarClock,
          },
          {
            value: "my-tasks",
            label: myTasks.length > 0 ? `My Tasks (${myTasks.length})` : "My Tasks",
            icon: Inbox,
          },
        ]}
      />

      {activeTab === "schedules" ? (
        <TvtSchedulesPanel canManage={canManage} />
      ) : (
        <TvtMyTasksPanel
          items={myTasks}
          loading={loadingMyTasks}
          sites={sites}
        />
      )}
    </div>
  );
}
