import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  IconChartBar,
  IconClock,
  IconDownload,
  IconEye,
  IconList,
  IconReceipt,
} from "@tabler/icons-react";
import FuelDetailDrawer from "../components/FuelDetailDrawer";
import { toast } from "sonner";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import SlidingTabs from "@components/ui/SlidingTabs";
import DataTable from "@components/ui/DataTable";
import StatusBadge from "@components/ui/StatusBadge";
import RefreshButton from "@components/ui/RefreshButton";
import { SelectField } from "@components/fields/SelectField";
import { InputField } from "@components/fields/InputField";
import machineryFuelApi from "@store/api/machineryFuel.api";
import { extractList } from "@utils/api.utils";
import { extractApiError } from "@utils/error.handlers";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";
import { ROUTES } from "@constants/routes";
import {
  FUEL_ERROR_HINTS,
  LEDGER_ENTRY_TYPE_OPTIONS,
  LEDGER_ENTRY_TYPE_TONES,
  RECEIPT_STATUS_TONES,
  formatFuelInr,
  formatLitres,
} from "../fuel.constants";

function showFuelError(err, fallback) {
  const code = err?.response?.data?.error?.code;
  toast.error(FUEL_ERROR_HINTS[code] || extractApiError(err, fallback));
}

export default function FuelStorageDetailsPage() {
  const { storageId } = useParams();
  const [tab, setTab] = useState("ledger");
  const [storage, setStorage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [ledger, setLedger] = useState([]);
  const [detailTarget, setDetailTarget] = useState(null);
  const [entryType, setEntryType] = useState("ALL");
  const [ledgerCursor, setLedgerCursor] = useState(null);

  const [receipts, setReceipts] = useState([]);

  const [asOfDate, setAsOfDate] = useState(new Date().toISOString().slice(0, 16));
  const [positions, setPositions] = useState({ current: null, asPosted: null, asObserved: null });

  const [summaryRange, setSummaryRange] = useState(() => ({
    from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    to: new Date().toISOString().slice(0, 10),
  }));
  const [summaryData, setSummaryData] = useState(null);

  const loadStorage = useCallback(async () => {
    if (!storageId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await machineryFuelApi.getStorageApi(storageId);
      setStorage(res.data?.storage ?? res.data);
    } catch (err) {
      setError(extractApiError(err, "Failed to load fuel storage"));
    } finally {
      setLoading(false);
    }
  }, [storageId]);

  const loadLedger = useCallback(
    async (cursor = null) => {
      if (!storageId) return;
      try {
        const res = await machineryFuelApi.listLedgerApi({
          storageId,
          params: {
            limit: 50,
            ...(entryType !== "ALL" ? { entryType } : {}),
            ...(cursor ? { cursor } : {}),
          },
        });
        const items = extractList(res.data, "items");
        setLedger((prev) => (cursor ? [...prev, ...items] : items));
        setLedgerCursor(res.data?.nextCursor ?? null);
      } catch (err) {
        showFuelError(err, "Failed to load ledger");
      }
    },
    [storageId, entryType]
  );

  const loadReceipts = useCallback(async () => {
    if (!storageId) return;
    try {
      const res = await machineryFuelApi.listReceiptsApi({
        storageId,
        params: { limit: 50 },
      });
      setReceipts(extractList(res.data, "items"));
    } catch (err) {
      showFuelError(err, "Failed to load receipts");
    }
  }, [storageId]);

  const loadPositions = useCallback(async () => {
    if (!storageId) return;
    try {
      const iso = new Date(asOfDate).toISOString();
      const [cur, posted, observed] = await Promise.all([
        machineryFuelApi.getPositionApi({ storageId }),
        machineryFuelApi.getPositionApi({ storageId, params: { asOfPostedAt: iso } }),
        machineryFuelApi.getPositionApi({ storageId, params: { asOfObservedAt: iso } }),
      ]);
      setPositions({
        current: cur.data,
        asPosted: posted.data,
        asObserved: observed.data,
      });
    } catch (err) {
      showFuelError(err, "Failed to load stock positions");
    }
  }, [storageId, asOfDate]);

  useEffect(() => {
    if (!storageId) return undefined;
    let cancelled = false;
    machineryFuelApi
      .getStorageApi(storageId)
      .then((res) => {
        if (!cancelled) {
          setStorage(res.data?.storage ?? res.data);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(extractApiError(err, "Failed to load fuel storage"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [storageId]);

  const loadSummary = useCallback(async () => {
    if (!storageId) return;
    try {
      const res = await machineryFuelApi.getSummaryApi({
        storageId,
        params: {
          ...(summaryRange.from ? { from: summaryRange.from } : {}),
          ...(summaryRange.to ? { to: summaryRange.to } : {}),
        },
      });
      setSummaryData(res.data);
    } catch (err) {
      showFuelError(err, "Failed to load period summary");
    }
  }, [storageId, summaryRange.from, summaryRange.to]);

  useEffect(() => {
    if (!storageId) return undefined;
    let cancelled = false;
    if (tab === "ledger") {
      machineryFuelApi
        .listLedgerApi({
          storageId,
          params: { limit: 50, ...(entryType !== "ALL" ? { entryType } : {}) },
        })
        .then((res) => {
          if (!cancelled) {
            setLedger(extractList(res.data, "items"));
            setLedgerCursor(res.data?.nextCursor ?? null);
          }
        })
        .catch((err) => {
          if (!cancelled) showFuelError(err, "Failed to load ledger");
        });
    } else if (tab === "receipts") {
      machineryFuelApi
        .listReceiptsApi({ storageId, params: { limit: 50 } })
        .then((res) => {
          if (!cancelled) setReceipts(extractList(res.data, "items"));
        })
        .catch((err) => {
          if (!cancelled) showFuelError(err, "Failed to load receipts");
        });
    } else if (tab === "position") {
      const iso = new Date(asOfDate).toISOString();
      Promise.all([
        machineryFuelApi.getPositionApi({ storageId }),
        machineryFuelApi.getPositionApi({ storageId, params: { asOfPostedAt: iso } }),
        machineryFuelApi.getPositionApi({ storageId, params: { asOfObservedAt: iso } }),
      ])
        .then(([cur, posted, observed]) => {
          if (!cancelled) {
            setPositions({
              current: cur.data,
              asPosted: posted.data,
              asObserved: observed.data,
            });
          }
        })
        .catch((err) => {
          if (!cancelled) showFuelError(err, "Failed to load stock positions");
        });
    } else if (tab === "summary") {
      machineryFuelApi
        .getSummaryApi({
          storageId,
          params: {
            ...(summaryRange.from ? { from: summaryRange.from } : {}),
            ...(summaryRange.to ? { to: summaryRange.to } : {}),
          },
        })
        .then((res) => {
          if (!cancelled) setSummaryData(res.data);
        })
        .catch((err) => {
          if (!cancelled) showFuelError(err, "Failed to load period summary");
        });
    }
    return () => {
      cancelled = true;
    };
  }, [tab, storageId, entryType, asOfDate, summaryRange.from, summaryRange.to]);

  const handleExportCsv = () => {
    if (!ledger.length) return;
    const header = ["Seq", "Type", "In (L)", "Out (L)", "Balance After (L)", "Effective At", "Posted At"];
    const rows = ledger.map((e) => [
      e.postingSeq ?? "",
      e.entryType ?? "",
      e.quantityInLitres ?? "0",
      e.quantityOutLitres ?? "0",
      e.balanceAfterLitres ?? "",
      e.effectiveAt ?? "",
      e.postedAt ?? e.createdAt ?? "",
    ]);
    const csv = [header, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fuel-ledger-${storage?.code || storageId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs = [
    { key: "ledger", label: "Ledger", icon: IconList },
    { key: "summary", label: "Period Summary", icon: IconChartBar },
    { key: "position", label: "Position Check", icon: IconClock },
    { key: "receipts", label: "Receipts", icon: IconReceipt },
  ];

  const ledgerColumns = [
    {
      key: "postingSeq",
      header: "Seq",
      render: (e) => <span className="font-mono text-xs tabular-nums">#{e.postingSeq}</span>,
    },
    {
      key: "entryType",
      header: "Entry Type",
      render: (e) => (
        <StatusBadge
          label={formatText(e.entryType || "")}
          tone={LEDGER_ENTRY_TYPE_TONES[e.entryType] || "slate"}
          size="xs"
        />
      ),
    },
    {
      key: "in",
      header: "In (L)",
      align: "right",
      render: (e) => (
        <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
          {Number(e.quantityInLitres || 0) > 0 ? `+${formatLitres(e.quantityInLitres)}` : "—"}
        </span>
      ),
    },
    {
      key: "out",
      header: "Out (L)",
      align: "right",
      render: (e) => (
        <span className="text-xs font-medium text-amber-600 dark:text-amber-400 tabular-nums">
          {Number(e.quantityOutLitres || 0) > 0 ? `-${formatLitres(e.quantityOutLitres)}` : "—"}
        </span>
      ),
    },
    {
      key: "balance",
      header: "Balance After",
      align: "right",
      render: (e) => (
        <span className="text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums">
          {formatLitres(e.balanceAfterLitres)}
        </span>
      ),
    },
    {
      key: "effectiveAt",
      header: "Effective / Posted",
      render: (e) => (
        <div className="text-[11px] tabular-nums">
          <span className="block text-slate-700 dark:text-slate-300">
            {e.effectiveAt ? formatDate(e.effectiveAt) : "—"}
          </span>
          <span className="block text-slate-400">
            Posted: {e.postedAt || e.createdAt ? formatDate(e.postedAt || e.createdAt) : "—"}
          </span>
        </div>
      ),
    },
  ];

  const receiptColumns = [
    {
      key: "challan",
      header: "Challan / Supplier",
      render: (r) => (
        <div className="text-xs">
          <span className="block font-semibold text-slate-800 dark:text-slate-100">
            {r.supplierName || "Supplier Delivery"}
          </span>
          <span className="block font-mono text-[11px] text-slate-400">
            {r.challanNumber || r.invoiceNumber || "—"}
          </span>
        </div>
      ),
    },
    {
      key: "qty",
      header: "Actual / Stated",
      align: "right",
      render: (r) => (
        <div className="text-xs text-right tabular-nums">
          <span className="block font-semibold">{formatLitres(r.actualQuantityLitres)}</span>
          {r.statedQuantityLitres != null && (
            <span className="block text-[10px] text-slate-400">
              Stated: {formatLitres(r.statedQuantityLitres)}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "price",
      header: "Total (INR)",
      align: "right",
      render: (r) => (
        <span className="text-xs tabular-nums">
          {r.totalPriceInr != null ? formatFuelInr(r.totalPriceInr) : "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <StatusBadge
          label={formatText(r.status)}
          tone={RECEIPT_STATUS_TONES[r.status] || "slate"}
          size="xs"
        />
      ),
    },
  ];

  const balance = Number(storage?.postedBalanceLitres || 0);
  const threshold = Number(storage?.lowStockThresholdLitres || 0);
  const capacity = Number(storage?.measuredCapacityLitres || 0);
  const fillPct = capacity > 0 ? Math.min(100, Math.round((balance / capacity) * 100)) : 0;

  return (
    <div className="space-y-5">
      <PageHeaderBanner
        title={storage ? `${storage.name} (${storage.code})` : "Fuel Storage"}
        description={storage?.locationText || "Storage ledger, backdating position check, and supplier receipts."}
        breadcrumbs={[
          { label: "Machinery", to: ROUTES.MACHINERY.ROOT },
          { label: "Fuel Storages", to: ROUTES.MACHINERY.FUEL_STORAGES },
          { label: storage?.code || "Details" },
        ]}
      />

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {storage && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                Posted Balance
              </span>
              <span className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {formatLitres(storage.postedBalanceLitres)}
              </span>
              {capacity > 0 && (
                <span className="ml-2 text-xs text-slate-400">
                  of {formatLitres(capacity)} ({fillPct}%)
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                label={storage.active ? "Active" : "Inactive"}
                tone={storage.active ? "emerald" : "slate"}
              />
              <StatusBadge
                label={storage.initializedAt ? "Initialized" : "Needs Opening"}
                tone={storage.initializedAt ? "indigo" : "amber"}
              />
              <RefreshButton
                onClick={() => {
                  loadStorage();
                  if (tab === "ledger") loadLedger();
                  if (tab === "receipts") loadReceipts();
                  if (tab === "summary") loadSummary();
                  if (tab === "position") loadPositions();
                }}
                loading={loading}
              />
            </div>
          </div>
          {capacity > 0 && (
            <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className={`h-full rounded-full transition-all ${
                  threshold > 0 && balance <= threshold ? "bg-rose-500" : "bg-indigo-600"
                }`}
                style={{ width: `${fillPct}%` }}
              />
            </div>
          )}
        </div>
      )}

      <SlidingTabs
        variant="underline"
        ariaLabel="Storage sections"
        value={tab}
        onChange={setTab}
        tabs={tabs.map((t) => ({
          value: t.key,
          label: t.label,
          icon: t.icon,
        }))}
      />

      {tab === "ledger" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="w-60">
              <SelectField
                id="ledger-type"
                label="Entry Type"
                value={entryType}
                onChange={(e) => setEntryType(e.target.value)}
                options={LEDGER_ENTRY_TYPE_OPTIONS}
              />
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!ledger.length}
              className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
            >
              <IconDownload size={14} />
              <span>Export CSV</span>
            </button>
          </div>
          <DataTable
            columns={ledgerColumns}
            data={ledger}
            actions={[
              {
                label: "Details",
                icon: IconEye,
                onClick: (entry) =>
                  setDetailTarget({
                    title: `Ledger Entry — ${formatText(entry.entryType)}`,
                    loadDetail: () => machineryFuelApi.getLedgerEntryApi(entry.id),
                  }),
              },
            ]}
            loading={loading}
            empty={{
              icon: IconList,
              title: "No Ledger Entries",
              description: "Initialize opening balance or post a receipt to append entries.",
            }}
          />
          {ledgerCursor && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => loadLedger(ledgerCursor)}
                className="btn btn-outline btn-sm"
              >
                Load More
              </button>
            </div>
          )}
        </div>
      )}

      {tab === "summary" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <InputField
              id="sum-from"
              label="From"
              type="date"
              value={summaryRange.from}
              onChange={(e) => setSummaryRange((r) => ({ ...r, from: e.target.value }))}
            />
            <InputField
              id="sum-to"
              label="To"
              type="date"
              value={summaryRange.to}
              onChange={(e) => setSummaryRange((r) => ({ ...r, to: e.target.value }))}
            />
            <button type="button" onClick={loadSummary} className="btn btn-primary btn-sm">
              Load Summary
            </button>
          </div>
          {summaryData && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50/70 p-5 dark:bg-slate-800/35">
                  <span className="block text-xs text-slate-500">Opening Balance</span>
                  <span className="mt-1 block text-xl font-bold tabular-nums">
                    {formatLitres(summaryData.openingBalanceLitres)}
                  </span>
                </div>
                <div className="rounded-xl bg-slate-50/70 p-5 dark:bg-slate-800/35">
                  <span className="block text-xs text-slate-500">Closing Balance</span>
                  <span className="mt-1 block text-xl font-bold tabular-nums">
                    {formatLitres(summaryData.closingBalanceLitres)}
                  </span>
                </div>
              </div>
              <DataTable
                columns={[
                  { key: "entryType", header: "Movement Type", render: (r) => <StatusBadge label={formatText(r.entryType)} tone={LEDGER_ENTRY_TYPE_TONES[r.entryType] || "slate"} size="xs" /> },
                  { key: "count", header: "Entries", align: "right", render: (r) => <span className="text-xs tabular-nums">{r.count ?? 0}</span> },
                  { key: "in", header: "Total In (L)", align: "right", render: (r) => <span className="text-xs text-emerald-600 tabular-nums">{formatLitres(r.totalInLitres ?? 0)}</span> },
                  { key: "out", header: "Total Out (L)", align: "right", render: (r) => <span className="text-xs text-amber-600 tabular-nums">{formatLitres(r.totalOutLitres ?? 0)}</span> },
                ]}
                data={summaryData.byType || []}
                empty={{ icon: IconChartBar, title: "No Movements in Period", description: "Adjust the date range to view movement totals." }}
              />
            </>
          )}
        </div>
      )}

      {tab === "position" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-64">
              <InputField
                id="pos-asof"
                label="Compare As Of"
                type="datetime-local"
                value={asOfDate}
                onChange={(e) => setAsOfDate(e.target.value)}
              />
            </div>
            <button type="button" onClick={loadPositions} className="btn btn-primary btn-sm">
              Check Position
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                label: "Current Balance",
                val:
                  positions.current?.current?.balanceLitres ??
                  positions.current?.balanceLitres ??
                  positions.current?.postedBalanceLitres,
              },
              {
                label: "As Posted",
                val:
                  positions.asPosted?.asPosted?.balanceLitres ??
                  positions.asPosted?.balanceLitres ??
                  positions.asPosted?.postedBalanceLitres,
              },
              {
                label: "As Observed",
                val:
                  positions.asObserved?.asObserved?.balanceLitres ??
                  positions.asObserved?.balanceLitres ??
                  positions.asObserved?.postedBalanceLitres,
              },
            ].map((c) => (
              <div
                key={c.label}
                className="rounded-xl bg-slate-50/70 p-5 dark:bg-slate-800/35"
              >
                <span className="block text-xs text-slate-500 dark:text-slate-400">{c.label}</span>
                <span className="mt-1 block text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                  {formatLitres(c.val)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "receipts" && (
        <DataTable
          columns={receiptColumns}
          data={receipts}
          loading={loading}
          empty={{
            icon: IconReceipt,
            title: "No Supplier Receipts",
            description: "Record deliveries from the Receipts & Transfers page.",
          }}
        />
      )}

      <FuelDetailDrawer
        isOpen={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title={detailTarget?.title}
        loadDetail={detailTarget?.loadDetail}
      />
    </div>
  );
}
