import { useMemo } from "react";
import { useSelector } from "react-redux";
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
} from "lucide-react";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import StatCard from "@components/ui/StatCard";
import HazardsListPanel from "../components/HazardsListPanel";

export default function SafetyHazardsPage() {
  const { hazards } = useSelector((state) => state.safety);

  const kpis = useMemo(() => {
    let activeCount = 0;
    let pendingVerifyCount = 0;
    let highCriticalCount = 0;
    let closedCount = 0;

    for (const h of hazards) {
      if (h.status === "CLOSED" || h.status === "MITIGATED") {
        closedCount += 1;
      } else {
        activeCount += 1;
      }
      if (h.status === "RESOLUTION_SUBMITTED") {
        pendingVerifyCount += 1;
      }
      if (
        (h.severity === "HIGH" || h.severity === "CRITICAL") &&
        h.status !== "CLOSED"
      ) {
        highCriticalCount += 1;
      }
    }
    return { activeCount, pendingVerifyCount, highCriticalCount, closedCount };
  }, [hazards]);

  return (
    <div className="space-y-5 pb-10">
      <PageHeaderBanner
        title="Safety Hazards & CAPA"
        description="Monitor site hazards, assign responders, verify resolutions, and manage corrective actions."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Active Hazards"
          value={kpis.activeCount}
          icon={AlertTriangle}
          color="indigo"
        />
        <StatCard
          label="Pending Verification"
          value={kpis.pendingVerifyCount}
          icon={ClipboardCheck}
          color="amber"
        />
        <StatCard
          label="Open High / Critical"
          value={kpis.highCriticalCount}
          icon={AlertOctagon}
          color="rose"
        />
        <StatCard
          label="Closed"
          value={kpis.closedCount}
          icon={CheckCircle2}
          color="emerald"
        />
      </div>

      <HazardsListPanel />
    </div>
  );
}
