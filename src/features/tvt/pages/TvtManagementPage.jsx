import { useMemo } from "react";
import { useSelector } from "react-redux";
import {
  CalendarClock,
  CheckCircle2,
  PlayCircle,
  Users,
} from "lucide-react";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import StatCard from "@components/ui/StatCard";
import { PERMISSIONS } from "@constants/permissions";
import { useAccess } from "@hooks/useAccess";
import TvtSchedulesPanel from "../components/TvtSchedulesPanel";

export default function TvtManagementPage() {
  const { can, isCompanyAdmin } = useAccess();
  const canManage =
    isCompanyAdmin || can({ permissions: [PERMISSIONS.TVT.SESSION_MANAGE] });

  const { schedules } = useSelector((state) => state.tvt);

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

      <TvtSchedulesPanel canManage={canManage} />
    </div>
  );
}
