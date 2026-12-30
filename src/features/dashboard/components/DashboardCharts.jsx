import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatInr } from "@utils/wallet.utils";

const PIE_COLORS = [
  "#753CEF",
  "#0EA5E9",
  "#10B981",
  "#F59E0B",
  "#F43F5E",
  "#8B5CF6",
  "#14B8A6",
  "#6366F1",
];

function compactInr(value) {
  const n = Number(value || 0);
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(1)}Cr`;
  if (n >= 100000) return `₹${(n / 100000).toFixed(1)}L`;
  if (n >= 1000) return `₹${(n / 1000).toFixed(0)}k`;
  return `₹${n}`;
}

function ChartCard({ title, subtitle, children, empty, emptyText }) {
  return (
    <div className="rounded-xl border border-slate-200/80 bg-white p-4 dark:border-slate-700/60 dark:bg-[#1C2536]">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-white">
            {title}
          </h3>
          {subtitle && (
            <p className="text-[11.5px] text-slate-400 dark:text-slate-500">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {empty ? (
        <div className="flex h-56 items-center justify-center text-xs text-slate-400">
          {emptyText || "No data available for this period."}
        </div>
      ) : (
        <div className="h-56 w-full">{children}</div>
      )}
    </div>
  );
}

export function AttendanceTrendChart({
  data = [],
  title = "Attendance Trend",
  subtitle = "Unique employees present per day",
}) {
  const empty = !data.length || data.every((d) => !d.present);
  return (
    <ChartCard
      title={title}
      subtitle={subtitle}
      empty={empty}
      emptyText="No attendance sessions recorded yet in this period."
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="sarjanAttFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#753CEF" stopOpacity={0.28} />
              <stop offset="95%" stopColor="#753CEF" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: "#94A3B8" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11, fill: "#94A3B8" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              borderRadius: 10,
              border: "1px solid rgba(148,163,184,0.25)",
              fontSize: 12,
            }}
            formatter={(val) => [`${val} present`, "Workforce"]}
          />
          <Area
            type="monotone"
            dataKey="present"
            stroke="#753CEF"
            strokeWidth={2}
            fill="url(#sarjanAttFill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function SiteWalletBarChart({
  data = [],
  title = "Site Wallet Balance vs Monthly Spend",
  subtitle = "Top active sites by available balance",
}) {
  const empty = !data.length;
  return (
    <ChartCard
      title={title}
      subtitle={subtitle}
      empty={empty}
      emptyText="No site wallets provisioned yet."
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} vertical={false} />
          <XAxis
            dataKey="siteName"
            tick={{ fontSize: 11, fill: "#94A3B8" }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) =>
              typeof v === "string" && v.length > 14 ? `${v.slice(0, 13)}…` : v
            }
          />
          <YAxis
            tickFormatter={compactInr}
            tick={{ fontSize: 11, fill: "#94A3B8" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              borderRadius: 10,
              border: "1px solid rgba(148,163,184,0.25)",
              fontSize: 12,
            }}
            formatter={(val, name) => [
              formatInr(val),
              name === "balance" ? "Current Balance" : "Monthly Spend",
            ]}
          />
          <Bar dataKey="balance" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={28} />
          <Bar dataKey="monthlySpend" fill="#753CEF" radius={[6, 6, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function AccountHeadChart({ data = [] }) {
  const empty = !data.length;
  return (
    <ChartCard
      title="Expenses by Account Head"
      subtitle="Month-to-date cash voucher breakdown"
      empty={empty}
      emptyText="No voucher expenses posted this month."
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 4, right: 20, left: 8, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} horizontal={false} />
          <XAxis
            type="number"
            tickFormatter={compactInr}
            tick={{ fontSize: 11, fill: "#94A3B8" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={110}
            tick={{ fontSize: 11, fill: "#94A3B8" }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) =>
              typeof v === "string" && v.length > 15 ? `${v.slice(0, 14)}…` : v
            }
          />
          <Tooltip
            contentStyle={{
              borderRadius: 10,
              border: "1px solid rgba(148,163,184,0.25)",
              fontSize: 12,
            }}
            formatter={(val) => [formatInr(val), "Spend"]}
          />
          <Bar dataKey="amount" radius={[0, 6, 6, 0]} maxBarSize={22}>
            {data.map((entry, idx) => (
              <Cell key={entry.accountHeadId || idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function DailyExpenseChart({
  data = [],
  title = "Daily Site Spend",
  subtitle = "Posted expenses per day",
}) {
  const empty = !data.length || data.every((d) => !d.amount);
  return (
    <ChartCard
      title={title}
      subtitle={subtitle}
      empty={empty}
      emptyText="No expenses posted in this period."
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: "#94A3B8" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tickFormatter={compactInr}
            tick={{ fontSize: 11, fill: "#94A3B8" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              borderRadius: 10,
              border: "1px solid rgba(148,163,184,0.25)",
              fontSize: 12,
            }}
            formatter={(val) => [formatInr(val), "Spend"]}
          />
          <Bar dataKey="amount" fill="#F59E0B" radius={[6, 6, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
