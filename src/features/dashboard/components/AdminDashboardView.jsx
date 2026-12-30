import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Building2,
  Truck,
  Users,
  Wallet,
} from "lucide-react";
import StatCard from "@components/ui/StatCard";
import StatusBadge from "@components/ui/StatusBadge";
import { ROUTES } from "@constants/routes";
import { formatInr } from "@utils/wallet.utils";
import { AttendanceTrendChart, SiteWalletBarChart } from "./DashboardCharts";
import QueueCard from "./QueueCard";

export default function AdminDashboardView({ data, loading }) {
  const navigate = useNavigate();

  if (loading && !data) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60"
          />
        ))}
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const queues = data?.queues || {};

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard
          label="Active Projects / Sites"
          value={`${kpis.activeProjects ?? 0} / ${kpis.activeSites ?? 0}`}
          icon={Building2}
          color="sky"
        />
        <StatCard
          label="Present Today"
          value={`${kpis.presentToday ?? 0} / ${kpis.totalEmployees ?? 0}`}
          icon={Users}
          color="teal"
        />
        <StatCard
          label="Total Wallet Balance"
          value={formatInr(kpis.totalWalletBalance ?? 0)}
          icon={Wallet}
          color="emerald"
        />
        <StatCard
          label="Active Machines"
          value={kpis.activeMachines ?? 0}
          icon={Truck}
          color="indigo"
        />
        <StatCard
          label="Open Safety Hazards"
          value={kpis.openSafetyHazards ?? 0}
          icon={AlertTriangle}
          color="rose"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <AttendanceTrendChart
          data={data?.attendanceTrend || []}
          title="Company Attendance Trend"
          subtitle="Unique employees checked in per day"
        />
        <SiteWalletBarChart
          data={data?.siteWalletChart || []}
          title="Site Wallet Balance vs Monthly Spend"
          subtitle="Green: Balance • Violet: Spend (MTD)"
        />
      </div>

      {/* Action Queues */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <QueueCard
          title="Pending Cash Requests"
          count={kpis.pendingFundingCount ?? 0}
          actionLabel="Approve & Pay"
          onAction={() => navigate(ROUTES.WALLET.FINANCE)}
          items={queues.fundingRequests || []}
          renderItem={(r) => (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-800 dark:text-slate-100">
                  {r.siteName}
                </p>
                <p className="truncate text-[11px] text-slate-400">
                  {r.purpose || "Petty cash request"}
                </p>
              </div>
              <span className="shrink-0 font-bold text-slate-800 tabular-nums dark:text-white">
                {formatInr(r.amount)}
              </span>
            </div>
          )}
        />

        <QueueCard
          title="Pending Leave Approvals"
          count={kpis.pendingLeavesCount ?? 0}
          actionLabel="Review Leaves"
          onAction={() => navigate(ROUTES.LEAVE.ROOT)}
          items={queues.leaveRequests || []}
          renderItem={(l) => (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-800 dark:text-slate-100">
                  {l.employeeName}
                </p>
                <p className="truncate text-[11px] text-slate-400">
                  {l.employeeCode} • {l.leaveType} • {l.totalDays}d
                </p>
              </div>
              <StatusBadge label="Pending" tone="amber" size="xs" />
            </div>
          )}
        />

        <QueueCard
          title="Open Machinery Requests"
          count={kpis.pendingMachineRequestsCount ?? 0}
          actionLabel="Open Requests"
          onAction={() => navigate(ROUTES.MACHINERY.REQUESTS)}
          items={queues.machineRequests || []}
          renderItem={(m) => (
            <button
              type="button"
              onClick={() => navigate(`/machinery/requests/${m.id}`)}
              className="flex w-full items-center justify-between gap-3 text-left"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-800 dark:text-slate-100">
                  {m.workTitle}
                </p>
                <p className="truncate text-[11px] text-slate-400">
                  {m.code} • {m.siteName}
                </p>
              </div>
              <StatusBadge
                label={m.priority || m.status}
                tone={m.priority === "HIGH" ? "rose" : "indigo"}
                size="xs"
              />
            </button>
          )}
        />

        <QueueCard
          title="Open Safety Hazards"
          count={kpis.openSafetyHazards ?? 0}
          actionLabel="View Hazards"
          onAction={() => navigate(ROUTES.SAFETY.HAZARDS)}
          items={queues.safetyHazards || []}
          renderItem={(h) => (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-800 dark:text-slate-100">
                  {h.title}
                </p>
                <p className="truncate text-[11px] text-slate-400">
                  {h.code || "Hazard"} • {h.siteName}
                </p>
              </div>
              <StatusBadge
                label={h.severity}
                tone={h.severity === "CRITICAL" || h.severity === "HIGH" ? "rose" : "amber"}
                size="xs"
              />
            </div>
          )}
        />
      </div>
    </div>
  );
}
