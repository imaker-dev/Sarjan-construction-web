import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  IconAdjustments,
  IconAlertTriangle,
  IconArrowBackUp,
  IconCheck,
  IconEye,
  IconGavel,
  IconPlus,
  IconRefresh,
  IconScale,
  IconWifiOff,
} from "@tabler/icons-react";
import { toast } from "sonner";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import SlidingTabs from "@components/ui/SlidingTabs";
import DataTable from "@components/ui/DataTable";
import StatusBadge from "@components/ui/StatusBadge";
import ModalBasic from "@components/ui/ModalBasic";
import PermissionLock from "@components/ui/PermissionLock";
import RefreshButton from "@components/ui/RefreshButton";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import { fetchFuelAlerts, fetchFuelStorages } from "@store/slices/machineryFuel.slice";
import { listMachines } from "@store/slices/machinery.slice";
import machineryFuelApi from "@store/api/machineryFuel.api";
import FuelDetailDrawer from "../components/FuelDetailDrawer";
import useAccess from "@hooks/useAccess";
import { PERMISSIONS } from "@constants/permissions";
import { extractList } from "@utils/api.utils";
import { extractApiError } from "@utils/error.handlers";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";
import {
  ALERT_STATUS_OPTIONS,
  ALERT_STATUS_TONES,
  FUEL_DISPUTE_RESOLUTION_OPTIONS,
  FUEL_DISPUTE_STATUS_TONES,
  FUEL_ERROR_HINTS,
  MEASUREMENT_METHOD_OPTIONS,
  formatLitres,
  newIdemKey,
  stripEmpty,
} from "../fuel.constants";

function showFuelError(err, fallback) {
  const code = err?.response?.data?.error?.code;
  toast.error(FUEL_ERROR_HINTS[code] || extractApiError(err, fallback));
}

const DECISION_TONES = {
  RECORDED: "sky",
  PENDING_APPROVAL: "amber",
  APPROVED: "emerald",
  ACCEPTED: "emerald",
  REJECTED: "rose",
  OPEN: "rose",
  RETRYING: "amber",
  RESOLVED: "emerald",
};

export default function FuelReconciliationPage() {
  const dispatch = useDispatch();
  const { can } = useAccess();
  const canManage = can({ permissions: [PERMISSIONS.MACHINERY.FUEL_MANAGE] });
  const { storages, alerts, isLoadingAlerts, alertsError } = useSelector((s) => s.machineryFuel);
  const { machines } = useSelector((s) => s.machinery);
  const dieselMachines = useMemo(
    () => machines.filter((m) => !m.energyType || ["DIESEL", "HYBRID"].includes(m.energyType)),
    [machines]
  );

  const [tab, setTab] = useState("alerts");
  const [statusFilter, setStatusFilter] = useState("OPEN");
  const [selectedStorageId, setSelectedStorageId] = useState("");
  const effectiveStorageId = selectedStorageId || storages[0]?.id || "";

  const [rows, setRows] = useState([]);
  const [detailTarget, setDetailTarget] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Reference lookup lists for dropdown selectors (no raw UUID entry)
  const [refCounts, setRefCounts] = useState([]);
  const [refLedger, setRefLedger] = useState([]);
  const [refReturns, setRefReturns] = useState([]);
  const [refAdjustments, setRefAdjustments] = useState([]);
  const [refReversals, setRefReversals] = useState([]);

  // Modals
  const [resolveTarget, setResolveTarget] = useState(null);
  const [resolveForm, setResolveForm] = useState({
    resolution: "NO_STOCK_MOVEMENT",
    linkedReturnId: "",
    linkedAdjustmentId: "",
    linkedReversalId: "",
    resolutionNote: "",
  });

  const [countOpen, setCountOpen] = useState(false);
  const [countForm, setCountForm] = useState({
    countedAt: new Date().toISOString().slice(0, 16),
    observedQuantityLitres: "",
    measurementMethod: "DIP_ROD",
    note: "",
  });
  const [countReviewTarget, setCountReviewTarget] = useState(null);
  const [countReviewForm, setCountReviewForm] = useState({ outcome: "ACCEPTED", note: "" });

  const [adjOpen, setAdjOpen] = useState(false);
  const [adjForm, setAdjForm] = useState({ kind: "LOSS", quantityLitres: "", reasonText: "", countId: "" });
  const [adjDecideTarget, setAdjDecideTarget] = useState(null);
  const [adjDecideForm, setAdjDecideForm] = useState({ outcome: "APPROVED", note: "" });

  const [revOpen, setRevOpen] = useState(false);
  const [revForm, setRevForm] = useState({ targetLedgerEntryId: "", reasonText: "" });
  const [revDecideTarget, setRevDecideTarget] = useState(null);
  const [revDecideForm, setRevDecideForm] = useState({ outcome: "APPROVED", note: "" });

  const [reconResolveTarget, setReconResolveTarget] = useState(null);
  const [reconResolveForm, setReconResolveForm] = useState({
    resolution: "NO_LONGER_REQUIRED",
    linkedAdjustmentId: "",
    resolutionNote: "",
  });

  const [reconCreateOpen, setReconCreateOpen] = useState(false);
  const [reconCreateForm, setReconCreateForm] = useState({
    storageId: "",
    machineId: "",
    quantityLitres: "",
    declaredDispensedAt: new Date().toISOString().slice(0, 16),
    recipientNameText: "",
    directIssueReason: "",
    reasonText: "",
  });

  useEffect(() => {
    if (!storages.length) dispatch(fetchFuelStorages({ limit: 50 }));
    if (!machines.length) dispatch(listMachines({ limit: 100 }));
  }, [dispatch, storages.length, machines.length]);

  useEffect(() => {
    if (!effectiveStorageId) return undefined;
    let cancelled = false;
    Promise.all([
      machineryFuelApi.listCountsApi({ storageId: effectiveStorageId, params: { limit: 50 } }),
      machineryFuelApi.listLedgerApi({ storageId: effectiveStorageId, params: { limit: 50 } }),
      machineryFuelApi.listStorageReturnsApi({ storageId: effectiveStorageId, params: { limit: 50 } }),
      machineryFuelApi.listAdjustmentsApi({ storageId: effectiveStorageId, params: { limit: 50 } }),
      machineryFuelApi.listReversalsApi({ storageId: effectiveStorageId, params: { limit: 50 } }),
    ])
      .then(([cnt, led, ret, adj, rev]) => {
        if (!cancelled) {
          setRefCounts(extractList(cnt.data, "items"));
          setRefLedger(extractList(led.data, "items"));
          setRefReturns(extractList(ret.data, "items"));
          setRefAdjustments(extractList(adj.data, "items"));
          setRefReversals(extractList(rev.data, "items"));
        }
      })
      .catch(() => {
        // Optional dropdown lookup — individual tabs report their own errors
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveStorageId]);

  const loadAlerts = useCallback(() => {
    dispatch(fetchFuelAlerts({ ...(statusFilter !== "ALL" ? { status: statusFilter } : {}), limit: 100 }));
  }, [dispatch, statusFilter]);

  const refresh = useCallback(async () => {
    if (tab === "alerts") {
      loadAlerts();
      return;
    }
    setLoading(true);
    try {
      if (tab === "disputes") {
        const res = await machineryFuelApi.listDisputesApi({
          ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
          limit: 50,
        });
        setRows(extractList(res.data, "items"));
      } else if (tab === "counts" && effectiveStorageId) {
        const res = await machineryFuelApi.listCountsApi({
          storageId: effectiveStorageId,
          params: { limit: 50 },
        });
        setRows(extractList(res.data, "items"));
      } else if (tab === "adjustments" && effectiveStorageId) {
        const res = await machineryFuelApi.listAdjustmentsApi({
          storageId: effectiveStorageId,
          params: { limit: 50 },
        });
        setRows(extractList(res.data, "items"));
      } else if (tab === "reversals" && effectiveStorageId) {
        const res = await machineryFuelApi.listReversalsApi({
          storageId: effectiveStorageId,
          params: { limit: 50 },
        });
        setRows(extractList(res.data, "items"));
      } else if (tab === "offline") {
        const res = await machineryFuelApi.listReconCasesApi({
          ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
          limit: 50,
        });
        setRows(extractList(res.data, "items"));
      } else {
        setRows([]);
      }
    } catch (err) {
      showFuelError(err, "Failed to load records");
    } finally {
      setLoading(false);
    }
  }, [tab, statusFilter, effectiveStorageId, loadAlerts]);

  useEffect(() => {
    if (tab === "alerts") {
      loadAlerts();
      return undefined;
    }
    let cancelled = false;
    const run = async () => {
      try {
        if (tab === "disputes") {
          const res = await machineryFuelApi.listDisputesApi({
            ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
            limit: 50,
          });
          if (!cancelled) setRows(extractList(res.data, "items"));
        } else if (tab === "counts" && effectiveStorageId) {
          const res = await machineryFuelApi.listCountsApi({
            storageId: effectiveStorageId,
            params: { limit: 50 },
          });
          if (!cancelled) setRows(extractList(res.data, "items"));
        } else if (tab === "adjustments" && effectiveStorageId) {
          const res = await machineryFuelApi.listAdjustmentsApi({
            storageId: effectiveStorageId,
            params: { limit: 50 },
          });
          if (!cancelled) setRows(extractList(res.data, "items"));
        } else if (tab === "reversals" && effectiveStorageId) {
          const res = await machineryFuelApi.listReversalsApi({
            storageId: effectiveStorageId,
            params: { limit: 50 },
          });
          if (!cancelled) setRows(extractList(res.data, "items"));
        } else if (tab === "offline") {
          const res = await machineryFuelApi.listReconCasesApi({
            ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
            limit: 50,
          });
          if (!cancelled) setRows(extractList(res.data, "items"));
        } else if (!cancelled) {
          setRows([]);
        }
      } catch (err) {
        if (!cancelled) showFuelError(err, "Failed to load records");
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [tab, statusFilter, effectiveStorageId, loadAlerts]);

  const handleAck = useCallback(
    async (episode) => {
      try {
        await machineryFuelApi.acknowledgeAlertApi({ episodeId: episode.id, values: {} });
        toast.success("Low-stock alert acknowledged.");
        loadAlerts();
      } catch (err) {
        showFuelError(err, "Failed to acknowledge alert");
      }
    },
    [loadAlerts]
  );

  const handleResolveDispute = async (e) => {
    e.preventDefault();
    if (!resolveTarget) return;
    if (resolveForm.resolution === "NO_STOCK_MOVEMENT" && resolveForm.resolutionNote.trim().length < 10) {
      toast.error("Provide a note of at least 10 characters.");
      return;
    }
    setSubmitting(true);
    try {
      await machineryFuelApi.resolveDisputeApi({
        disputeId: resolveTarget.id,
        values: stripEmpty({
          resolution: resolveForm.resolution,
          linkedReturnId: resolveForm.resolution === "RETURN_LINKED" ? resolveForm.linkedReturnId.trim() : undefined,
          linkedAdjustmentId: resolveForm.resolution === "ADJUSTMENT_LINKED" ? resolveForm.linkedAdjustmentId.trim() : undefined,
          linkedReversalId: resolveForm.resolution === "REVERSAL_LINKED" ? resolveForm.linkedReversalId.trim() : undefined,
          resolutionNote: resolveForm.resolutionNote.trim(),
          expectedVersion: resolveTarget.version ?? 0,
          idempotencyKey: newIdemKey("resolve-dispute"),
        }),
      });
      toast.success("Dispute resolved.");
      setResolveTarget(null);
      refresh();
    } catch (err) {
      showFuelError(err, "Failed to resolve dispute");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordCount = async (e) => {
    e.preventDefault();
    if (!effectiveStorageId || countForm.observedQuantityLitres === "") return;
    setSubmitting(true);
    try {
      await machineryFuelApi.recordCountApi({
        storageId: effectiveStorageId,
        values: stripEmpty({
          countedAt: new Date(countForm.countedAt).toISOString(),
          observedQuantityLitres: Number(countForm.observedQuantityLitres),
          measurementMethod: countForm.measurementMethod,
          note: countForm.note.trim(),
          idempotencyKey: newIdemKey("count"),
        }),
      });
      toast.success("Physical count recorded.");
      setCountOpen(false);
      setCountForm({ countedAt: new Date().toISOString().slice(0, 16), observedQuantityLitres: "", measurementMethod: "DIP_ROD", note: "" });
      refresh();
    } catch (err) {
      showFuelError(err, "Failed to record count");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewCount = async (e) => {
    e.preventDefault();
    if (!countReviewTarget) return;
    setSubmitting(true);
    try {
      await machineryFuelApi.reviewCountApi({
        countId: countReviewTarget.id,
        values: stripEmpty({
          outcome: countReviewForm.outcome,
          note: countReviewForm.note.trim(),
          idempotencyKey: newIdemKey("review-count"),
        }),
      });
      toast.success("Count review recorded.");
      setCountReviewTarget(null);
      refresh();
    } catch (err) {
      showFuelError(err, "Failed to review count");
    } finally {
      setSubmitting(false);
    }
  };

  const handleProposeAdj = async (e) => {
    e.preventDefault();
    if (!effectiveStorageId || !adjForm.quantityLitres || !adjForm.reasonText.trim()) return;
    setSubmitting(true);
    try {
      await machineryFuelApi.proposeAdjustmentApi({
        storageId: effectiveStorageId,
        values: stripEmpty({
          kind: adjForm.kind,
          quantityLitres: Number(adjForm.quantityLitres),
          reasonText: adjForm.reasonText.trim(),
          countId: adjForm.countId.trim() || undefined,
          idempotencyKey: newIdemKey("adj"),
        }),
      });
      toast.success("Adjustment proposal submitted.");
      setAdjOpen(false);
      setAdjForm({ kind: "LOSS", quantityLitres: "", reasonText: "", countId: "" });
      refresh();
    } catch (err) {
      showFuelError(err, "Failed to propose adjustment");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecideAdj = async (e) => {
    e.preventDefault();
    if (!adjDecideTarget) return;
    setSubmitting(true);
    try {
      await machineryFuelApi.decideAdjustmentApi({
        adjustmentId: adjDecideTarget.id,
        values: stripEmpty({
          outcome: adjDecideForm.outcome,
          note: adjDecideForm.note.trim(),
          expectedVersion: adjDecideTarget.version ?? 0,
          idempotencyKey: newIdemKey("dec-adj"),
        }),
      });
      toast.success("Adjustment decision recorded.");
      setAdjDecideTarget(null);
      refresh();
    } catch (err) {
      showFuelError(err, "Failed to decide adjustment");
    } finally {
      setSubmitting(false);
    }
  };

  const handleProposeRev = async (e) => {
    e.preventDefault();
    if (!effectiveStorageId || !revForm.targetLedgerEntryId.trim() || revForm.reasonText.trim().length < 10) {
      toast.error("Ledger entry ID and a reason (min 10 chars) are required.");
      return;
    }
    setSubmitting(true);
    try {
      await machineryFuelApi.proposeReversalApi({
        storageId: effectiveStorageId,
        values: {
          targetLedgerEntryId: revForm.targetLedgerEntryId.trim(),
          reasonText: revForm.reasonText.trim(),
          idempotencyKey: newIdemKey("rev"),
        },
      });
      toast.success("Reversal proposal submitted.");
      setRevOpen(false);
      setRevForm({ targetLedgerEntryId: "", reasonText: "" });
      refresh();
    } catch (err) {
      showFuelError(err, "Failed to propose reversal");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecideRev = async (e) => {
    e.preventDefault();
    if (!revDecideTarget) return;
    setSubmitting(true);
    try {
      await machineryFuelApi.decideReversalApi({
        reversalId: revDecideTarget.id,
        values: stripEmpty({
          outcome: revDecideForm.outcome,
          note: revDecideForm.note.trim(),
          expectedVersion: revDecideTarget.version ?? 0,
          idempotencyKey: newIdemKey("dec-rev"),
        }),
      });
      toast.success("Reversal decision recorded.");
      setRevDecideTarget(null);
      refresh();
    } catch (err) {
      showFuelError(err, "Failed to decide reversal");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetryRecon = useCallback(
    async (c) => {
      try {
        const res = await machineryFuelApi.retryReconCaseApi({
          caseId: c.id,
          values: { idempotencyKey: newIdemKey("retry-recon") },
        });
        toast.info(res.data?.outcome === "POSTED" ? "Offline issue posted!" : `Retry result: ${res.data?.outcome || "still open"}`);
        refresh();
      } catch (err) {
        showFuelError(err, "Failed to retry reconciliation case");
      }
    },
    [refresh]
  );

  const handleCreateRecon = async (e) => {
    e.preventDefault();
    const sId = reconCreateForm.storageId || effectiveStorageId;
    if (!sId || !reconCreateForm.machineId || !reconCreateForm.quantityLitres) {
      toast.error("Storage, machine, and quantity are required.");
      return;
    }
    if (reconCreateForm.reasonText.trim().length < 20) {
      toast.error("Reason must be at least 20 characters.");
      return;
    }
    setSubmitting(true);
    try {
      const dispensedIso = new Date(reconCreateForm.declaredDispensedAt).toISOString();
      const qty = Number(reconCreateForm.quantityLitres);
      await machineryFuelApi.createReconCaseApi({
        storageId: sId,
        machineId: reconCreateForm.machineId,
        quantityLitres: qty,
        declaredDispensedAt: dispensedIso,
        declaredPayload: stripEmpty({
          storageId: sId,
          machineId: reconCreateForm.machineId,
          quantityLitres: qty,
          dispensedAt: dispensedIso,
          recipientNameText: reconCreateForm.recipientNameText.trim() || undefined,
          directIssueReason: reconCreateForm.directIssueReason.trim() || undefined,
        }),
        reasonText: reconCreateForm.reasonText.trim(),
        idempotencyKey: newIdemKey("recon-case"),
      });
      toast.success("Offline reconciliation case opened.");
      setReconCreateOpen(false);
      setReconCreateForm({
        storageId: "",
        machineId: "",
        quantityLitres: "",
        declaredDispensedAt: new Date().toISOString().slice(0, 16),
        recipientNameText: "",
        directIssueReason: "",
        reasonText: "",
      });
      refresh();
    } catch (err) {
      showFuelError(err, "Failed to open reconciliation case");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolveRecon = async (e) => {
    e.preventDefault();
    if (!reconResolveTarget || reconResolveForm.resolutionNote.trim().length < 10) {
      toast.error("Resolution note must be at least 10 characters.");
      return;
    }
    setSubmitting(true);
    try {
      await machineryFuelApi.resolveReconCaseApi({
        caseId: reconResolveTarget.id,
        values: stripEmpty({
          resolution: reconResolveForm.resolution,
          linkedAdjustmentId:
            reconResolveForm.resolution === "ADJUSTMENT_RECONCILED"
              ? reconResolveForm.linkedAdjustmentId.trim()
              : undefined,
          resolutionNote: reconResolveForm.resolutionNote.trim(),
          expectedVersion: reconResolveTarget.version ?? 0,
          idempotencyKey: newIdemKey("resolve-recon"),
        }),
      });
      toast.success("Reconciliation case resolved.");
      setReconResolveTarget(null);
      refresh();
    } catch (err) {
      showFuelError(err, "Failed to resolve case");
    } finally {
      setSubmitting(false);
    }
  };

  const storageNameById = useMemo(() => {
    const map = new Map();
    for (const s of storages) {
      if (s?.id) map.set(s.id, s.code ? `${s.name} (${s.code})` : s.name);
    }
    return map;
  }, [storages]);

  const alertCols = useMemo(
    () => [
      {
        key: "storage",
        header: "Storage",
        render: (a) => (
          <span className="text-xs font-semibold">
            {a.storage?.name ||
              a.storageName ||
              storageNameById.get(a.storageId) ||
              "—"}
          </span>
        ),
      },
      { key: "balance", header: "Trigger Balance", align: "right", render: (a) => <span className="text-xs tabular-nums">{formatLitres(a.openingBalanceLitres ?? a.triggeredBalanceLitres)}</span> },
      { key: "openedAt", header: "Opened", render: (a) => <span className="text-xs tabular-nums">{a.openedAt || a.createdAt ? formatDate(a.openedAt || a.createdAt) : "—"}</span> },
      { key: "status", header: "Status", render: (a) => <StatusBadge label={formatText(a.status || "OPEN")} tone={ALERT_STATUS_TONES[a.status] || "slate"} size="xs" /> },
    ],
    [storageNameById]
  );
  const alertActions = useMemo(
    () => [
      {
        label: "Acknowledge",
        icon: IconCheck,
        hidden: (a) => !canManage || a.status !== "OPEN" || Boolean(a.acknowledgedAt),
        onClick: handleAck,
      },
    ],
    [canManage, handleAck]
  );

  const disputeCols = useMemo(
    () => [
      { key: "issue", header: "Issue", render: (d) => <span className="font-mono text-xs font-semibold">{d.issue?.issueCode || d.issueId?.slice(0, 8) || "—"}</span> },
      { key: "note", header: "Note", render: (d) => <span className="block max-w-[260px] truncate text-xs">{d.note || d.disputeNote || d.resolutionNote || "—"}</span> },
      { key: "status", header: "Status", render: (d) => <StatusBadge label={formatText(d.status || "OPEN")} tone={FUEL_DISPUTE_STATUS_TONES[d.status] || "slate"} size="xs" /> },
    ],
    []
  );
  const disputeActions = useMemo(
    () => [
      {
        label: "Details",
        icon: IconEye,
        onClick: (d) =>
          setDetailTarget({
            title: `Ack Dispute — ${d.issue?.issueCode || d.issueId?.slice(0, 8) || ""}`,
            recordKey: "dispute",
            loadDetail: () => machineryFuelApi.getDisputeApi(d.id),
          }),
      },
      { label: "Resolve", icon: IconGavel, hidden: (d) => !canManage || d.status !== "OPEN", onClick: (d) => setResolveTarget(d) },
    ],
    [canManage]
  );

  const countCols = useMemo(
    () => [
      { key: "countedAt", header: "Counted", render: (c) => <span className="text-xs tabular-nums">{c.countedAt ? formatDate(c.countedAt) : "—"}</span> },
      { key: "obs", header: "Observed / Expected", align: "right", render: (c) => <div className="text-right text-xs tabular-nums"><span className="block font-semibold">{formatLitres(c.observedQuantityLitres)}</span><span className="block text-[10px] text-slate-400">Exp: {formatLitres(c.expectedQuantityLitres)}</span></div> },
      { key: "var", header: "Variance", align: "right", render: (c) => <span className={`text-xs font-semibold tabular-nums ${Number(c.varianceLitres || 0) !== 0 ? "text-amber-600" : "text-emerald-600"}`}>{formatLitres(c.varianceLitres)}</span> },
      { key: "status", header: "Status", render: (c) => <StatusBadge label={formatText(c.status)} tone={DECISION_TONES[c.status] || "slate"} size="xs" /> },
    ],
    []
  );
  const countActions = useMemo(
    () => [
      {
        label: "Details",
        icon: IconEye,
        onClick: (c) =>
          setDetailTarget({
            title: `Stock Count — ${c.countedAt ? formatDate(c.countedAt) : c.id?.slice(0, 8)}`,
            loadDetail: () => machineryFuelApi.getCountApi(c.id),
          }),
      },
      { label: "Review", icon: IconCheck, hidden: (c) => !canManage || c.status !== "RECORDED", onClick: (c) => setCountReviewTarget(c) },
    ],
    [canManage]
  );

  const adjCols = useMemo(
    () => [
      { key: "kind", header: "Kind", render: (a) => <StatusBadge label={formatText(a.kind)} tone={a.kind === "GAIN" ? "emerald" : "rose"} size="xs" /> },
      { key: "qty", header: "Quantity", align: "right", render: (a) => <span className="text-xs font-semibold tabular-nums">{formatLitres(a.quantityLitres)}</span> },
      { key: "reason", header: "Reason", render: (a) => <span className="block max-w-[260px] truncate text-xs">{a.reasonText || "—"}</span> },
      { key: "status", header: "Status", render: (a) => <StatusBadge label={formatText(a.status)} tone={DECISION_TONES[a.status] || "slate"} size="xs" /> },
    ],
    []
  );
  const adjActions = useMemo(
    () => [
      {
        label: "Details",
        icon: IconEye,
        onClick: (a) =>
          setDetailTarget({
            title: `Adjustment — ${formatText(a.kind)}`,
            loadDetail: () => machineryFuelApi.getAdjustmentApi(a.id),
          }),
      },
      { label: "Decide", icon: IconGavel, hidden: (a) => !canManage || a.status !== "PENDING_APPROVAL", onClick: (a) => setAdjDecideTarget(a) },
    ],
    [canManage]
  );

  const revCols = useMemo(
    () => [
      { key: "entry", header: "Target Ledger Entry", render: (r) => <span className="font-mono text-xs">{r.targetLedgerEntryId?.slice(0, 8) || "—"}</span> },
      { key: "reason", header: "Reason", render: (r) => <span className="block max-w-[280px] truncate text-xs">{r.reasonText || "—"}</span> },
      { key: "status", header: "Status", render: (r) => <StatusBadge label={formatText(r.status)} tone={DECISION_TONES[r.status] || "slate"} size="xs" /> },
    ],
    []
  );
  const revActions = useMemo(
    () => [
      {
        label: "Details",
        icon: IconEye,
        onClick: (r) =>
          setDetailTarget({
            title: `Reversal — ${r.id?.slice(0, 8)}`,
            loadDetail: () => machineryFuelApi.getReversalApi(r.id),
          }),
      },
      { label: "Decide", icon: IconGavel, hidden: (r) => !canManage || r.status !== "PENDING_APPROVAL", onClick: (r) => setRevDecideTarget(r) },
    ],
    [canManage]
  );

  const reconCols = useMemo(
    () => [
      { key: "qty", header: "Qty (L)", align: "right", render: (c) => <span className="text-xs font-semibold tabular-nums">{formatLitres(c.quantityLitres)}</span> },
      { key: "retries", header: "Retries", align: "right", render: (c) => <span className="text-xs tabular-nums">{c.retryCount ?? 0}</span> },
      { key: "reason", header: "Reason", render: (c) => <span className="block max-w-[260px] truncate text-xs">{c.reasonText || "—"}</span> },
      { key: "status", header: "Status", render: (c) => <StatusBadge label={formatText(c.status)} tone={DECISION_TONES[c.status] || "slate"} size="xs" /> },
    ],
    []
  );
  const reconActions = useMemo(
    () => [
      {
        label: "Details",
        icon: IconEye,
        onClick: (c) =>
          setDetailTarget({
            title: `Offline Reconciliation Case — ${c.id?.slice(0, 8)}`,
            recordKey: "case",
            loadDetail: () => machineryFuelApi.getReconCaseApi(c.id),
          }),
      },
      { label: "Retry", icon: IconRefresh, hidden: (c) => !canManage || c.status !== "OPEN", onClick: handleRetryRecon },
      { label: "Resolve", icon: IconGavel, hidden: (c) => !canManage || c.status !== "OPEN", onClick: (c) => setReconResolveTarget(c) },
    ],
    [canManage, handleRetryRecon]
  );

  const tabs = [
    { key: "alerts", label: "Low-Stock Alerts", icon: IconAlertTriangle },
    { key: "disputes", label: "Ack Disputes", icon: IconGavel },
    { key: "counts", label: "Counts", icon: IconScale },
    { key: "adjustments", label: "Adjustments", icon: IconAdjustments },
    { key: "reversals", label: "Reversals", icon: IconArrowBackUp },
    { key: "offline", label: "Offline Cases", icon: IconWifiOff },
  ];

  const countOptions = useMemo(
    () => [
      { value: "", label: "None (optional)" },
      ...refCounts.map((c) => ({
        value: c.id,
        label: `${c.countedAt ? formatDate(c.countedAt) : "Count"} • Var: ${formatLitres(c.varianceLitres)} • ${formatText(c.status)}`,
      })),
    ],
    [refCounts]
  );

  const ledgerOptions = useMemo(
    () => [
      { value: "", label: "Select ledger entry..." },
      ...refLedger.map((e) => ({
        value: e.id,
        label: `#${e.postingSeq} • ${formatText(e.entryType)} • ${Number(e.quantityInLitres || 0) > 0 ? `+${formatLitres(e.quantityInLitres)}` : `-${formatLitres(e.quantityOutLitres)}`}`,
      })),
    ],
    [refLedger]
  );

  const returnOptions = useMemo(
    () => [
      { value: "", label: "Select posted return..." },
      ...refReturns.map((r) => ({
        value: r.id,
        label: `${formatText(r.kind)} • ${formatLitres(r.quantityLitres)} • ${r.measuredAt ? formatDate(r.measuredAt) : ""}`,
      })),
    ],
    [refReturns]
  );

  const approvedAdjustmentOptions = useMemo(
    () => [
      { value: "", label: "Select approved adjustment..." },
      ...refAdjustments
        .filter((a) => a.status === "APPROVED")
        .map((a) => ({
          value: a.id,
          label: `${formatText(a.kind)} • ${formatLitres(a.quantityLitres)} • ${(a.reasonText || "").slice(0, 40)}`,
        })),
    ],
    [refAdjustments]
  );

  const approvedReversalOptions = useMemo(
    () => [
      { value: "", label: "Select approved reversal..." },
      ...refReversals
        .filter((r) => r.status === "APPROVED")
        .map((r) => ({
          value: r.id,
          label: `${(r.reasonText || "Reversal").slice(0, 48)}`,
        })),
    ],
    [refReversals]
  );

  const needsStorage = tab === "counts" || tab === "adjustments" || tab === "reversals";

  return (
    <div className="space-y-5">
      <PageHeaderBanner
        title="Fuel Alerts & Reconciliation"
        description="Resolve low-stock alerts, ack disputes, physical counts, adjustment proposals, ledger reversals, and offline sync cases."
      />

      <SlidingTabs
        variant="underline"
        ariaLabel="Reconciliation sections"
        value={tab}
        onChange={setTab}
        tabs={tabs.map((t) => ({
          value: t.key,
          label: t.label,
          icon: t.icon,
        }))}
      />

      {alertsError && tab === "alerts" && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {alertsError}
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          {needsStorage ? (
            <div className="w-64">
              <SelectField
                id="recon-storage"
                label="Storage"
                value={effectiveStorageId}
                onChange={(e) => setSelectedStorageId(e.target.value)}
                options={storages.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
              />
            </div>
          ) : (
            <div className="w-52">
              <SelectField
                id="recon-status"
                label="Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={ALERT_STATUS_OPTIONS}
              />
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          {tab === "counts" && (
            <PermissionLock allowed={canManage && Boolean(effectiveStorageId)} permission={PERMISSIONS.MACHINERY.FUEL_MANAGE}>
              <button type="button" onClick={() => setCountOpen(true)} className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"><IconPlus size={15} /><span>Record Count</span></button>
            </PermissionLock>
          )}
          {tab === "adjustments" && (
            <PermissionLock allowed={canManage && Boolean(effectiveStorageId)} permission={PERMISSIONS.MACHINERY.FUEL_MANAGE}>
              <button type="button" onClick={() => setAdjOpen(true)} className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"><IconPlus size={15} /><span>Propose Adjustment</span></button>
            </PermissionLock>
          )}
          {tab === "reversals" && (
            <PermissionLock allowed={canManage && Boolean(effectiveStorageId)} permission={PERMISSIONS.MACHINERY.FUEL_MANAGE}>
              <button type="button" onClick={() => setRevOpen(true)} className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"><IconPlus size={15} /><span>Request Reversal</span></button>
            </PermissionLock>
          )}
          {tab === "offline" && (
            <PermissionLock allowed={canManage && Boolean(effectiveStorageId)} permission={PERMISSIONS.MACHINERY.FUEL_MANAGE}>
              <button type="button" onClick={() => setReconCreateOpen(true)} className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"><IconPlus size={15} /><span>Open Offline Case</span></button>
            </PermissionLock>
          )}
          <RefreshButton onClick={refresh} loading={tab === "alerts" ? isLoadingAlerts : loading} />
        </div>
      </div>

      {tab === "alerts" && <DataTable columns={alertCols} data={alerts} actions={alertActions} loading={isLoadingAlerts} empty={{ icon: IconAlertTriangle, title: "No Low-Stock Alerts", description: "All storages are above threshold." }} />}
      {tab === "disputes" && <DataTable columns={disputeCols} data={rows} actions={disputeActions} loading={loading} empty={{ icon: IconGavel, title: "No Disputes", description: "No acknowledgement disputes match this filter." }} />}
      {tab === "counts" && <DataTable columns={countCols} data={rows} actions={countActions} loading={loading} empty={{ icon: IconScale, title: "No Counts", description: "Record a physical dip count pinned to the ledger." }} />}
      {tab === "adjustments" && <DataTable columns={adjCols} data={rows} actions={adjActions} loading={loading} empty={{ icon: IconAdjustments, title: "No Adjustments", description: "Propose a gain/loss adjustment for review." }} />}
      {tab === "reversals" && <DataTable columns={revCols} data={rows} actions={revActions} loading={loading} empty={{ icon: IconArrowBackUp, title: "No Reversals", description: "Request a mirror reversal for an erroneous ledger entry." }} />}
      {tab === "offline" && <DataTable columns={reconCols} data={rows} actions={reconActions} loading={loading} empty={{ icon: IconWifiOff, title: "No Offline Cases", description: "No offline-captured stock-short cases are open." }} />}

      {/* Modals */}
      <ModalBasic isOpen={Boolean(resolveTarget)} onClose={() => setResolveTarget(null)} title="Resolve Fuel Dispute" size="md">
        <form onSubmit={handleResolveDispute} className="space-y-4 p-5">
          <SelectField id="disp-res" label="Resolution" value={resolveForm.resolution} onChange={(e) => setResolveForm((f) => ({ ...f, resolution: e.target.value }))} options={FUEL_DISPUTE_RESOLUTION_OPTIONS} />
          {resolveForm.resolution === "RETURN_LINKED" && <SelectField id="disp-ret" label="Linked Return" required value={resolveForm.linkedReturnId} onChange={(e) => setResolveForm((f) => ({ ...f, linkedReturnId: e.target.value }))} options={returnOptions} />}
          {resolveForm.resolution === "ADJUSTMENT_LINKED" && <SelectField id="disp-adj" label="Linked Approved Adjustment" required value={resolveForm.linkedAdjustmentId} onChange={(e) => setResolveForm((f) => ({ ...f, linkedAdjustmentId: e.target.value }))} options={approvedAdjustmentOptions} />}
          {resolveForm.resolution === "REVERSAL_LINKED" && <SelectField id="disp-rev" label="Linked Approved Reversal" required value={resolveForm.linkedReversalId} onChange={(e) => setResolveForm((f) => ({ ...f, linkedReversalId: e.target.value }))} options={approvedReversalOptions} />}
          <TextareaField id="disp-note" label="Resolution Note" required={resolveForm.resolution === "NO_STOCK_MOVEMENT"} value={resolveForm.resolutionNote} onChange={(e) => setResolveForm((f) => ({ ...f, resolutionNote: e.target.value }))} />
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setResolveTarget(null)} className="btn btn-outline btn-sm">Cancel</button><button type="submit" disabled={submitting} className="btn btn-primary btn-sm">Resolve</button></div>
        </form>
      </ModalBasic>

      <ModalBasic isOpen={countOpen} onClose={() => setCountOpen(false)} title="Record Physical Count" size="md">
        <form onSubmit={handleRecordCount} className="space-y-4 p-5">
          <InputField id="cnt-qty" label="Observed Quantity (L)" type="number" min="0" step="0.001" required value={countForm.observedQuantityLitres} onChange={(e) => setCountForm((f) => ({ ...f, observedQuantityLitres: e.target.value }))} />
          <InputField id="cnt-at" label="Counted At" type="datetime-local" required value={countForm.countedAt} onChange={(e) => setCountForm((f) => ({ ...f, countedAt: e.target.value }))} />
          <SelectField id="cnt-method" label="Method" value={countForm.measurementMethod} onChange={(e) => setCountForm((f) => ({ ...f, measurementMethod: e.target.value }))} options={MEASUREMENT_METHOD_OPTIONS} />
          <TextareaField id="cnt-note" label="Note" value={countForm.note} onChange={(e) => setCountForm((f) => ({ ...f, note: e.target.value }))} />
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setCountOpen(false)} className="btn btn-outline btn-sm">Cancel</button><button type="submit" disabled={submitting} className="btn btn-primary btn-sm">Save Count</button></div>
        </form>
      </ModalBasic>

      <ModalBasic isOpen={Boolean(countReviewTarget)} onClose={() => setCountReviewTarget(null)} title="Review Physical Count" size="sm">
        <form onSubmit={handleReviewCount} className="space-y-4 p-5">
          <SelectField id="cr-out" label="Outcome" value={countReviewForm.outcome} onChange={(e) => setCountReviewForm((f) => ({ ...f, outcome: e.target.value }))} options={[{ value: "ACCEPTED", label: "Accept" }, { value: "REJECTED", label: "Reject" }]} />
          <TextareaField id="cr-note" label="Note" value={countReviewForm.note} onChange={(e) => setCountReviewForm((f) => ({ ...f, note: e.target.value }))} />
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setCountReviewTarget(null)} className="btn btn-outline btn-sm">Cancel</button><button type="submit" disabled={submitting} className="btn btn-primary btn-sm">Submit</button></div>
        </form>
      </ModalBasic>

      <ModalBasic isOpen={adjOpen} onClose={() => setAdjOpen(false)} title="Propose Stock Adjustment" size="md">
        <form onSubmit={handleProposeAdj} className="space-y-4 p-5">
          <SelectField id="adj-kind" label="Kind" value={adjForm.kind} onChange={(e) => setAdjForm((f) => ({ ...f, kind: e.target.value }))} options={[{ value: "LOSS", label: "Loss (-)" }, { value: "GAIN", label: "Gain (+)" }]} />
          <InputField id="adj-qty" label="Quantity (L)" type="number" step="0.001" required value={adjForm.quantityLitres} onChange={(e) => setAdjForm((f) => ({ ...f, quantityLitres: e.target.value }))} />
          <SelectField id="adj-cnt" label="Linked Physical Count (optional)" value={adjForm.countId} onChange={(e) => setAdjForm((f) => ({ ...f, countId: e.target.value }))} options={countOptions} />
          <TextareaField id="adj-reason" label="Reason" required value={adjForm.reasonText} onChange={(e) => setAdjForm((f) => ({ ...f, reasonText: e.target.value }))} />
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setAdjOpen(false)} className="btn btn-outline btn-sm">Cancel</button><button type="submit" disabled={submitting} className="btn btn-primary btn-sm">Propose</button></div>
        </form>
      </ModalBasic>

      <ModalBasic isOpen={Boolean(adjDecideTarget)} onClose={() => setAdjDecideTarget(null)} title="Decide Adjustment" size="sm">
        <form onSubmit={handleDecideAdj} className="space-y-4 p-5">
          <SelectField id="ad-out" label="Outcome" value={adjDecideForm.outcome} onChange={(e) => setAdjDecideForm((f) => ({ ...f, outcome: e.target.value }))} options={[{ value: "APPROVED", label: "Approve" }, { value: "REJECTED", label: "Reject" }]} />
          <TextareaField id="ad-note" label="Note" value={adjDecideForm.note} onChange={(e) => setAdjDecideForm((f) => ({ ...f, note: e.target.value }))} />
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setAdjDecideTarget(null)} className="btn btn-outline btn-sm">Cancel</button><button type="submit" disabled={submitting} className="btn btn-primary btn-sm">Submit</button></div>
        </form>
      </ModalBasic>

      <ModalBasic isOpen={revOpen} onClose={() => setRevOpen(false)} title="Request Ledger Reversal" size="md">
        <form onSubmit={handleProposeRev} className="space-y-4 p-5">
          <SelectField id="rev-entry" label="Target Ledger Entry" required value={revForm.targetLedgerEntryId} onChange={(e) => setRevForm((f) => ({ ...f, targetLedgerEntryId: e.target.value }))} options={ledgerOptions} />
          <TextareaField id="rev-reason" label="Reason (min 10 chars)" required value={revForm.reasonText} onChange={(e) => setRevForm((f) => ({ ...f, reasonText: e.target.value }))} />
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setRevOpen(false)} className="btn btn-outline btn-sm">Cancel</button><button type="submit" disabled={submitting} className="btn btn-primary btn-sm">Request</button></div>
        </form>
      </ModalBasic>

      <ModalBasic isOpen={Boolean(revDecideTarget)} onClose={() => setRevDecideTarget(null)} title="Decide Reversal" size="sm">
        <form onSubmit={handleDecideRev} className="space-y-4 p-5">
          <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">Requires the non-inheritable reversal approval operation. Proposer cannot approve.</p>
          <SelectField id="rd-out" label="Outcome" value={revDecideForm.outcome} onChange={(e) => setRevDecideForm((f) => ({ ...f, outcome: e.target.value }))} options={[{ value: "APPROVED", label: "Approve" }, { value: "REJECTED", label: "Reject" }]} />
          <TextareaField id="rd-note" label="Note" value={revDecideForm.note} onChange={(e) => setRevDecideForm((f) => ({ ...f, note: e.target.value }))} />
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setRevDecideTarget(null)} className="btn btn-outline btn-sm">Cancel</button><button type="submit" disabled={submitting} className="btn btn-primary btn-sm">Submit</button></div>
        </form>
      </ModalBasic>

      <ModalBasic isOpen={reconCreateOpen} onClose={() => setReconCreateOpen(false)} title="Open Offline Reconciliation Case" size="md">
        <form onSubmit={handleCreateRecon} className="space-y-4 p-5">
          <SelectField
            id="rcn-storage"
            label="Storage"
            required
            value={reconCreateForm.storageId || effectiveStorageId}
            onChange={(e) => setReconCreateForm((f) => ({ ...f, storageId: e.target.value }))}
            options={storages.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
          />
          <SelectField
            id="rcn-machine"
            label="Machine"
            required
            value={reconCreateForm.machineId}
            onChange={(e) => setReconCreateForm((f) => ({ ...f, machineId: e.target.value }))}
            options={[
              { value: "", label: "Select machine..." },
              ...dieselMachines.map((m) => ({ value: m.id, label: `${m.name} (${m.code})` })),
            ]}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              id="rcn-qty"
              label="Quantity (L)"
              type="number"
              step="0.001"
              required
              value={reconCreateForm.quantityLitres}
              onChange={(e) => setReconCreateForm((f) => ({ ...f, quantityLitres: e.target.value }))}
            />
            <InputField
              id="rcn-at"
              label="Dispensed At"
              type="datetime-local"
              required
              value={reconCreateForm.declaredDispensedAt}
              onChange={(e) => setReconCreateForm((f) => ({ ...f, declaredDispensedAt: e.target.value }))}
            />
          </div>
          <InputField
            id="rcn-rec"
            label="Recipient Name"
            value={reconCreateForm.recipientNameText}
            onChange={(e) => setReconCreateForm((f) => ({ ...f, recipientNameText: e.target.value }))}
          />
          <InputField
            id="rcn-direct"
            label="Direct Issue Reason (optional)"
            value={reconCreateForm.directIssueReason}
            onChange={(e) => setReconCreateForm((f) => ({ ...f, directIssueReason: e.target.value }))}
          />
          <TextareaField
            id="rcn-reason"
            label="Case Reason (min 20 chars)"
            required
            placeholder="Describe the offline dispensing and evidence held..."
            value={reconCreateForm.reasonText}
            onChange={(e) => setReconCreateForm((f) => ({ ...f, reasonText: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReconCreateOpen(false)} className="btn btn-outline btn-sm">Cancel</button>
            <button type="submit" disabled={submitting} className="btn btn-primary btn-sm">
              {submitting ? "Opening..." : "Open Case"}
            </button>
          </div>
        </form>
      </ModalBasic>

      <ModalBasic isOpen={Boolean(reconResolveTarget)} onClose={() => setReconResolveTarget(null)} title="Resolve Offline Case" size="md">
        <form onSubmit={handleResolveRecon} className="space-y-4 p-5">
          <SelectField id="rr-res" label="Resolution" value={reconResolveForm.resolution} onChange={(e) => setReconResolveForm((f) => ({ ...f, resolution: e.target.value }))} options={[{ value: "NO_LONGER_REQUIRED", label: "No Longer Required" }, { value: "ADJUSTMENT_RECONCILED", label: "Linked Loss Adjustment" }]} />
          {reconResolveForm.resolution === "ADJUSTMENT_RECONCILED" && <SelectField id="rr-adj" label="Approved Loss Adjustment" required value={reconResolveForm.linkedAdjustmentId} onChange={(e) => setReconResolveForm((f) => ({ ...f, linkedAdjustmentId: e.target.value }))} options={approvedAdjustmentOptions} />}
          <TextareaField id="rr-note" label="Resolution Note (min 10 chars)" required value={reconResolveForm.resolutionNote} onChange={(e) => setReconResolveForm((f) => ({ ...f, resolutionNote: e.target.value }))} />
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setReconResolveTarget(null)} className="btn btn-outline btn-sm">Cancel</button><button type="submit" disabled={submitting} className="btn btn-primary btn-sm">Resolve</button></div>
        </form>
      </ModalBasic>

      <FuelDetailDrawer
        isOpen={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title={detailTarget?.title}
        loadDetail={detailTarget?.loadDetail}
        recordKey={detailTarget?.recordKey}
      />
    </div>
  );
}
