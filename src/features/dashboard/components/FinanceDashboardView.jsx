import { useNavigate } from "react-router-dom";
import {
  Clock,
  FileWarning,
  Receipt,
  Send,
  Wallet,
} from "lucide-react";
import StatCard from "@components/ui/StatCard";
import StatusBadge from "@components/ui/StatusBadge";
import { ROUTES } from "@constants/routes";
import { formatInr } from "@utils/wallet.utils";
import { AccountHeadChart, SiteWalletBarChart } from "./DashboardCharts";
import QueueCard from "./QueueCard";

export default function FinanceDashboardView({ data, loading }) {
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
          label="Total Float Across Sites"
          value={formatInr(kpis.totalFloat ?? 0)}
          icon={Wallet}
          color="emerald"
        />
        <StatCard
          label={`Cash Queue (${kpis.pendingFundingCount ?? 0})`}
          value={formatInr(kpis.pendingFundingAmount ?? 0)}
          icon={Clock}
          color="amber"
        />
        <StatCard
          label="Approved Awaiting Pay"
          value={formatInr(kpis.approvedAwaitingTransfer ?? 0)}
          icon={Send}
          color="sky"
        />
        <StatCard
          label="Expenses This Month"
          value={formatInr(kpis.expensesThisMonth ?? 0)}
          icon={Receipt}
          color="indigo"
        />
        <StatCard
          label="Unsigned Vouchers"
          value={kpis.unsignedVouchers ?? 0}
          icon={FileWarning}
          color="rose"
        />
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => navigate(ROUTES.WALLET.FINANCE)}
          className="btn btn-primary btn-sm"
        >
          Approve &amp; Pay
        </button>
        <button
          type="button"
          onClick={() => navigate(ROUTES.WALLET.FINANCE)}
          className="btn btn-outline btn-sm"
        >
          Create Site Wallet
        </button>
        <button
          type="button"
          onClick={() => navigate(ROUTES.WALLET.FINANCE)}
          className="btn btn-outline btn-sm"
        >
          Manage Account Heads
        </button>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SiteWalletBarChart
          data={data?.siteWalletChart || []}
          title="Site Float vs Monthly Spend"
          subtitle="Green: Available Balance • Violet: Spend (MTD)"
        />
        <AccountHeadChart data={data?.accountHeadBreakdown || []} />
      </div>

      {/* Queues */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <QueueCard
          title="Approve & Pay Queue"
          count={kpis.pendingFundingCount ?? 0}
          actionLabel="Open Queue"
          onAction={() => navigate(ROUTES.WALLET.FINANCE)}
          items={queues.fundingRequests || []}
          renderItem={(r) => (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-800 dark:text-slate-100">
                  {r.siteName}
                </p>
                <p className="truncate text-[11px] text-slate-400">
                  {r.purpose || "Funding request"}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-bold text-slate-800 tabular-nums dark:text-white">
                  {formatInr(r.amount)}
                </p>
                <StatusBadge
                  label={r.status}
                  tone={r.status === "APPROVED" ? "emerald" : "amber"}
                  size="xs"
                />
              </div>
            </div>
          )}
        />

        <QueueCard
          title="Pending Reversal Requests"
          count={kpis.pendingReversalsCount ?? 0}
          actionLabel="Review"
          onAction={() => navigate(ROUTES.WALLET.FINANCE)}
          items={queues.reversals || []}
          renderItem={(rev) => (
            <div className="min-w-0">
              <p className="truncate font-semibold text-slate-800 dark:text-slate-100">
                {rev.siteName}
              </p>
              <p className="truncate text-[11px] text-slate-400">
                {rev.reason || "Reversal requested"}
              </p>
            </div>
          )}
        />

        <QueueCard
          title="Transfers Awaiting Receipt"
          count={kpis.transfersAwaitingCount ?? 0}
          actionLabel="Track"
          onAction={() => navigate(ROUTES.WALLET.FINANCE)}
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
      </div>
    </div>
  );
}
