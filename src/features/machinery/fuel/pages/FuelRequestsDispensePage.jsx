import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  IconArrowBackUp,
  IconCheck,
  IconDroplet,
  IconEdit,
  IconEye,
  IconFileText,
  IconInbox,
  IconList,
  IconPlus,
  IconPrinter,
  IconSend,
  IconUser,
  IconX,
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
import { fetchFuelStorages } from "@store/slices/machineryFuel.slice";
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
  FUEL_ACK_OUTCOME_OPTIONS,
  FUEL_ACK_TONES,
  FUEL_DECISION_OPTIONS,
  FUEL_ERROR_HINTS,
  FUEL_REQUEST_STATUS_OPTIONS,
  FUEL_REQUEST_STATUS_TONES,
  FUEL_RETURN_KIND_OPTIONS,
  MEASUREMENT_METHOD_OPTIONS,
  formatLitres,
  newIdemKey,
  stripEmpty,
} from "../fuel.constants";

function showFuelError(err, fallback) {
  const code = err?.response?.data?.error?.code;
  toast.error(FUEL_ERROR_HINTS[code] || extractApiError(err, fallback));
}

const EMPTY_REQUEST = {
  storageId: "",
  machineId: "",
  requestedQuantityLitres: "",
  purposeText: "",
  neededByAt: "",
  draft: false,
};

const EMPTY_ISSUE = {
  storageId: "",
  requestId: "",
  machineId: "",
  quantityLitres: "",
  dispensedAt: new Date().toISOString().slice(0, 16),
  recipientNameText: "",
  hourMeterReading: "",
  totalizerOpeningLitres: "",
  totalizerClosingLitres: "",
  slipVoucherNumber: "",
  workLocationText: "",
  directIssueReason: "",
  offlineCaptured: false,
  fullTankIndicator: false,
  remarks: "",
};

const EMPTY_RETURN = {
  storageId: "",
  kind: "MACHINE_RETURN",
  machineId: "",
  issueId: "",
  quantityLitres: "",
  measuredAt: new Date().toISOString().slice(0, 16),
  measurementMethod: "DIP_ROD",
  reasonText: "",
};

export default function FuelRequestsDispensePage() {
  const dispatch = useDispatch();
  const { can } = useAccess();
  const canManage = can({ permissions: [PERMISSIONS.MACHINERY.FUEL_MANAGE] });

  const { storages } = useSelector((s) => s.machineryFuel);
  const { machines } = useSelector((s) => s.machinery);
  const dieselMachines = useMemo(
    () => machines.filter((m) => !m.energyType || ["DIESEL", "HYBRID"].includes(m.energyType)),
    [machines]
  );

  const [tab, setTab] = useState("inbox");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedStorageId, setSelectedStorageId] = useState("");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [reqModalOpen, setReqModalOpen] = useState(false);
  const [editReqTarget, setEditReqTarget] = useState(null);
  const [reqForm, setReqForm] = useState(EMPTY_REQUEST);
  const [detailTarget, setDetailTarget] = useState(null);
  const [closeRemTarget, setCloseRemTarget] = useState(null);
  const [closeRemReason, setCloseRemReason] = useState("");

  const [decideTarget, setDecideTarget] = useState(null);
  const [decideForm, setDecideForm] = useState({
    decision: "APPROVE",
    approvedQuantityLitres: "",
    decisionNote: "",
  });

  const [issueOpen, setIssueOpen] = useState(false);
  const [issueForm, setIssueForm] = useState(EMPTY_ISSUE);

  const [ackTarget, setAckTarget] = useState(null);
  const [ackForm, setAckForm] = useState({
    outcome: "CONFIRMED",
    acknowledgedQuantityLitres: "",
    note: "",
  });

  const [voucherModal, setVoucherModal] = useState(null);
  const [returnOpen, setReturnOpen] = useState(false);
  const [returnForm, setReturnForm] = useState(EMPTY_RETURN);

  useEffect(() => {
    if (!storages.length) dispatch(fetchFuelStorages({ limit: 50 }));
    if (!machines.length) dispatch(listMachines({ limit: 100 }));
  }, [dispatch, storages.length, machines.length]);

  const effectiveStorageId = selectedStorageId || storages[0]?.id || "";

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === "inbox" || tab === "mine" || tab === "all") {
        const res = await machineryFuelApi.listRequestsApi({
          limit: 50,
          ...(tab === "inbox" ? { inbox: true } : {}),
          ...(tab === "mine" ? { mine: true } : {}),
          ...(tab === "all" && statusFilter !== "ALL" ? { status: statusFilter } : {}),
          ...(selectedStorageId ? { storageId: selectedStorageId } : {}),
        });
        setRows(extractList(res.data, "items"));
      } else if (tab === "issues" && effectiveStorageId) {
        const res = await machineryFuelApi.listStorageIssuesApi({
          storageId: effectiveStorageId,
          params: { limit: 50 },
        });
        setRows(extractList(res.data, "items"));
      } else if (tab === "returns" && effectiveStorageId) {
        const res = await machineryFuelApi.listStorageReturnsApi({
          storageId: effectiveStorageId,
          params: { limit: 50 },
        });
        setRows(extractList(res.data, "items"));
      } else {
        setRows([]);
      }
    } catch (err) {
      showFuelError(err, "Failed to load fuel records");
    } finally {
      setLoading(false);
    }
  }, [tab, statusFilter, selectedStorageId, effectiveStorageId]);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        if (tab === "inbox" || tab === "mine" || tab === "all") {
          const res = await machineryFuelApi.listRequestsApi({
            limit: 50,
            ...(tab === "inbox" ? { inbox: true } : {}),
            ...(tab === "mine" ? { mine: true } : {}),
            ...(tab === "all" && statusFilter !== "ALL" ? { status: statusFilter } : {}),
            ...(selectedStorageId ? { storageId: selectedStorageId } : {}),
          });
          if (!cancelled) setRows(extractList(res.data, "items"));
        } else if (tab === "issues" && effectiveStorageId) {
          const res = await machineryFuelApi.listStorageIssuesApi({
            storageId: effectiveStorageId,
            params: { limit: 50 },
          });
          if (!cancelled) setRows(extractList(res.data, "items"));
        } else if (tab === "returns" && effectiveStorageId) {
          const res = await machineryFuelApi.listStorageReturnsApi({
            storageId: effectiveStorageId,
            params: { limit: 50 },
          });
          if (!cancelled) setRows(extractList(res.data, "items"));
        } else if (!cancelled) {
          setRows([]);
        }
      } catch (err) {
        if (!cancelled) showFuelError(err, "Failed to load fuel records");
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [tab, statusFilter, selectedStorageId, effectiveStorageId]);

  const handleCreateRequest = async (e) => {
    e.preventDefault();
    const sId = reqForm.storageId || effectiveStorageId;
    if (!sId || !reqForm.machineId || !reqForm.requestedQuantityLitres || !reqForm.purposeText.trim()) {
      toast.error("Storage, machine, quantity, and purpose are required.");
      return;
    }
    setSubmitting(true);
    try {
      if (editReqTarget) {
        await machineryFuelApi.updateRequestApi({
          requestId: editReqTarget.id,
          values: stripEmpty({
            storageId: sId,
            machineId: reqForm.machineId,
            requestedQuantityLitres: Number(reqForm.requestedQuantityLitres),
            purposeText: reqForm.purposeText.trim(),
            neededByAt: reqForm.neededByAt ? new Date(reqForm.neededByAt).toISOString() : undefined,
            expectedVersion: editReqTarget.version,
            idempotencyKey: newIdemKey("edit-req"),
          }),
        });
        toast.success("Fuel request draft updated.");
      } else {
        await machineryFuelApi.createRequestApi(
          stripEmpty({
            storageId: sId,
            machineId: reqForm.machineId,
            requestedQuantityLitres: Number(reqForm.requestedQuantityLitres),
            purposeText: reqForm.purposeText.trim(),
            neededByAt: reqForm.neededByAt ? new Date(reqForm.neededByAt).toISOString() : undefined,
            draft: reqForm.draft || undefined,
            idempotencyKey: newIdemKey("fuel-req"),
          })
        );
        toast.success(reqForm.draft ? "Fuel request saved as draft." : "Fuel request submitted.");
      }
      setReqModalOpen(false);
      setEditReqTarget(null);
      setReqForm(EMPTY_REQUEST);
      refresh();
    } catch (err) {
      showFuelError(err, "Failed to create fuel request");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitDraft = useCallback(
    async (req) => {
      try {
        await machineryFuelApi.submitRequestApi({
          requestId: req.id,
          values: { expectedVersion: req.version, idempotencyKey: newIdemKey("submit-req") },
        });
        toast.success("Fuel request submitted.");
        refresh();
      } catch (err) {
        showFuelError(err, "Failed to submit request");
      }
    },
    [refresh]
  );

  const handleCancelRequest = useCallback(
    async (req) => {
      try {
        await machineryFuelApi.cancelRequestApi({
          requestId: req.id,
          values: { expectedVersion: req.version, idempotencyKey: newIdemKey("cancel-req") },
        });
        toast.success("Fuel request cancelled.");
        refresh();
      } catch (err) {
        showFuelError(err, "Failed to cancel request");
      }
    },
    [refresh]
  );

  const handleDecide = async (e) => {
    e.preventDefault();
    if (!decideTarget) return;
    if (decideForm.decision === "PARTIALLY_APPROVE" && !decideForm.approvedQuantityLitres) {
      toast.error("Approved quantity is required for partial approval.");
      return;
    }
    setSubmitting(true);
    try {
      await machineryFuelApi.decideRequestApi({
        requestId: decideTarget.id,
        values: stripEmpty({
          decision: decideForm.decision,
          approvedQuantityLitres:
            decideForm.decision === "PARTIALLY_APPROVE"
              ? Number(decideForm.approvedQuantityLitres)
              : undefined,
          decisionNote: decideForm.decisionNote.trim(),
          expectedVersion: decideTarget.version,
          idempotencyKey: newIdemKey("decide-req"),
        }),
      });
      toast.success("Decision recorded.");
      setDecideTarget(null);
      refresh();
    } catch (err) {
      showFuelError(err, "Failed to decide request");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePostIssue = async (e) => {
    e.preventDefault();
    const sId = issueForm.storageId || effectiveStorageId;
    if (!sId || !issueForm.machineId || !issueForm.quantityLitres) {
      toast.error("Storage, machine, and quantity are required.");
      return;
    }
    if (!issueForm.requestId && issueForm.directIssueReason.trim().length < 10) {
      toast.error("Direct issues require a reason of at least 10 characters.");
      return;
    }
    setSubmitting(true);
    try {
      await machineryFuelApi.recordIssueApi(
        stripEmpty({
          storageId: sId,
          requestId: issueForm.requestId || undefined,
          machineId: issueForm.machineId,
          quantityLitres: Number(issueForm.quantityLitres),
          dispensedAt: new Date(issueForm.dispensedAt).toISOString(),
          recipientNameText: issueForm.recipientNameText.trim(),
          hourMeterReading:
            issueForm.hourMeterReading !== "" ? Number(issueForm.hourMeterReading) : undefined,
          totalizerOpeningLitres:
            issueForm.totalizerOpeningLitres !== ""
              ? Number(issueForm.totalizerOpeningLitres)
              : undefined,
          totalizerClosingLitres:
            issueForm.totalizerClosingLitres !== ""
              ? Number(issueForm.totalizerClosingLitres)
              : undefined,
          slipVoucherNumber: issueForm.slipVoucherNumber.trim(),
          workLocationText: issueForm.workLocationText.trim(),
          directIssueReason: !issueForm.requestId ? issueForm.directIssueReason.trim() : undefined,
          offlineCaptured: issueForm.offlineCaptured || undefined,
          fullTankIndicator: issueForm.fullTankIndicator || undefined,
          remarks: issueForm.remarks.trim(),
          idempotencyKey: newIdemKey("issue"),
        })
      );
      toast.success("Fuel dispensed and posted to ledger.");
      setIssueOpen(false);
      setIssueForm({ ...EMPTY_ISSUE, dispensedAt: new Date().toISOString().slice(0, 16) });
      refresh();
    } catch (err) {
      showFuelError(err, "Failed to post fuel issue");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAcknowledge = async (e) => {
    e.preventDefault();
    if (!ackTarget) return;
    setSubmitting(true);
    try {
      await machineryFuelApi.acknowledgeIssueApi({
        issueId: ackTarget.id,
        values: stripEmpty({
          outcome: ackForm.outcome,
          acknowledgedQuantityLitres:
            ackForm.acknowledgedQuantityLitres !== ""
              ? Number(ackForm.acknowledgedQuantityLitres)
              : undefined,
          note: ackForm.note.trim(),
          expectedVersion: ackTarget.version ?? 0,
          idempotencyKey: newIdemKey("ack-issue"),
        }),
      });
      toast.success("Acknowledgement recorded.");
      setAckTarget(null);
      refresh();
    } catch (err) {
      showFuelError(err, "Failed to acknowledge issue");
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenVoucher = useCallback(async (issue) => {
    try {
      const res = await machineryFuelApi.getIssueVoucherApi(issue.id);
      setVoucherModal(res.data?.voucher ?? res.data);
    } catch (err) {
      showFuelError(err, "Failed to load voucher");
    }
  }, []);

  const handleRecordReturn = async (e) => {
    e.preventDefault();
    const sId = returnForm.storageId || effectiveStorageId;
    if (!sId || !returnForm.quantityLitres || !returnForm.reasonText.trim()) {
      toast.error("Storage, quantity, and reason are required.");
      return;
    }
    setSubmitting(true);
    try {
      await machineryFuelApi.recordReturnApi(
        stripEmpty({
          storageId: sId,
          kind: returnForm.kind,
          machineId: returnForm.machineId || undefined,
          issueId: returnForm.issueId.trim() || undefined,
          quantityLitres: Number(returnForm.quantityLitres),
          measuredAt: new Date(returnForm.measuredAt).toISOString(),
          measurementMethod: returnForm.measurementMethod,
          reasonText: returnForm.reasonText.trim(),
          idempotencyKey: newIdemKey("return"),
        })
      );
      toast.success("Physical return posted.");
      setReturnOpen(false);
      setReturnForm({ ...EMPTY_RETURN, measuredAt: new Date().toISOString().slice(0, 16) });
      refresh();
    } catch (err) {
      showFuelError(err, "Failed to record return");
    } finally {
      setSubmitting(false);
    }
  };

  const requestColumns = useMemo(
    () => [
      {
        key: "code",
        header: "Request / Machine",
        render: (r) => (
          <div className="text-xs">
            <span className="block font-mono font-semibold text-slate-800 dark:text-slate-100">
              {r.requestCode || r.id?.slice(0, 8)}
            </span>
            <span className="block text-[11px] text-slate-500">
              {r.machine?.name || r.machine?.code || "—"}
            </span>
          </div>
        ),
      },
      {
        key: "purpose",
        header: "Purpose",
        render: (r) => (
          <span className="block max-w-[220px] truncate text-xs text-slate-700 dark:text-slate-300">
            {r.purposeText || "—"}
          </span>
        ),
      },
      {
        key: "qty",
        header: "Req / Appr / Issued",
        align: "right",
        render: (r) => (
          <div className="text-xs text-right tabular-nums">
            <span className="block font-semibold">{formatLitres(r.requestedQuantityLitres)}</span>
            <span className="block text-[10px] text-slate-400">
              Appr: {formatLitres(r.approvedQuantityLitres)} • Iss: {formatLitres(r.issuedQuantityLitres)}
            </span>
          </div>
        ),
      },
      {
        key: "status",
        header: "Status",
        render: (r) => (
          <StatusBadge
            label={formatText(r.status)}
            tone={FUEL_REQUEST_STATUS_TONES[r.status] || "slate"}
            size="xs"
          />
        ),
      },
    ],
    []
  );

  const handleCloseRemainder = async (e) => {
    e.preventDefault();
    if (!closeRemTarget) return;
    setSubmitting(true);
    try {
      await machineryFuelApi.closeRequestRemainderApi({
        requestId: closeRemTarget.id,
        values: stripEmpty({
          reasonText: closeRemReason.trim(),
          expectedVersion: closeRemTarget.version,
          idempotencyKey: newIdemKey("close-rem"),
        }),
      });
      toast.success("Unissued request remainder closed.");
      setCloseRemTarget(null);
      setCloseRemReason("");
      refresh();
    } catch (err) {
      showFuelError(err, "Failed to close remainder");
    } finally {
      setSubmitting(false);
    }
  };

  const requestActions = useMemo(
    () => [
      {
        label: "Details",
        icon: IconEye,
        onClick: (r) =>
          setDetailTarget({
            title: `Fuel Request — ${r.requestCode || r.id?.slice(0, 8)}`,
            recordKey: "request",
            loadDetail: () => machineryFuelApi.getRequestApi(r.id),
          }),
      },
      {
        label: "Edit Draft",
        icon: IconEdit,
        hidden: (r) => !canManage || r.status !== "DRAFT",
        onClick: (r) => {
          setEditReqTarget(r);
          setReqForm({
            storageId: r.storageId || "",
            machineId: r.machineId || r.machine?.id || "",
            requestedQuantityLitres:
              r.requestedQuantityLitres != null ? String(r.requestedQuantityLitres) : "",
            purposeText: r.purposeText || "",
            neededByAt: r.neededByAt ? new Date(r.neededByAt).toISOString().slice(0, 16) : "",
            draft: true,
          });
          setReqModalOpen(true);
        },
      },
      {
        label: "Submit",
        icon: IconSend,
        hidden: (r) => !canManage || r.status !== "DRAFT",
        onClick: handleSubmitDraft,
      },
      {
        label: "Close Remainder",
        icon: IconCheck,
        hidden: (r) =>
          !canManage || !["APPROVED", "PARTIALLY_APPROVED", "PARTIALLY_ISSUED"].includes(r.status),
        onClick: (r) => {
          setCloseRemTarget(r);
          setCloseRemReason("");
        },
      },
      {
        label: "Decide",
        icon: IconCheck,
        hidden: (r) => !canManage || r.status !== "SUBMITTED",
        onClick: (r) => {
          setDecideTarget(r);
          setDecideForm({ decision: "APPROVE", approvedQuantityLitres: "", decisionNote: "" });
        },
      },
      {
        label: "Dispense",
        icon: IconDroplet,
        hidden: (r) =>
          !canManage || !["APPROVED", "PARTIALLY_APPROVED", "PARTIALLY_ISSUED"].includes(r.status),
        onClick: (r) => {
          const remaining = Math.max(
            0,
            Number(r.approvedQuantityLitres || 0) - Number(r.issuedQuantityLitres || 0)
          );
          setIssueForm({
            ...EMPTY_ISSUE,
            storageId: r.storageId || effectiveStorageId,
            requestId: r.id,
            machineId: r.machineId || r.machine?.id || "",
            quantityLitres: remaining > 0 ? String(remaining) : "",
            dispensedAt: new Date().toISOString().slice(0, 16),
          });
          setIssueOpen(true);
        },
      },
      {
        label: "Cancel",
        icon: IconX,
        hidden: (r) => !canManage || !["DRAFT", "SUBMITTED"].includes(r.status),
        onClick: handleCancelRequest,
      },
    ],
    [canManage, effectiveStorageId, handleSubmitDraft, handleCancelRequest]
  );

  const issueColumns = useMemo(
    () => [
      {
        key: "code",
        header: "Issue / Machine",
        render: (i) => (
          <div className="text-xs">
            <span className="block font-mono font-semibold text-slate-800 dark:text-slate-100">
              {i.issueCode || i.id?.slice(0, 8)}
            </span>
            <span className="block text-[11px] text-slate-500">
              {i.machine?.name || i.machine?.code || "—"}
            </span>
          </div>
        ),
      },
      {
        key: "qty",
        header: "Quantity",
        align: "right",
        render: (i) => (
          <span className="text-xs font-semibold tabular-nums">
            {formatLitres(i.quantityLitres)}
          </span>
        ),
      },
      {
        key: "dispensedAt",
        header: "Dispensed",
        render: (i) => (
          <span className="text-xs tabular-nums">
            {i.dispensedAt ? formatDate(i.dispensedAt) : "—"}
          </span>
        ),
      },
      {
        key: "ack",
        header: "Acknowledgement",
        render: (i) => (
          <StatusBadge
            label={formatText(i.acknowledgement || i.acknowledgementStatus || "PENDING")}
            tone={FUEL_ACK_TONES[i.acknowledgement || i.acknowledgementStatus] || "amber"}
            size="xs"
          />
        ),
      },
    ],
    []
  );

  const issueActions = useMemo(
    () => [
      {
        label: "Details",
        icon: IconEye,
        onClick: (i) =>
          setDetailTarget({
            title: `Fuel Issue — ${i.issueCode || i.id?.slice(0, 8)}`,
            recordKey: "issue",
            loadDetail: () => machineryFuelApi.getIssueApi(i.id),
          }),
      },
      {
        label: "Voucher",
        icon: IconPrinter,
        onClick: handleOpenVoucher,
      },
      {
        label: "Acknowledge",
        icon: IconCheck,
        hidden: (i) =>
          !canManage || (i.acknowledgement || i.acknowledgementStatus) !== "PENDING",
        onClick: (i) => {
          setAckTarget(i);
          setAckForm({
            outcome: "CONFIRMED",
            acknowledgedQuantityLitres: String(i.quantityLitres ?? ""),
            note: "",
          });
        },
      },
    ],
    [canManage, handleOpenVoucher]
  );

  const returnColumns = useMemo(
    () => [
      {
        key: "kind",
        header: "Kind",
        render: (r) => (
          <StatusBadge
            label={formatText(r.kind)}
            tone={r.kind === "MACHINE_RETURN" ? "sky" : "rose"}
            size="xs"
          />
        ),
      },
      {
        key: "qty",
        header: "Quantity",
        align: "right",
        render: (r) => (
          <span className="text-xs font-semibold tabular-nums">
            {formatLitres(r.quantityLitres)}
          </span>
        ),
      },
      {
        key: "reason",
        header: "Reason",
        render: (r) => (
          <span className="block max-w-[240px] truncate text-xs text-slate-600 dark:text-slate-300">
            {r.reasonText || "—"}
          </span>
        ),
      },
      {
        key: "measuredAt",
        header: "Measured",
        render: (r) => (
          <span className="text-xs tabular-nums">
            {r.measuredAt ? formatDate(r.measuredAt) : "—"}
          </span>
        ),
      },
    ],
    []
  );

  const tabs = [
    { key: "inbox", label: "Review Inbox", icon: IconInbox },
    { key: "mine", label: "My Requests", icon: IconUser },
    { key: "all", label: "All Requests", icon: IconList },
    { key: "issues", label: "Dispensed Issues", icon: IconDroplet },
    { key: "returns", label: "Physical Returns", icon: IconArrowBackUp },
  ];

  const isReqTab = tab === "inbox" || tab === "mine" || tab === "all";

  return (
    <div className="space-y-5">
      <PageHeaderBanner
        title="Fuel Requests & Dispensing"
        description="Submit and review fuel requests, dispense diesel to machines, print vouchers, and record witnessed acknowledgements or physical returns."
      />

      <SlidingTabs
        variant="underline"
        ariaLabel="Fuel requests and dispensing sections"
        value={tab}
        onChange={setTab}
        tabs={tabs.map((t) => ({
          value: t.key,
          label: t.label,
          icon: t.icon,
        }))}
      />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-60">
            <SelectField
              id="req-storage-filter"
              label={isReqTab ? "Storage (optional)" : "Storage"}
              value={isReqTab ? selectedStorageId : effectiveStorageId}
              onChange={(e) => setSelectedStorageId(e.target.value)}
              options={[
                ...(isReqTab ? [{ value: "", label: "All Storages" }] : []),
                ...storages.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` })),
              ]}
            />
          </div>
          {tab === "all" && (
            <div className="w-48">
              <SelectField
                id="req-status-filter"
                label="Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={FUEL_REQUEST_STATUS_OPTIONS}
              />
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PermissionLock
            allowed={canManage}
            permission={PERMISSIONS.MACHINERY.FUEL_MANAGE}
            reason="Requires Fuel Manage permission."
          >
            <button
              type="button"
              onClick={() => setReqModalOpen(true)}
              className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
            >
              <IconPlus size={15} />
              <span>New Request</span>
            </button>
          </PermissionLock>
          <PermissionLock
            allowed={canManage}
            permission={PERMISSIONS.MACHINERY.FUEL_MANAGE}
            reason="Requires Fuel Manage permission."
          >
            <button
              type="button"
              onClick={() => {
                setIssueForm({
                  ...EMPTY_ISSUE,
                  storageId: effectiveStorageId,
                  dispensedAt: new Date().toISOString().slice(0, 16),
                });
                setIssueOpen(true);
              }}
              className="btn btn-outline btn-sm h-9 inline-flex items-center gap-1.5"
            >
              <IconDroplet size={15} />
              <span>Direct Issue</span>
            </button>
          </PermissionLock>
          <PermissionLock
            allowed={canManage}
            permission={PERMISSIONS.MACHINERY.FUEL_MANAGE}
            reason="Requires Fuel Manage permission."
          >
            <button
              type="button"
              onClick={() => {
                setReturnForm({
                  ...EMPTY_RETURN,
                  storageId: effectiveStorageId,
                  measuredAt: new Date().toISOString().slice(0, 16),
                });
                setReturnOpen(true);
              }}
              className="btn btn-outline btn-sm h-9 inline-flex items-center gap-1.5"
            >
              <IconArrowBackUp size={15} />
              <span>Record Return</span>
            </button>
          </PermissionLock>
          <RefreshButton onClick={refresh} loading={loading} />
        </div>
      </div>

      {isReqTab && (
        <DataTable
          columns={requestColumns}
          data={rows}
          actions={requestActions}
          loading={loading}
          empty={{
            icon: IconFileText,
            title: "No Fuel Requests",
            description:
              tab === "inbox"
                ? "No submitted requests are currently awaiting review."
                : "Create a fuel request for a diesel or hybrid machine.",
          }}
        />
      )}
      {tab === "issues" && (
        <DataTable
          columns={issueColumns}
          data={rows}
          actions={issueActions}
          loading={loading}
          empty={{
            icon: IconDroplet,
            title: "No Dispensed Issues",
            description: "Dispense fuel from an approved request or direct issue (if enabled).",
          }}
        />
      )}
      {tab === "returns" && (
        <DataTable
          columns={returnColumns}
          data={rows}
          actions={[
            {
              label: "Details",
              icon: IconEye,
              onClick: (r) =>
                setDetailTarget({
                  title: `Fuel Return — ${formatText(r.kind || "RETURN")}`,
                  recordKey: "returnRow",
                  loadDetail: () => machineryFuelApi.getReturnApi(r.id),
                }),
            },
          ]}
          loading={loading}
          empty={{
            icon: IconArrowBackUp,
            title: "No Physical Returns",
            description: "Record unused fuel pumped back from a machine or returned to a supplier.",
          }}
        />
      )}

      {/* Create / Edit Request Modal */}
      <ModalBasic
        isOpen={reqModalOpen}
        onClose={() => {
          setReqModalOpen(false);
          setEditReqTarget(null);
          setReqForm(EMPTY_REQUEST);
        }}
        title={editReqTarget ? `Edit Draft ${editReqTarget.requestCode || ""}` : "Create Fuel Request"}
        size="md"
      >
        <form onSubmit={handleCreateRequest} className="space-y-4 p-5">
          <SelectField
            id="fr-storage"
            label="Storage"
            required
            value={reqForm.storageId || effectiveStorageId}
            onChange={(e) => setReqForm((f) => ({ ...f, storageId: e.target.value }))}
            options={storages.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
          />
          <SelectField
            id="fr-machine"
            label="Machine (Diesel / Hybrid)"
            required
            value={reqForm.machineId}
            onChange={(e) => setReqForm((f) => ({ ...f, machineId: e.target.value }))}
            options={[
              { value: "", label: "Select machine..." },
              ...dieselMachines.map((m) => ({ value: m.id, label: `${m.name} (${m.code})` })),
            ]}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              id="fr-qty"
              label="Requested Quantity (L)"
              type="number"
              step="0.001"
              required
              value={reqForm.requestedQuantityLitres}
              onChange={(e) => setReqForm((f) => ({ ...f, requestedQuantityLitres: e.target.value }))}
            />
            <InputField
              id="fr-needed"
              label="Needed By"
              type="datetime-local"
              value={reqForm.neededByAt}
              onChange={(e) => setReqForm((f) => ({ ...f, neededByAt: e.target.value }))}
            />
          </div>
          <TextareaField
            id="fr-purpose"
            label="Purpose"
            required
            placeholder="e.g. Foundation excavation night shift"
            value={reqForm.purposeText}
            onChange={(e) => setReqForm((f) => ({ ...f, purposeText: e.target.value }))}
          />
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={reqForm.draft}
              onChange={(e) => setReqForm((f) => ({ ...f, draft: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            Save as draft instead of submitting immediately
          </label>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-2 dark:border-slate-700/60">
            <button
              type="button"
              onClick={() => {
                setReqModalOpen(false);
                setEditReqTarget(null);
                setReqForm(EMPTY_REQUEST);
              }}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn btn-primary btn-sm">
              {submitting ? "Saving..." : reqForm.draft ? "Save Draft" : "Submit Request"}
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Close Remainder Modal */}
      <ModalBasic isOpen={Boolean(closeRemTarget)} onClose={() => setCloseRemTarget(null)} title={`Close Remainder ${closeRemTarget?.requestCode || ""}`} size="sm">
        <form onSubmit={handleCloseRemainder} className="space-y-4 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Closes any unissued litres on this approved request without reversing diesel already issued.
          </p>
          <TextareaField
            id="rem-reason"
            label="Reason (optional)"
            value={closeRemReason}
            onChange={(e) => setCloseRemReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCloseRemTarget(null)} className="btn btn-outline btn-sm">Cancel</button>
            <button type="submit" disabled={submitting} className="btn btn-primary btn-sm">
              {submitting ? "Closing..." : "Close Remainder"}
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Decide Request Modal */}
      <ModalBasic isOpen={Boolean(decideTarget)} onClose={() => setDecideTarget(null)} title={`Decide Request ${decideTarget?.requestCode || ""}`} size="md">
        <form onSubmit={handleDecide} className="space-y-4 p-5">
          <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
            Decisions require the non-inheritable request approval operation. You cannot decide your own request.
          </p>
          <SelectField
            id="dec-choice"
            label="Decision"
            value={decideForm.decision}
            onChange={(e) => setDecideForm((f) => ({ ...f, decision: e.target.value }))}
            options={FUEL_DECISION_OPTIONS}
          />
          {decideForm.decision === "PARTIALLY_APPROVE" && (
            <InputField
              id="dec-qty"
              label="Approved Quantity (L)"
              type="number"
              step="0.001"
              required
              value={decideForm.approvedQuantityLitres}
              onChange={(e) => setDecideForm((f) => ({ ...f, approvedQuantityLitres: e.target.value }))}
            />
          )}
          <TextareaField
            id="dec-note"
            label="Decision Note"
            value={decideForm.decisionNote}
            onChange={(e) => setDecideForm((f) => ({ ...f, decisionNote: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDecideTarget(null)} className="btn btn-outline btn-sm">Cancel</button>
            <button type="submit" disabled={submitting} className="btn btn-primary btn-sm">
              {submitting ? "Submitting..." : "Submit Decision"}
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Post Issue / Dispense Modal */}
      <ModalBasic isOpen={issueOpen} onClose={() => setIssueOpen(false)} title={issueForm.requestId ? "Dispense Fuel (Request-Linked)" : "Direct Fuel Issue"} size="lg">
        <form onSubmit={handlePostIssue} className="space-y-4 p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SelectField
              id="iss-storage"
              label="Storage"
              required
              value={issueForm.storageId || effectiveStorageId}
              onChange={(e) => setIssueForm((f) => ({ ...f, storageId: e.target.value }))}
              options={storages.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
            />
            <SelectField
              id="iss-machine"
              label="Machine"
              required
              value={issueForm.machineId}
              onChange={(e) => setIssueForm((f) => ({ ...f, machineId: e.target.value }))}
              options={[
                { value: "", label: "Select machine..." },
                ...dieselMachines.map((m) => ({ value: m.id, label: `${m.name} (${m.code})` })),
              ]}
            />
            <InputField
              id="iss-qty"
              label="Quantity (L)"
              type="number"
              step="0.001"
              required
              value={issueForm.quantityLitres}
              onChange={(e) => setIssueForm((f) => ({ ...f, quantityLitres: e.target.value }))}
            />
            <InputField
              id="iss-at"
              label="Dispensed At"
              type="datetime-local"
              required
              value={issueForm.dispensedAt}
              onChange={(e) => setIssueForm((f) => ({ ...f, dispensedAt: e.target.value }))}
            />
            <InputField
              id="iss-rec"
              label="Recipient Name"
              placeholder="Contract operator or staff name"
              value={issueForm.recipientNameText}
              onChange={(e) => setIssueForm((f) => ({ ...f, recipientNameText: e.target.value }))}
            />
            <InputField
              id="iss-hm"
              label="Hour Meter Reading"
              type="number"
              step="0.1"
              value={issueForm.hourMeterReading}
              onChange={(e) => setIssueForm((f) => ({ ...f, hourMeterReading: e.target.value }))}
            />
            <InputField
              id="iss-tot-o"
              label="Totalizer Opening (L)"
              type="number"
              step="0.001"
              value={issueForm.totalizerOpeningLitres}
              onChange={(e) => setIssueForm((f) => ({ ...f, totalizerOpeningLitres: e.target.value }))}
            />
            <InputField
              id="iss-tot-c"
              label="Totalizer Closing (L)"
              type="number"
              step="0.001"
              value={issueForm.totalizerClosingLitres}
              onChange={(e) => setIssueForm((f) => ({ ...f, totalizerClosingLitres: e.target.value }))}
            />
            <InputField
              id="iss-slip"
              label="Slip / Voucher Number"
              value={issueForm.slipVoucherNumber}
              onChange={(e) => setIssueForm((f) => ({ ...f, slipVoucherNumber: e.target.value }))}
            />
            <InputField
              id="iss-loc"
              label="Work Location"
              value={issueForm.workLocationText}
              onChange={(e) => setIssueForm((f) => ({ ...f, workLocationText: e.target.value }))}
            />
          </div>
          {!issueForm.requestId && (
            <TextareaField
              id="iss-direct-reason"
              label="Direct Issue Reason (min 10 chars)"
              required
              placeholder="Why is this dispensed without a prior fuel request?"
              value={issueForm.directIssueReason}
              onChange={(e) => setIssueForm((f) => ({ ...f, directIssueReason: e.target.value }))}
            />
          )}
          <div className="flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-300">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={issueForm.fullTankIndicator}
                onChange={(e) => setIssueForm((f) => ({ ...f, fullTankIndicator: e.target.checked }))}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              Full-tank fill
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={issueForm.offlineCaptured}
                onChange={(e) => setIssueForm((f) => ({ ...f, offlineCaptured: e.target.checked }))}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              Offline-captured dispense
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-2 dark:border-slate-700/60">
            <button type="button" onClick={() => setIssueOpen(false)} className="btn btn-outline btn-sm">Cancel</button>
            <button type="submit" disabled={submitting} className="btn btn-primary btn-sm">
              {submitting ? "Posting..." : "Post Issue"}
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Acknowledge Issue Modal */}
      <ModalBasic isOpen={Boolean(ackTarget)} onClose={() => setAckTarget(null)} title={`Acknowledge ${ackTarget?.issueCode || "Issue"}`} size="md">
        <form onSubmit={handleAcknowledge} className="space-y-4 p-5">
          <SelectField
            id="ack-outcome"
            label="Outcome"
            value={ackForm.outcome}
            onChange={(e) => setAckForm((f) => ({ ...f, outcome: e.target.value }))}
            options={FUEL_ACK_OUTCOME_OPTIONS}
          />
          <InputField
            id="ack-qty"
            label="Acknowledged Quantity (L)"
            type="number"
            step="0.001"
            value={ackForm.acknowledgedQuantityLitres}
            onChange={(e) => setAckForm((f) => ({ ...f, acknowledgedQuantityLitres: e.target.value }))}
          />
          <TextareaField
            id="ack-note"
            label="Note"
            value={ackForm.note}
            onChange={(e) => setAckForm((f) => ({ ...f, note: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAckTarget(null)} className="btn btn-outline btn-sm">Cancel</button>
            <button type="submit" disabled={submitting} className="btn btn-primary btn-sm">
              {submitting ? "Saving..." : "Record Acknowledgement"}
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Record Physical Return Modal */}
      <ModalBasic isOpen={returnOpen} onClose={() => setReturnOpen(false)} title="Record Physical Fuel Return" size="md">
        <form onSubmit={handleRecordReturn} className="space-y-4 p-5">
          <SelectField
            id="ret-storage"
            label="Storage"
            required
            value={returnForm.storageId || effectiveStorageId}
            onChange={(e) => setReturnForm((f) => ({ ...f, storageId: e.target.value }))}
            options={storages.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
          />
          <SelectField
            id="ret-kind"
            label="Return Kind"
            value={returnForm.kind}
            onChange={(e) => setReturnForm((f) => ({ ...f, kind: e.target.value }))}
            options={FUEL_RETURN_KIND_OPTIONS}
          />
          {returnForm.kind === "MACHINE_RETURN" && (
            <SelectField
              id="ret-machine"
              label="Machine (optional)"
              value={returnForm.machineId}
              onChange={(e) => setReturnForm((f) => ({ ...f, machineId: e.target.value }))}
              options={[
                { value: "", label: "Select machine..." },
                ...dieselMachines.map((m) => ({ value: m.id, label: `${m.name} (${m.code})` })),
              ]}
            />
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              id="ret-qty"
              label="Quantity (L)"
              type="number"
              step="0.001"
              required
              value={returnForm.quantityLitres}
              onChange={(e) => setReturnForm((f) => ({ ...f, quantityLitres: e.target.value }))}
            />
            <InputField
              id="ret-at"
              label="Measured At"
              type="datetime-local"
              required
              value={returnForm.measuredAt}
              onChange={(e) => setReturnForm((f) => ({ ...f, measuredAt: e.target.value }))}
            />
          </div>
          <SelectField
            id="ret-method"
            label="Measurement Method"
            value={returnForm.measurementMethod}
            onChange={(e) => setReturnForm((f) => ({ ...f, measurementMethod: e.target.value }))}
            options={MEASUREMENT_METHOD_OPTIONS}
          />
          <TextareaField
            id="ret-reason"
            label="Reason"
            required
            placeholder="e.g. Shift ended — pumped back to tank"
            value={returnForm.reasonText}
            onChange={(e) => setReturnForm((f) => ({ ...f, reasonText: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReturnOpen(false)} className="btn btn-outline btn-sm">Cancel</button>
            <button type="submit" disabled={submitting} className="btn btn-primary btn-sm">
              {submitting ? "Posting..." : "Post Return"}
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Printable Voucher Modal (safe declarative JSX — no document.write) */}
      <ModalBasic isOpen={Boolean(voucherModal)} onClose={() => setVoucherModal(null)} title="Fuel Issue Voucher" size="md">
        {voucherModal && (
          <div className="space-y-4 p-5 text-xs">
            <dl className="divide-y divide-slate-100 dark:divide-slate-700/60">
              {[
                ["Issue Code", voucherModal.issueCode || voucherModal.code],
                ["Storage", voucherModal.storage?.name || voucherModal.storageCode],
                ["Machine", voucherModal.machine?.name ? `${voucherModal.machine.name} (${voucherModal.machine.code || ""})` : voucherModal.machineCode],
                ["Quantity", formatLitres(voucherModal.quantityLitres)],
                ["Dispensed At", voucherModal.dispensedAt ? formatDate(voucherModal.dispensedAt) : "—"],
                ["Recipient", voucherModal.recipientNameText || voucherModal.recipient?.displayName],
                ["Voucher / Slip No", voucherModal.slipVoucherNumber],
                ["Acknowledgement", formatText(voucherModal.acknowledgement || "PENDING")],
              ]
                .filter(([, v]) => v !== undefined && v !== null && v !== "")
                .map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3 py-2">
                    <dt className="text-slate-500">{k}</dt>
                    <dd className="font-semibold text-slate-800 dark:text-slate-100 text-right">{String(v)}</dd>
                  </div>
                ))}
            </dl>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => window.print()} className="btn btn-primary btn-sm inline-flex items-center gap-1.5">
                <IconPrinter size={14} />
                <span>Print</span>
              </button>
              <button type="button" onClick={() => setVoucherModal(null)} className="btn btn-outline btn-sm">Close</button>
            </div>
          </div>
        )}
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
