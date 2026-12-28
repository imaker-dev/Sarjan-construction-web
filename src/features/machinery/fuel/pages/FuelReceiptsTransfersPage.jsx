import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { IconArrowBackUp, IconArrowDownLeft, IconArrowUpRight, IconCheck, IconEdit, IconPlus, IconReceipt, IconTrash, IconTruckDelivery, IconX } from "@tabler/icons-react";
import { toast } from "sonner";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import DataTable from "@components/ui/DataTable";
import StatusBadge from "@components/ui/StatusBadge";
import ModalBasic from "@components/ui/ModalBasic";
import PermissionLock from "@components/ui/PermissionLock";
import RefreshButton from "@components/ui/RefreshButton";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import { fetchFuelStorages } from "@store/slices/machineryFuel.slice";
import machineryFuelApi from "@store/api/machineryFuel.api";
import useAccess from "@hooks/useAccess";
import { PERMISSIONS } from "@constants/permissions";
import { extractList } from "@utils/api.utils";
import { extractApiError } from "@utils/error.handlers";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";
import {
  FUEL_ERROR_HINTS,
  FUEL_TRANSFER_STATUS_TONES,
  RECEIPT_STATUS_TONES,
  formatFuelInr,
  formatLitres,
  newIdemKey,
  stripEmpty,
} from "../fuel.constants";

const EMPTY_RECEIPT = {
  deliveredAt: new Date().toISOString().slice(0, 16),
  actualQuantityLitres: "",
  statedQuantityLitres: "",
  supplierName: "",
  challanNumber: "",
  invoiceNumber: "",
  unitPriceInr: "",
  totalPriceInr: "",
  vehicleRegistration: "",
  receivedFromText: "",
  remarks: "",
};

function showFuelError(err, fallback) {
  const code = err?.response?.data?.error?.code;
  toast.error(FUEL_ERROR_HINTS[code] || extractApiError(err, fallback));
}

export default function FuelReceiptsTransfersPage() {
  const dispatch = useDispatch();
  const { can } = useAccess();
  const canManage = can({ permissions: [PERMISSIONS.MACHINERY.FUEL_MANAGE] });

  const { storages } = useSelector((s) => s.machineryFuel);
  const [tab, setTab] = useState("receipts");
  const [selectedStorageId, setSelectedStorageId] = useState("");
  const [receipts, setReceipts] = useState([]);
  const [loading, setLoading] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [editReceiptTarget, setEditReceiptTarget] = useState(null);
  const [form, setForm] = useState(EMPTY_RECEIPT);
  const [submitting, setSubmitting] = useState(false);

  const [transfers, setTransfers] = useState([]);
  const [trCreateOpen, setTrCreateOpen] = useState(false);
  const [trForm, setTrForm] = useState({
    sourceStorageId: "",
    destinationStorageId: "",
    quantityLitres: "",
    reasonText: "",
  });
  const [trReceiveTarget, setTrReceiveTarget] = useState(null);
  const [trReceiveForm, setTrReceiveForm] = useState({
    receivedQuantityLitres: "",
    receivedAt: new Date().toISOString().slice(0, 16),
    note: "",
    dispute: false,
  });
  const [trCloseTarget, setTrCloseTarget] = useState(null);
  const [trCloseForm, setTrCloseForm] = useState({
    lossAcceptedLitres: "0",
    lossReasonText: "",
    closureNote: "",
  });
  const [trReturnTarget, setTrReturnTarget] = useState(null);
  const [trReturnForm, setTrReturnForm] = useState({
    returnedQuantityLitres: "",
    returnedAt: new Date().toISOString().slice(0, 16),
    note: "",
  });

  useEffect(() => {
    if (!storages.length) dispatch(fetchFuelStorages({ limit: 50 }));
  }, [dispatch, storages.length]);

  const effectiveStorageId = selectedStorageId || storages[0]?.id || "";

  const loadReceipts = useCallback(async () => {
    if (!effectiveStorageId) return;
    setLoading(true);
    try {
      const res = await machineryFuelApi.listReceiptsApi({
        storageId: effectiveStorageId,
        params: { limit: 50 },
      });
      setReceipts(extractList(res.data, "items"));
    } catch (err) {
      showFuelError(err, "Failed to load supplier receipts");
    } finally {
      setLoading(false);
    }
  }, [effectiveStorageId]);

  const loadTransfers = useCallback(async () => {
    if (!effectiveStorageId) return;
    setLoading(true);
    try {
      const res = await machineryFuelApi.listTransfersApi({
        storageId: effectiveStorageId,
        limit: 50,
      });
      setTransfers(extractList(res.data, "items"));
    } catch (err) {
      showFuelError(err, "Failed to load transfers");
    } finally {
      setLoading(false);
    }
  }, [effectiveStorageId]);

  useEffect(() => {
    if (!effectiveStorageId) return undefined;
    let cancelled = false;
    if (tab === "receipts") {
      machineryFuelApi
        .listReceiptsApi({ storageId: effectiveStorageId, params: { limit: 50 } })
        .then((res) => {
          if (!cancelled) setReceipts(extractList(res.data, "items"));
        })
        .catch((err) => {
          if (!cancelled) showFuelError(err, "Failed to load supplier receipts");
        });
    } else if (tab === "transfers") {
      machineryFuelApi
        .listTransfersApi({ storageId: effectiveStorageId, limit: 50 })
        .then((res) => {
          if (!cancelled) setTransfers(extractList(res.data, "items"));
        })
        .catch((err) => {
          if (!cancelled) showFuelError(err, "Failed to load transfers");
        });
    }
    return () => {
      cancelled = true;
    };
  }, [tab, effectiveStorageId]);

  const handleCreateTransfer = async (e) => {
    e.preventDefault();
    const src = trForm.sourceStorageId || effectiveStorageId;
    if (!src || !trForm.destinationStorageId || !trForm.quantityLitres || !trForm.reasonText.trim()) {
      toast.error("Source, destination, quantity, and reason are required.");
      return;
    }
    setSubmitting(true);
    try {
      await machineryFuelApi.createTransferApi({
        sourceStorageId: src,
        destinationStorageId: trForm.destinationStorageId,
        quantityLitres: Number(trForm.quantityLitres),
        reasonText: trForm.reasonText.trim(),
        idempotencyKey: newIdemKey("transfer"),
      });
      toast.success("Transfer draft created.");
      setTrCreateOpen(false);
      setTrForm({ sourceStorageId: "", destinationStorageId: "", quantityLitres: "", reasonText: "" });
      loadTransfers();
    } catch (err) {
      showFuelError(err, "Failed to create transfer");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDispatchTransfer = useCallback(
    async (tr) => {
      try {
        await machineryFuelApi.dispatchTransferApi({
          transferId: tr.id,
          values: { expectedVersion: tr.version, idempotencyKey: newIdemKey("dispatch-tr") },
        });
        toast.success("Transfer dispatched (source stock debited).");
        loadTransfers();
      } catch (err) {
        showFuelError(err, "Failed to dispatch transfer");
      }
    },
    [loadTransfers]
  );

  const handleReceiveTransfer = async (e) => {
    e.preventDefault();
    if (!trReceiveTarget || !trReceiveForm.receivedQuantityLitres) return;
    setSubmitting(true);
    try {
      await machineryFuelApi.receiveTransferApi({
        transferId: trReceiveTarget.id,
        values: stripEmpty({
          receivedQuantityLitres: Number(trReceiveForm.receivedQuantityLitres),
          receivedAt: new Date(trReceiveForm.receivedAt).toISOString(),
          note: trReceiveForm.note.trim(),
          dispute: trReceiveForm.dispute || undefined,
          idempotencyKey: newIdemKey("recv-tr"),
        }),
      });
      toast.success("Transfer receipt recorded.");
      setTrReceiveTarget(null);
      loadTransfers();
    } catch (err) {
      showFuelError(err, "Failed to receive transfer");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseTransfer = async (e) => {
    e.preventDefault();
    if (!trCloseTarget) return;
    setSubmitting(true);
    try {
      await machineryFuelApi.closeTransferApi({
        transferId: trCloseTarget.id,
        values: stripEmpty({
          lossAcceptedLitres:
            trCloseForm.lossAcceptedLitres !== "" ? Number(trCloseForm.lossAcceptedLitres) : undefined,
          lossReasonText: trCloseForm.lossReasonText.trim(),
          closureNote: trCloseForm.closureNote.trim(),
          expectedVersion: trCloseTarget.version,
          idempotencyKey: newIdemKey("close-tr"),
        }),
      });
      toast.success("Transfer closed.");
      setTrCloseTarget(null);
      loadTransfers();
    } catch (err) {
      showFuelError(err, "Failed to close transfer");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelTransfer = useCallback(
    async (tr) => {
      try {
        await machineryFuelApi.cancelTransferApi({
          transferId: tr.id,
          values: { expectedVersion: tr.version, idempotencyKey: newIdemKey("cancel-tr") },
        });
        toast.success("Transfer draft cancelled.");
        loadTransfers();
      } catch (err) {
        showFuelError(err, "Failed to cancel transfer");
      }
    },
    [loadTransfers]
  );

  const storageById = useMemo(() => new Map(storages.map((s) => [s.id, s])), [storages]);

  const transferColumns = useMemo(
    () => [
      {
        key: "route",
        header: "From → To",
        render: (t) => (
          <div className="text-xs">
            <span className="font-semibold text-slate-800 dark:text-slate-100">
              {storageById.get(t.sourceStorageId)?.code || t.sourceStorage?.code || "Source"} →{" "}
              {storageById.get(t.destinationStorageId)?.code || t.destinationStorage?.code || "Dest"}
            </span>
            <span className="block text-[11px] text-slate-400 truncate max-w-[220px]">
              {t.reasonText || "—"}
            </span>
          </div>
        ),
      },
      {
        key: "qty",
        header: "Sent / Received",
        align: "right",
        render: (t) => (
          <div className="text-xs text-right tabular-nums">
            <span className="block font-semibold">{formatLitres(t.quantityLitres)}</span>
            {t.receivedQuantityLitres != null && (
              <span className="block text-[10px] text-slate-400">
                Rcvd: {formatLitres(t.receivedQuantityLitres)}
              </span>
            )}
          </div>
        ),
      },
      {
        key: "status",
        header: "Status",
        render: (t) => (
          <StatusBadge
            label={formatText(t.status)}
            tone={FUEL_TRANSFER_STATUS_TONES[t.status] || "slate"}
            size="xs"
          />
        ),
      },
    ],
    [storageById]
  );

  const handleReturnToSource = async (e) => {
    e.preventDefault();
    if (!trReturnTarget || !trReturnForm.returnedQuantityLitres) return;
    setSubmitting(true);
    try {
      await machineryFuelApi.returnTransferToSourceApi({
        transferId: trReturnTarget.id,
        values: stripEmpty({
          returnedQuantityLitres: Number(trReturnForm.returnedQuantityLitres),
          returnedAt: new Date(trReturnForm.returnedAt).toISOString(),
          note: trReturnForm.note.trim(),
          idempotencyKey: newIdemKey("ret-src"),
        }),
      });
      toast.success("Undelivered fuel returned to source.");
      setTrReturnTarget(null);
      loadTransfers();
    } catch (err) {
      showFuelError(err, "Failed to return transfer fuel to source");
    } finally {
      setSubmitting(false);
    }
  };

  const transferActions = useMemo(
    () => [
      {
        label: "Dispatch",
        icon: IconArrowUpRight,
        hidden: (t) => !canManage || t.status !== "DRAFT",
        onClick: handleDispatchTransfer,
      },
      {
        label: "Receive",
        icon: IconArrowDownLeft,
        hidden: (t) =>
          !canManage || !["DISPATCHED", "IN_TRANSIT", "PARTIALLY_RECEIVED"].includes(t.status),
        onClick: (t) => {
          setTrReceiveTarget(t);
          setTrReceiveForm({
            receivedQuantityLitres: String(t.quantityLitres ?? ""),
            receivedAt: new Date().toISOString().slice(0, 16),
            note: "",
            dispute: false,
          });
        },
      },
      {
        label: "Return to Source",
        icon: IconArrowBackUp,
        hidden: (t) =>
          !canManage || !["DISPATCHED", "IN_TRANSIT", "PARTIALLY_RECEIVED", "DISPUTED"].includes(t.status),
        onClick: (t) => {
          setTrReturnTarget(t);
          setTrReturnForm({
            returnedQuantityLitres: "",
            returnedAt: new Date().toISOString().slice(0, 16),
            note: "",
          });
        },
      },
      {
        label: "Close",
        icon: IconCheck,
        hidden: (t) => !canManage || !["DISPUTED", "PARTIALLY_RECEIVED", "RECEIVED"].includes(t.status),
        onClick: (t) => {
          setTrCloseTarget(t);
          setTrCloseForm({ lossAcceptedLitres: "0", lossReasonText: "", closureNote: "" });
        },
      },
      {
        label: "Cancel",
        icon: IconX,
        hidden: (t) => !canManage || t.status !== "DRAFT",
        onClick: handleCancelTransfer,
      },
    ],
    [canManage, handleDispatchTransfer, handleCancelTransfer]
  );

  const expectedTotal = useMemo(() => {
    const qty = Number(form.actualQuantityLitres);
    const price = Number(form.unitPriceInr);
    if (!qty || !price) return null;
    return qty * price;
  }, [form.actualQuantityLitres, form.unitPriceInr]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!effectiveStorageId || !form.actualQuantityLitres) {
      toast.error("Storage and actual quantity are required.");
      return;
    }
    setSubmitting(true);
    try {
      const payload = stripEmpty({
        deliveredAt: new Date(form.deliveredAt).toISOString(),
        actualQuantityLitres: Number(form.actualQuantityLitres),
        statedQuantityLitres: form.statedQuantityLitres !== "" ? Number(form.statedQuantityLitres) : undefined,
        supplierName: form.supplierName.trim(),
        challanNumber: form.challanNumber.trim(),
        invoiceNumber: form.invoiceNumber.trim(),
        unitPriceInr: form.unitPriceInr !== "" ? Number(form.unitPriceInr) : undefined,
        totalPriceInr: form.totalPriceInr !== "" ? Number(form.totalPriceInr) : undefined,
        vehicleRegistration: form.vehicleRegistration.trim(),
        receivedFromText: form.receivedFromText.trim(),
        remarks: form.remarks.trim(),
        idempotencyKey: newIdemKey("receipt"),
      });
      if (editReceiptTarget) {
        await machineryFuelApi.updateReceiptApi({
          receiptId: editReceiptTarget.id,
          values: { ...payload, expectedVersion: editReceiptTarget.version },
        });
        toast.success("Receipt draft updated.");
      } else {
        await machineryFuelApi.createReceiptApi({ storageId: effectiveStorageId, values: payload });
        toast.success("Receipt draft recorded.");
      }
      setCreateOpen(false);
      setEditReceiptTarget(null);
      setForm(EMPTY_RECEIPT);
      loadReceipts();
    } catch (err) {
      showFuelError(err, "Failed to record receipt");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePost = useCallback(
    async (receipt) => {
      try {
        await machineryFuelApi.postReceiptApi({
          receiptId: receipt.id,
          values: {
            expectedVersion: receipt.version,
            idempotencyKey: newIdemKey("post-receipt"),
          },
        });
        toast.success("Receipt posted to ledger.");
        loadReceipts();
      } catch (err) {
        showFuelError(err, "Failed to post receipt");
      }
    },
    [loadReceipts]
  );

  const handleDiscard = useCallback(
    async (receipt) => {
      try {
        await machineryFuelApi.discardReceiptApi({
          receiptId: receipt.id,
          values: {
            expectedVersion: receipt.version,
            idempotencyKey: newIdemKey("discard-receipt"),
          },
        });
        toast.success("Receipt draft discarded.");
        loadReceipts();
      } catch (err) {
        showFuelError(err, "Failed to discard receipt");
      }
    },
    [loadReceipts]
  );

  const columns = useMemo(
    () => [
      {
        key: "supplier",
        header: "Supplier / Challan",
        render: (r) => (
          <div className="text-xs">
            <span className="block font-semibold text-slate-800 dark:text-slate-100">
              {r.supplierName || "Supplier Delivery"}
            </span>
            <span className="block font-mono text-[11px] text-slate-400">
              {r.challanNumber || r.invoiceNumber || "—"}
              {r.vehicleRegistration ? ` • ${r.vehicleRegistration}` : ""}
            </span>
          </div>
        ),
      },
      {
        key: "deliveredAt",
        header: "Delivered",
        render: (r) => (
          <span className="text-xs tabular-nums">
            {r.deliveredAt ? formatDate(r.deliveredAt) : "—"}
          </span>
        ),
      },
      {
        key: "qty",
        header: "Actual / Discrepancy",
        align: "right",
        render: (r) => (
          <div className="text-xs text-right tabular-nums">
            <span className="block font-semibold">{formatLitres(r.actualQuantityLitres)}</span>
            {r.discrepancyLitres != null && Number(r.discrepancyLitres) !== 0 && (
              <span className="block text-[10px] text-amber-600 dark:text-amber-400">
                Diff: {formatLitres(r.discrepancyLitres)}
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
    ],
    []
  );

  const actions = useMemo(
    () => [
      {
        label: "Edit Draft",
        icon: IconEdit,
        hidden: (r) => !canManage || r.status !== "DRAFT",
        onClick: (r) => {
          setEditReceiptTarget(r);
          setForm({
            deliveredAt: r.deliveredAt ? new Date(r.deliveredAt).toISOString().slice(0, 16) : new Date().toISOString().slice(0, 16),
            actualQuantityLitres: r.actualQuantityLitres != null ? String(r.actualQuantityLitres) : "",
            statedQuantityLitres: r.statedQuantityLitres != null ? String(r.statedQuantityLitres) : "",
            supplierName: r.supplierName || "",
            challanNumber: r.challanNumber || "",
            invoiceNumber: r.invoiceNumber || "",
            unitPriceInr: r.unitPriceInr != null ? String(r.unitPriceInr) : "",
            totalPriceInr: r.totalPriceInr != null ? String(r.totalPriceInr) : "",
            vehicleRegistration: r.vehicleRegistration || "",
            receivedFromText: r.receivedFromText || "",
            remarks: r.remarks || "",
          });
          setCreateOpen(true);
        },
      },
      {
        label: "Post to Ledger",
        icon: IconCheck,
        hidden: (r) => !canManage || r.status !== "DRAFT",
        onClick: handlePost,
      },
      {
        label: "Discard Draft",
        icon: IconTrash,
        hidden: (r) => !canManage || r.status !== "DRAFT",
        onClick: handleDiscard,
      },
    ],
    [canManage, handlePost, handleDiscard]
  );

  return (
    <div className="space-y-5">
      <PageHeaderBanner
        title="Receipts & Transfers"
        description="Record supplier diesel deliveries, verify stated vs actual discrepancies, and manage inter-storage transfers."
      />

      <div role="tablist" className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-700/60">
        {[
          { key: "receipts", label: "Supplier Receipts", icon: IconReceipt },
          { key: "transfers", label: "Transfers", icon: IconTruckDelivery },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors ${
                active
                  ? "border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400"
                  : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400"
              }`}
            >
              <Icon size={15} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === "receipts" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="w-72">
              <SelectField
                id="rcp-storage"
                label="Storage"
                value={effectiveStorageId}
                onChange={(e) => setSelectedStorageId(e.target.value)}
                options={storages.map((s) => ({
                  value: s.id,
                  label: `${s.name} (${s.code})`,
                }))}
              />
            </div>
            <div className="flex items-center gap-2">
              <PermissionLock
                allowed={canManage && Boolean(effectiveStorageId)}
                permission={PERMISSIONS.MACHINERY.FUEL_MANAGE}
                reason="Select a storage and hold Fuel Manage permission."
              >
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
                >
                  <IconPlus size={15} />
                  <span>Record Receipt</span>
                </button>
              </PermissionLock>
              <RefreshButton onClick={loadReceipts} loading={loading} />
            </div>
          </div>

          <DataTable
            columns={columns}
            data={receipts}
            actions={actions}
            loading={loading}
            empty={{
              icon: IconReceipt,
              title: "No Receipts Found",
              description: "Record a supplier delivery draft to track diesel stock inflows.",
            }}
          />
        </div>
      )}

      {tab === "transfers" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="w-72">
              <SelectField
                id="tr-storage"
                label="Storage (Source or Destination)"
                value={effectiveStorageId}
                onChange={(e) => setSelectedStorageId(e.target.value)}
                options={storages.map((s) => ({
                  value: s.id,
                  label: `${s.name} (${s.code})`,
                }))}
              />
            </div>
            <div className="flex items-center gap-2">
              <PermissionLock
                allowed={canManage && storages.length >= 2}
                permission={PERMISSIONS.MACHINERY.FUEL_MANAGE}
                reason="Requires at least 2 storages and Fuel Manage permission."
              >
                <button
                  type="button"
                  onClick={() => setTrCreateOpen(true)}
                  className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
                >
                  <IconPlus size={15} />
                  <span>New Transfer</span>
                </button>
              </PermissionLock>
              <RefreshButton onClick={loadTransfers} loading={loading} />
            </div>
          </div>

          <DataTable
            columns={transferColumns}
            data={transfers}
            actions={transferActions}
            loading={loading}
            empty={{
              icon: IconTruckDelivery,
              title: "No Transfers Found",
              description: "Create a transfer draft to move diesel between site storages.",
            }}
          />
        </div>
      )}

      {/* Create Transfer Modal */}
      <ModalBasic isOpen={trCreateOpen} onClose={() => setTrCreateOpen(false)} title="Create Fuel Transfer (Draft)" size="md">
        <form onSubmit={handleCreateTransfer} className="space-y-4 p-5">
          <SelectField
            id="tr-src"
            label="Source Storage"
            required
            value={trForm.sourceStorageId || effectiveStorageId}
            onChange={(e) => setTrForm((f) => ({ ...f, sourceStorageId: e.target.value }))}
            options={storages.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
          />
          <SelectField
            id="tr-dst"
            label="Destination Storage"
            required
            value={trForm.destinationStorageId}
            onChange={(e) => setTrForm((f) => ({ ...f, destinationStorageId: e.target.value }))}
            options={[
              { value: "", label: "Select destination..." },
              ...storages
                .filter((s) => s.id !== (trForm.sourceStorageId || effectiveStorageId))
                .map((s) => ({ value: s.id, label: `${s.name} (${s.code})` })),
            ]}
          />
          <InputField
            id="tr-qty"
            label="Quantity (L)"
            type="number"
            step="0.001"
            required
            value={trForm.quantityLitres}
            onChange={(e) => setTrForm((f) => ({ ...f, quantityLitres: e.target.value }))}
          />
          <TextareaField
            id="tr-reason"
            label="Reason"
            required
            placeholder="e.g. Site B replenishment"
            value={trForm.reasonText}
            onChange={(e) => setTrForm((f) => ({ ...f, reasonText: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTrCreateOpen(false)} className="btn btn-outline btn-sm">Cancel</button>
            <button type="submit" disabled={submitting} className="btn btn-primary btn-sm">
              {submitting ? "Creating..." : "Create Draft"}
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Receive Transfer Modal */}
      <ModalBasic isOpen={Boolean(trReceiveTarget)} onClose={() => setTrReceiveTarget(null)} title="Receive Fuel Transfer" size="md">
        <form onSubmit={handleReceiveTransfer} className="space-y-4 p-5">
          <InputField
            id="tr-rec-qty"
            label="Received Quantity (L)"
            type="number"
            step="0.001"
            required
            value={trReceiveForm.receivedQuantityLitres}
            onChange={(e) => setTrReceiveForm((f) => ({ ...f, receivedQuantityLitres: e.target.value }))}
          />
          <InputField
            id="tr-rec-at"
            label="Received At"
            type="datetime-local"
            required
            value={trReceiveForm.receivedAt}
            onChange={(e) => setTrReceiveForm((f) => ({ ...f, receivedAt: e.target.value }))}
          />
          <TextareaField
            id="tr-rec-note"
            label="Note"
            value={trReceiveForm.note}
            onChange={(e) => setTrReceiveForm((f) => ({ ...f, note: e.target.value }))}
          />
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={trReceiveForm.dispute}
              onChange={(e) => setTrReceiveForm((f) => ({ ...f, dispute: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-rose-600"
            />
            Mark as disputed (short / discrepancy on arrival)
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTrReceiveTarget(null)} className="btn btn-outline btn-sm">Cancel</button>
            <button type="submit" disabled={submitting} className="btn btn-primary btn-sm">
              {submitting ? "Posting..." : "Post Receipt"}
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Close Transfer Modal */}
      <ModalBasic isOpen={Boolean(trCloseTarget)} onClose={() => setTrCloseTarget(null)} title="Close Transfer" size="md">
        <form onSubmit={handleCloseTransfer} className="space-y-4 p-5">
          <InputField
            id="tr-loss"
            label="Loss Accepted (L)"
            type="number"
            min="0"
            step="0.001"
            value={trCloseForm.lossAcceptedLitres}
            onChange={(e) => setTrCloseForm((f) => ({ ...f, lossAcceptedLitres: e.target.value }))}
          />
          <TextareaField
            id="tr-loss-reason"
            label="Loss Reason (if accepted > 0)"
            value={trCloseForm.lossReasonText}
            onChange={(e) => setTrCloseForm((f) => ({ ...f, lossReasonText: e.target.value }))}
          />
          <TextareaField
            id="tr-close-note"
            label="Closure Note"
            value={trCloseForm.closureNote}
            onChange={(e) => setTrCloseForm((f) => ({ ...f, closureNote: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTrCloseTarget(null)} className="btn btn-outline btn-sm">Cancel</button>
            <button type="submit" disabled={submitting} className="btn btn-primary btn-sm">
              {submitting ? "Closing..." : "Close Transfer"}
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Return Transfer to Source Modal */}
      <ModalBasic isOpen={Boolean(trReturnTarget)} onClose={() => setTrReturnTarget(null)} title="Return Undelivered Fuel to Source" size="md">
        <form onSubmit={handleReturnToSource} className="space-y-4 p-5">
          <InputField
            id="tr-rts-qty"
            label="Returned Quantity (L)"
            type="number"
            step="0.001"
            required
            value={trReturnForm.returnedQuantityLitres}
            onChange={(e) => setTrReturnForm((f) => ({ ...f, returnedQuantityLitres: e.target.value }))}
          />
          <InputField
            id="tr-rts-at"
            label="Returned At"
            type="datetime-local"
            required
            value={trReturnForm.returnedAt}
            onChange={(e) => setTrReturnForm((f) => ({ ...f, returnedAt: e.target.value }))}
          />
          <TextareaField
            id="tr-rts-note"
            label="Note"
            value={trReturnForm.note}
            onChange={(e) => setTrReturnForm((f) => ({ ...f, note: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTrReturnTarget(null)} className="btn btn-outline btn-sm">Cancel</button>
            <button type="submit" disabled={submitting} className="btn btn-primary btn-sm">
              {submitting ? "Posting..." : "Post Return"}
            </button>
          </div>
        </form>
      </ModalBasic>

      <ModalBasic
        isOpen={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setEditReceiptTarget(null);
        }}
        title={editReceiptTarget ? "Edit Supplier Receipt (Draft)" : "Record Supplier Receipt (Draft)"}
        size="lg"
      >
        <form onSubmit={handleCreate} className="space-y-4 p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              id="rcp-at"
              label="Delivered At"
              type="datetime-local"
              required
              value={form.deliveredAt}
              onChange={(e) => setForm((f) => ({ ...f, deliveredAt: e.target.value }))}
            />
            <InputField
              id="rcp-actual"
              label="Actual Quantity (L)"
              type="number"
              step="0.001"
              required
              value={form.actualQuantityLitres}
              onChange={(e) => setForm((f) => ({ ...f, actualQuantityLitres: e.target.value }))}
            />
            <InputField
              id="rcp-stated"
              label="Stated Quantity (L)"
              type="number"
              step="0.001"
              value={form.statedQuantityLitres}
              onChange={(e) => setForm((f) => ({ ...f, statedQuantityLitres: e.target.value }))}
            />
            <InputField
              id="rcp-supplier"
              label="Supplier Name"
              placeholder="e.g. Bharat Petroleum"
              value={form.supplierName}
              onChange={(e) => setForm((f) => ({ ...f, supplierName: e.target.value }))}
            />
            <InputField
              id="rcp-challan"
              label="Challan Number"
              value={form.challanNumber}
              onChange={(e) => setForm((f) => ({ ...f, challanNumber: e.target.value }))}
            />
            <InputField
              id="rcp-inv"
              label="Invoice Number"
              value={form.invoiceNumber}
              onChange={(e) => setForm((f) => ({ ...f, invoiceNumber: e.target.value }))}
            />
            <InputField
              id="rcp-unit"
              label="Unit Price (INR / L)"
              type="number"
              step="0.01"
              value={form.unitPriceInr}
              onChange={(e) => setForm((f) => ({ ...f, unitPriceInr: e.target.value }))}
            />
            <InputField
              id="rcp-total"
              label="Total Price (INR)"
              type="number"
              step="0.01"
              value={form.totalPriceInr}
              onChange={(e) => setForm((f) => ({ ...f, totalPriceInr: e.target.value }))}
            />
            <InputField
              id="rcp-veh"
              label="Vehicle Registration"
              value={form.vehicleRegistration}
              onChange={(e) => setForm((f) => ({ ...f, vehicleRegistration: e.target.value }))}
            />
            <InputField
              id="rcp-from"
              label="Received From"
              value={form.receivedFromText}
              onChange={(e) => setForm((f) => ({ ...f, receivedFromText: e.target.value }))}
            />
          </div>
          {expectedTotal != null && (
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
              Expected total (unit × actual): <strong>{formatFuelInr(expectedTotal)}</strong> (must match total price within ±1.00 INR).
            </p>
          )}
          <TextareaField
            id="rcp-remarks"
            label="Remarks"
            value={form.remarks}
            onChange={(e) => setForm((f) => ({ ...f, remarks: e.target.value }))}
          />
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-2 dark:border-slate-700/60">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn btn-outline btn-sm">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn btn-primary btn-sm">
              {submitting ? "Saving..." : "Save Draft"}
            </button>
          </div>
        </form>
      </ModalBasic>
    </div>
  );
}
