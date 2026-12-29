import { useMemo, useState } from "react";
import { useSelector } from "react-redux";
import {
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  PlayCircle,
  Users,
} from "lucide-react";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import SlidingTabs from "@components/ui/SlidingTabs";
import StatCard from "@components/ui/StatCard";
import { PERMISSIONS } from "@constants/permissions";
import { useAccess } from "@hooks/useAccess";
import TvtSchedulesPanel from "../components/TvtSchedulesPanel";
import TvtSessionsPanel from "../components/TvtSessionsPanel";

export default function TvtManagementPage() {
  const { can, isCompanyAdmin } = useAccess();
  const canManage =
    isCompanyAdmin || can({ permissions: [PERMISSIONS.TVT.SESSION_MANAGE] });
  const canConduct =
    isCompanyAdmin || can({ permissions: [PERMISSIONS.TVT.SESSION_CONDUCT] });

  const { sessions } = useSelector((state) => state.tvt);
  const [activeTab, setActiveTab] = useState("sessions");

  const kpis = useMemo(() => {
    let openCount = 0;
    let scheduledCount = 0;
    let closedCount = 0;
    let expectedTotal = 0;

    for (const s of sessions) {
      if (s.status === "OPEN") {
        openCount += 1;
        expectedTotal += Number(s.expectedCount || 0);
      } else if (s.status === "SCHEDULED") {
        scheduledCount += 1;
        expectedTotal += Number(s.expectedCount || 0);
      } else if (s.status === "CLOSED") {
        closedCount += 1;
      }
    }
    return { openCount, scheduledCount, closedCount, expectedTotal };
  }, [sessions]);

  return (
    <div className="space-y-5 pb-10">
      <PageHeaderBanner
        title="Safety Toolbox Talks (TVT)"
        description="Run daily safety briefings, track worker attendance by QR or checklist, and automate reminders."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Open Now (Accepting Attendance)"
          value={kpis.openCount}
          icon={PlayCircle}
          color="emerald"
        />
        <StatCard
          label="Scheduled (Upcoming)"
          value={kpis.scheduledCount}
          icon={CalendarClock}
          color="indigo"
        />
        <StatCard
          label="Completed (Closed)"
          value={kpis.closedCount}
          icon={CheckCircle2}
          color="gray"
        />
        <StatCard
          label="Expected Workers"
          value={kpis.expectedTotal}
          icon={Users}
          color="amber"
        />
      </div>

      <SlidingTabs
        variant="pill"
        size="sm"
        ariaLabel="TVT management sections"
        value={activeTab}
        onChange={setActiveTab}
        tabs={[
          { value: "sessions", label: "Sessions (Conduct & Attendance)", icon: ClipboardList },
          { value: "schedules", label: "Daily Auto-Schedules", icon: CalendarClock },
        ]}
      />

      {activeTab === "sessions" ? (
        <TvtSessionsPanel canManage={canManage} canConduct={canConduct} />
      ) : (
        <TvtSchedulesPanel canManage={canManage} />
      )}
    </div>
  );
}
