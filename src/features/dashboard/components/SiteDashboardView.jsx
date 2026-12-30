import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Truck,
  Users,
  Wallet,
} from "lucide-react";
import StatCard from "@components/ui/StatCard";
import StatusBadge from "@components/ui/StatusBadge";
import { ROUTES } from "@constants/routes";
import { formatInr } from "@utils/wallet.utils";
import { AttendanceTrendChart, DailyExpenseChart } from "./DashboardCharts";
import QueueCard from "./QueueCard";

export default function SiteDashboardView({
  data,
  loading,
  selectedSiteId,
  onSiteChange,
}) {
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

  const sites = data?.sites || [];
  const kpis = data?.kpis || {};
  const queues = data?.queues || {};

  return (
    <div className="space-y-5">
      {/* Site Switcher + Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {sites.length > 1 && (
            <select
              value={selectedSiteId}
              onChange={(e) => onSiteChange(e.target.value)}
              aria-label="Filter by site"
              className="form-select form-sm min-w-[210px] rounded-lg border-slate-200 bg-white text-xs font-medium dark:border-slate-700 dark:bg-[#1C2536]"
            >
              <option value="">All My Sites ({sites.length})</option>
              {sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(ROUTES.ATTENDANCE.ROOT)}
            className="btn btn-primary btn-sm"
          >
            Mark Attendance
          </button>
          <button
            type="button"
            onClick={() => navigate(ROUTES.WALLET.SITE)}
            className="btn btn-outline btn-sm"
          >
            Post Expense
          </button>
          <button
            type="button"
            onClick={() => navigate(ROUTES.WALLET.SITE)}
            className="btn btn-outline btn-sm"
          >
            Request Cash
          </button>
          <button
            type="button"
            onClick={() => navigate(ROUTES.MACHINERY.REQUESTS)}
            className="btn btn-outline btn-sm"
          >
            Request Machine
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard
          label="Present Today"
          value={kpis.presentToday ?? 0}
          icon={Users}
          color="teal"
        />
        <StatCard
          label="Site Wallet Balance"
          value={formatInr(kpis.walletBalance ?? 0)}
          icon={Wallet}
          color="emerald"
        />
        <StatCard
          label="Transfers to Confirm"
          value={kpis.pendingTransfersToConfirm ?? 0}
          icon={CheckCircle2}
          color="amber"
        />
        <StatCard
          label="Open Machine Requests"
          value={kpis.openMachineryRequests ?? 0}
          icon={Truck}
          color="indigo"
        />
        <StatCard
          label="Open Site Hazards"
          value={kpis.openSafetyHazards ?? 0}
          icon={AlertTriangle}
          color="rose"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <AttendanceTrendChart
          data={data?.attendanceTrend || []}
          title="Site Attendance Trend"
          subtitle="Unique workers present per day"
        />
        <DailyExpenseChart
          data={data?.expenseTrend || []}
          title="Daily Site Expense Trend"
          subtitle="Posted petty-cash expenses"
        />
      </div>

      {/* Action Queues */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <QueueCard
          title="Transfers to Confirm Receipt"
          count={kpis.pendingTransfersToConfirm ?? 0}
          actionLabel="Open Wallet"
          onAction={() => navigate(ROUTES.WALLET.SITE)}
          items={queues.transfersToConfirm || []}
          renderItem={(tr) => (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-800 dark:text-slate-100">
                  {tr.siteName}
                </p>
                <p className="truncate text-[11px] text-slate-400">
                  Ref: {tr.reference}
                </p>
              </div>
              <span className="shrink-0 font-bold text-amber-600 tabular-nums dark:text-amber-400">
                {formatInr(tr.amount)}
              </span>
            </div>
          )}
        />

        <QueueCard
          title="Pending Leave Approvals"
          count={kpis.pendingLeavesCount ?? 0}
          actionLabel="Review"
          onAction={() => navigate(ROUTES.LEAVE.ROOT)}
          items={queues.leaveRequests || []}
          renderItem={(l) => (
            <div className="flex items-center justify-between gap-2">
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
          title="Machinery Requests & Clarifications"
          count={kpis.openMachineryRequests ?? 0}
          actionLabel="View Requests"
          onAction={() => navigate(ROUTES.MACHINERY.REQUESTS)}
          items={queues.machineRequests || []}
          renderItem={(m) => (
            <button
              type="button"
              onClick={() => navigate(`/machinery/requests/${m.id}`)}
              className="flex w-full items-center justify-between gap-2 text-left"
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
                label={m.status}
                tone={m.status === "CLARIFICATION_REQUIRED" ? "amber" : "indigo"}
                size="xs"
              />
            </button>
          )}
        />

        <QueueCard
          title="Open Site Hazards"
          count={kpis.openSafetyHazards ?? 0}
          actionLabel="View Hazards"
          onAction={() => navigate(ROUTES.SAFETY.HAZARDS)}
          items={queues.safetyHazards || []}
          renderItem={(h) => (
            <div className="flex items-center justify-between gap-2">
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
