import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  IconAlertTriangle,
  IconChartLine,
  IconCheck,
  IconEye,
  IconGasStation,
  IconPlus,
} from "@tabler/icons-react";
import { toast } from "sonner";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import SlidingTabs from "@components/ui/SlidingTabs";
import StatCard from "@components/ui/StatCard";
import DataTable from "@components/ui/DataTable";
import StatusBadge from "@components/ui/StatusBadge";
import ModalBasic from "@components/ui/ModalBasic";
import PermissionLock from "@components/ui/PermissionLock";
import RefreshButton from "@components/ui/RefreshButton";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import { listMachines } from "@store/slices/machinery.slice";
import machineryFuelApi from "@store/api/machineryFuel.api";
import useAccess from "@hooks/useAccess";
import { PERMISSIONS } from "@constants/permissions";
import { extractList } from "@utils/api.utils";
import { extractApiError } from "@utils/error.handlers";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";
import { FUEL_ERROR_HINTS, formatLitres, newIdemKey, stripEmpty } from "../fuel.constants";
import FuelDetailDrawer from "../components/FuelDetailDrawer";
import FuelEvidenceUploader from "../components/FuelEvidenceUploader";

function showFuelError(err, fallback) {
  const code = err?.response?.data?.error?.code;
  toast.error(FUEL_ERROR_HINTS[code] || extractApiError(err, fallback));
}

const LEVEL_METHODS = [
  { value: "MEASURED_LITRES", label: "Measured Litres" },
  { value: "GAUGE_LITRES", label: "Gauge Litres" },
  { value: "VISUAL_PERCENT", label: "Visual Percent" },
  { value: "UNKNOWN", label: "Unknown" },
];

const CYCLE_METHODS = [
  { value: "MEASURED_BALANCE", label: "Measured Balance" },
  { value: "FULL_TO_FULL", label: "Full to Full" },
  { value: "ESTIMATED_OBSERVATION", label: "Estimated Observation" },
];

export default function FuelConsumptionPage() {
  const dispatch = useDispatch();
  const { can } = useAccess();
  const canManage = can({ permissions: [PERMISSIONS.MACHINERY.FUEL_MANAGE] });
  const { machines } = useSelector((s) => s.machinery);
  const dieselMachines = useMemo(
    () => machines.filter((m) => !m.energyType || ["DIESEL", "HYBRID"].includes(m.energyType)),
    [machines]
  );

  const [selectedMachineId, setSelectedMachineId] = useState("");
  const effectiveMachineId = selectedMachineId || dieselMachines[0]?.id || "";
  const [tab, setTab] = useState("cycles");
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [summary, setSummary] = useState(null);
  const [cycles, setCycles] = useState([]);
  const [observations, setObservations] = useState([]);
  const [fills, setFills] = useState([]);

  const [obsOpen, setObsOpen] = useState(false);
  const [obsForm, setObsForm] = useState({
    method: "MEASURED_LITRES",
    quantityLitres: "",
    percentVisual: "",
    observedAt: new Date().toISOString().slice(0, 16),
    hourMeterReading: "",
    notes: "",
    evidenceFiles: [],
  });

  const [extOpen, setExtOpen] = useState(false);
  const [extForm, setExtForm] = useState({
    sourceType: "EXTERNAL_VENDOR",
    quantityLitres: "",
    dispensedAt: new Date().toISOString().slice(0, 16),
    externalVendorText: "",
    externalReferenceText: "",
    hourMeterReading: "",
    fullTankIndicator: false,
    remarks: "",
    photoFiles: [],
  });

  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [detailTarget, setDetailTarget] = useState(null);

  const [cycleOpen, setCycleOpen] = useState(false);
  const [cycleForm, setCycleForm] = useState({
    method: "MEASURED_BALANCE",
    openingObservationId: "",
    closingObservationId: "",
    openingFillId: "",
    closingFillId: "",
    uncertaintyLabel: "",
  });

  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewForm, setReviewForm] = useState({ outcome: "REVIEWED", reviewNote: "" });

  useEffect(() => {
    if (!machines.length) dispatch(listMachines({ limit: 100 }));
  }, [dispatch, machines.length]);

  const summaryParams = useMemo(
    () =>
      stripEmpty({
        from: dateFrom ? new Date(dateFrom).toISOString() : undefined,
        to: dateTo ? new Date(`${dateTo}T23:59:59`).toISOString() : undefined,
      }),
    [dateFrom, dateTo]
  );

  const refresh = useCallback(async () => {
    if (!effectiveMachineId) return;
    setLoading(true);
    try {
      const [sumRes, cycRes, obsRes, fillRes] = await Promise.all([
        machineryFuelApi.getConsumptionSummaryApi({
          machineId: effectiveMachineId,
          params: summaryParams,
        }),
        machineryFuelApi.listCyclesApi({ machineId: effectiveMachineId, params: { limit: 50 } }),
        machineryFuelApi.listObservationsApi({ machineId: effectiveMachineId, params: { limit: 50 } }),
        machineryFuelApi.listMachineFillsApi({ machineId: effectiveMachineId, params: { limit: 100 } }),
      ]);
      setSummary(sumRes.data);
      setCycles(extractList(cycRes.data, "items"));
      setObservations(extractList(obsRes.data, "items"));
      setFills(extractList(fillRes.data, "items"));
    } catch (err) {
      showFuelError(err, "Failed to load consumption data");
    } finally {
      setLoading(false);
    }
  }, [effectiveMachineId, summaryParams]);

  useEffect(() => {
    if (!effectiveMachineId) return undefined;
    let cancelled = false;
    Promise.all([
      machineryFuelApi.getConsumptionSummaryApi({
        machineId: effectiveMachineId,
        params: summaryParams,
      }),
      machineryFuelApi.listCyclesApi({ machineId: effectiveMachineId, params: { limit: 50 } }),
      machineryFuelApi.listObservationsApi({ machineId: effectiveMachineId, params: { limit: 50 } }),
      machineryFuelApi.listMachineFillsApi({ machineId: effectiveMachineId, params: { limit: 100 } }),
    ])
      .then(([sumRes, cycRes, obsRes, fillRes]) => {
        if (!cancelled) {
          setSummary(sumRes.data);
          setCycles(extractList(cycRes.data, "items"));
          setObservations(extractList(obsRes.data, "items"));
          setFills(extractList(fillRes.data, "items"));
        }
      })
      .catch((err) => {
        if (!cancelled) showFuelError(err, "Failed to load consumption data");
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveMachineId, summaryParams]);

  const handleRecordObs = async (e) => {
    e.preventDefault();
    if (!effectiveMachineId) return;
    setSubmitting(true);
    try {
      await machineryFuelApi.recordObservationApi({
        machineId: effectiveMachineId,
        values: stripEmpty({
          method: obsForm.method,
          quantityLitres:
            obsForm.method !== "VISUAL_PERCENT" && obsForm.method !== "UNKNOWN" && obsForm.quantityLitres !== ""
              ? Number(obsForm.quantityLitres)
              : undefined,
          percentVisual:
            obsForm.method === "VISUAL_PERCENT" && obsForm.percentVisual !== ""
              ? Number(obsForm.percentVisual)
              : undefined,
          observedAt: new Date(obsForm.observedAt).toISOString(),
          hourMeterReading: obsForm.hourMeterReading !== "" ? Number(obsForm.hourMeterReading) : undefined,
          notes: obsForm.notes.trim(),
          ...(obsForm.evidenceFiles?.length
            ? { evidenceDocumentIds: obsForm.evidenceFiles.map((d) => d.documentId) }
            : {}),
          idempotencyKey: newIdemKey("obs"),
        }),
      });
      toast.success("Level observation recorded.");
      setObsOpen(false);
      refresh();
    } catch (err) {
      showFuelError(err, "Failed to record observation");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordExt = async (e) => {
    e.preventDefault();
    if (!effectiveMachineId || !extForm.quantityLitres) return;
    setSubmitting(true);
    try {
      await machineryFuelApi.recordExternalFillApi({
        machineId: effectiveMachineId,
        values: stripEmpty({
          sourceType: extForm.sourceType,
          quantityLitres: Number(extForm.quantityLitres),
          dispensedAt: new Date(extForm.dispensedAt).toISOString(),
          externalVendorText: extForm.externalVendorText.trim(),
          externalReferenceText: extForm.externalReferenceText.trim(),
          hourMeterReading: extForm.hourMeterReading !== "" ? Number(extForm.hourMeterReading) : undefined,
          fullTankIndicator: extForm.fullTankIndicator || undefined,
          remarks: extForm.remarks.trim(),
          ...(extForm.photoFiles?.length
            ? { photoDocumentIds: extForm.photoFiles.map((d) => d.documentId) }
            : {}),
          idempotencyKey: newIdemKey("ext-fill"),
        }),
      });
      toast.success("External vendor fill recorded.");
      setExtOpen(false);
      refresh();
    } catch (err) {
      showFuelError(err, "Failed to record external fill");
    } finally {
      setSubmitting(false);
    }
  };

  const handleComputeCycle = async (e) => {
    e.preventDefault();
    if (!effectiveMachineId) return;
    if (cycleForm.method === "ESTIMATED_OBSERVATION" && cycleForm.uncertaintyLabel.trim().length < 3) {
      toast.error("Uncertainty label must be at least 3 characters.");
      return;
    }
    setSubmitting(true);
    try {
      await machineryFuelApi.computeCycleApi({
        machineId: effectiveMachineId,
        values: stripEmpty({
          method: cycleForm.method,
          openingObservationId:
            cycleForm.method !== "FULL_TO_FULL" ? cycleForm.openingObservationId.trim() : undefined,
          closingObservationId:
            cycleForm.method !== "FULL_TO_FULL" ? cycleForm.closingObservationId.trim() : undefined,
          openingFillId:
            cycleForm.method === "FULL_TO_FULL" ? cycleForm.openingFillId.trim() : undefined,
          closingFillId:
            cycleForm.method === "FULL_TO_FULL" ? cycleForm.closingFillId.trim() : undefined,
          uncertaintyLabel:
            cycleForm.method === "ESTIMATED_OBSERVATION" ? cycleForm.uncertaintyLabel.trim() : undefined,
          idempotencyKey: newIdemKey("cycle"),
        }),
      });
      toast.success("Consumption cycle computed.");
      setCycleOpen(false);
      refresh();
    } catch (err) {
      showFuelError(err, "Failed to compute cycle");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewCycle = async (e) => {
    e.preventDefault();
    if (!reviewTarget || reviewForm.reviewNote.trim().length < 10) {
      toast.error("Review note must be at least 10 characters.");
      return;
    }
    setSubmitting(true);
    try {
      await machineryFuelApi.reviewCycleApi({
        cycleId: reviewTarget.id,
        values: {
          outcome: reviewForm.outcome,
          reviewNote: reviewForm.reviewNote.trim(),
          idempotencyKey: newIdemKey("rev-cycle"),
        },
      });
      toast.success("Consumption cycle reviewed.");
      setReviewTarget(null);
      refresh();
    } catch (err) {
      showFuelError(err, "Failed to review cycle");
    } finally {
      setSubmitting(false);
    }
  };

  const cycleCols = useMemo(
    () => [
      { key: "rev", header: "Method / Rev", render: (c) => <div className="text-xs"><span className="font-semibold block">{formatText(c.method)}</span><span className="text-[11px] text-slate-400">Rev {c.revision ?? 1}</span></div> },
      { key: "cons", header: "Consumption", align: "right", render: (c) => <span className="text-xs font-semibold tabular-nums">{c.consumptionLitres != null ? formatLitres(c.consumptionLitres) : c.unavailableReason || "—"}</span> },
      { key: "hrs", header: "Engine Hrs", align: "right", render: (c) => <span className="text-xs tabular-nums">{c.engineHours ?? "—"}</span> },
      { key: "lph", header: "L / hr", align: "right", render: (c) => <span className="text-xs font-bold tabular-nums">{c.litresPerHour ?? "—"}</span> },
      { key: "review", header: "Review", render: (c) => <StatusBadge label={formatText(c.reviewStatus || "UNREVIEWED")} tone={c.reviewStatus === "REVIEWED" ? "emerald" : c.reviewStatus === "VARIANCE_FLAGGED" ? "amber" : "slate"} size="xs" /> },
    ],
    []
  );

  const cycleActions = useMemo(
    () => [
      {
        label: "Details",
        icon: IconEye,
        onClick: (c) =>
          setDetailTarget({
            title: `Consumption Cycle — ${formatText(c.method)}`,
            recordKey: "cycle",
            loadDetail: () => machineryFuelApi.getCycleApi(c.id),
          }),
      },
      {
        label: "Review",
        icon: IconCheck,
        hidden: (c) => !canManage || c.reviewStatus === "REVIEWED",
        onClick: (c) => setReviewTarget(c),
      },
    ],
    [canManage]
  );

  const obsCols = useMemo(
    () => [
      { key: "method", header: "Method", render: (o) => <StatusBadge label={formatText(o.method)} tone="indigo" size="xs" /> },
      { key: "val", header: "Reading", align: "right", render: (o) => <span className="text-xs font-semibold tabular-nums">{o.method === "VISUAL_PERCENT" ? `${o.percentVisual ?? "—"}%` : formatLitres(o.quantityLitres)}</span> },
      { key: "hm", header: "Hour Meter", align: "right", render: (o) => <span className="text-xs tabular-nums">{o.hourMeterReading != null ? `${Number(o.hourMeterReading).toLocaleString()} hrs` : "—"}</span> },
      { key: "at", header: "Observed At", render: (o) => <span className="text-xs tabular-nums">{o.observedAt ? formatDate(o.observedAt) : "—"}</span> },
      { key: "notes", header: "Notes", render: (o) => <span className="block max-w-[240px] truncate text-xs text-slate-500">{o.notes || "—"}</span> },
    ],
    []
  );

  const observationOptions = useMemo(
    () => [
      { value: "", label: "Select observation..." },
      ...observations.map((o) => ({
        value: o.id,
        label: `${formatText(o.method)} • ${o.method === "VISUAL_PERCENT" ? `${o.percentVisual ?? "—"}%` : formatLitres(o.quantityLitres)} • ${o.observedAt ? formatDate(o.observedAt) : ""}`,
      })),
    ],
    [observations]
  );

  const fillOptions = useMemo(
    () => [
      { value: "", label: "Select fill..." },
      ...fills.map((f) => ({
        value: f.id,
        label: `${formatText(f.sourceType || "SITE_STORAGE")} • ${formatLitres(f.quantityLitres)}${f.fullTankIndicator ? " • Full Tank" : ""} • ${f.dispensedAt ? formatDate(f.dispensedAt) : ""}`,
      })),
    ],
    [fills]
  );

  const staleJobs = (summary?.recompute?.pendingJobs || 0) + (summary?.recompute?.deadJobs || 0);

  return (
    <div className="space-y-5">
      <PageHeaderBanner
        title="Fuel Consumption & Analytics"
        description="Level observations, external vendor fills, consumption cycles, and method-isolated L/hr summaries."
      />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-72">
            <SelectField
              id="cons-machine"
              label="Machine (Diesel / Hybrid)"
              value={effectiveMachineId}
              onChange={(e) => setSelectedMachineId(e.target.value)}
              options={dieselMachines.map((m) => ({ value: m.id, label: `${m.name} (${m.code})` }))}
            />
          </div>
          <div className="w-40">
            <InputField
              id="cons-from"
              type="date"
              label="From"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </div>
          <div className="w-40">
            <InputField
              id="cons-to"
              type="date"
              label="To"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PermissionLock allowed={canManage && Boolean(effectiveMachineId)} permission={PERMISSIONS.MACHINERY.FUEL_MANAGE}>
            <button type="button" onClick={() => setObsOpen(true)} className="btn btn-outline btn-sm h-9 inline-flex items-center gap-1.5"><IconEye size={15} /><span>Record Observation</span></button>
          </PermissionLock>
          <PermissionLock allowed={canManage && Boolean(effectiveMachineId)} permission={PERMISSIONS.MACHINERY.FUEL_MANAGE}>
            <button type="button" onClick={() => setExtOpen(true)} className="btn btn-outline btn-sm h-9 inline-flex items-center gap-1.5"><IconGasStation size={15} /><span>External Fill</span></button>
          </PermissionLock>
          <PermissionLock allowed={canManage && Boolean(effectiveMachineId)} permission={PERMISSIONS.MACHINERY.FUEL_MANAGE}>
            <button type="button" onClick={() => setCycleOpen(true)} className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"><IconPlus size={15} /><span>Compute Cycle</span></button>
          </PermissionLock>
          <RefreshButton onClick={refresh} loading={loading} />
        </div>
      </div>

      {summary && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard color="sky" label="Cycles" value={summary.cycleCount ?? 0} icon={IconChartLine} />
          <StatCard color="teal" label="Total Consumed" value={formatLitres(summary.totalConsumptionLitres)} icon={IconGasStation} />
          <StatCard color="amber" label="Engine Hours" value={summary.totalEngineHours ?? "—"} icon={IconEye} />
          <StatCard color="blue" label="Aggregate L / hr" value={summary.aggregateLitresPerHour ?? "—"} icon={IconChartLine} />
        </div>
      )}

      {staleJobs > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          <IconAlertTriangle size={16} className="shrink-0 mt-0.5" />
          <span>
            Recompute status: {summary?.recompute?.pendingJobs || 0} pending, {summary?.recompute?.deadJobs || 0} failed.{" "}
            {summary?.recompute?.lastDeadError || summary?.recompute?.freshnessNote || ""}
          </span>
        </div>
      )}

      <SlidingTabs
        variant="underline"
        ariaLabel="Fuel consumption sections"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "cycles", label: "Consumption Cycles", icon: IconChartLine },
          { value: "observations", label: "Level Observations", icon: IconEye },
        ]}
      />

      {tab === "cycles" && (
        <DataTable columns={cycleCols} data={cycles} actions={cycleActions} loading={loading} empty={{ icon: IconChartLine, title: "No Consumption Cycles", description: "Compute a cycle from observations or full-tank fills." }} />
      )}
      {tab === "observations" && (
        <DataTable columns={obsCols} data={observations} loading={loading} empty={{ icon: IconEye, title: "No Level Observations", description: "Record morning/evening dip readings to compute consumption." }} />
      )}

      {/* Observation Modal */}
      <ModalBasic isOpen={obsOpen} onClose={() => setObsOpen(false)} title="Record Level Observation" size="md">
        <form onSubmit={handleRecordObs} className="space-y-4 p-5">
          <SelectField id="obs-method" label="Method" value={obsForm.method} onChange={(e) => setObsForm((f) => ({ ...f, method: e.target.value }))} options={LEVEL_METHODS} />
          {obsForm.method === "VISUAL_PERCENT" ? (
            <InputField id="obs-pct" label="Visual Percent (0-100)" type="number" min="0" max="100" required value={obsForm.percentVisual} onChange={(e) => setObsForm((f) => ({ ...f, percentVisual: e.target.value }))} />
          ) : obsForm.method !== "UNKNOWN" ? (
            <InputField id="obs-qty" label="Quantity (L)" type="number" min="0" step="0.001" required value={obsForm.quantityLitres} onChange={(e) => setObsForm((f) => ({ ...f, quantityLitres: e.target.value }))} />
          ) : null}
          <InputField id="obs-at" label="Observed At" type="datetime-local" required value={obsForm.observedAt} onChange={(e) => setObsForm((f) => ({ ...f, observedAt: e.target.value }))} />
          <InputField id="obs-hm" label="Hour Meter Reading" type="number" step="0.1" value={obsForm.hourMeterReading} onChange={(e) => setObsForm((f) => ({ ...f, hourMeterReading: e.target.value }))} />
          <TextareaField id="obs-notes" label="Notes" value={obsForm.notes} onChange={(e) => setObsForm((f) => ({ ...f, notes: e.target.value }))} />
          <FuelEvidenceUploader
            label="Gauge / Dipstick Photo (Optional)"
            value={obsForm.evidenceFiles || []}
            onChange={(files) => setObsForm((f) => ({ ...f, evidenceFiles: files }))}
          />
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setObsOpen(false)} className="btn btn-outline btn-sm">Cancel</button><button type="submit" disabled={submitting} className="btn btn-primary btn-sm">Save</button></div>
        </form>
      </ModalBasic>

      {/* External Fill Modal */}
      <ModalBasic isOpen={extOpen} onClose={() => setExtOpen(false)} title="Record External Vendor Fill" size="md">
        <form onSubmit={handleRecordExt} className="space-y-4 p-5">
          <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">External vendor refuelling never debits site storage stock.</p>
          <SelectField id="ext-src" label="Source Type" value={extForm.sourceType} onChange={(e) => setExtForm((f) => ({ ...f, sourceType: e.target.value }))} options={[{ value: "EXTERNAL_VENDOR", label: "External Vendor" }, { value: "SUPPLIER", label: "Supplier" }]} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField id="ext-qty" label="Quantity (L)" type="number" step="0.001" required value={extForm.quantityLitres} onChange={(e) => setExtForm((f) => ({ ...f, quantityLitres: e.target.value }))} />
            <InputField id="ext-at" label="Dispensed At" type="datetime-local" required value={extForm.dispensedAt} onChange={(e) => setExtForm((f) => ({ ...f, dispensedAt: e.target.value }))} />
          </div>
          <InputField id="ext-vendor" label="Vendor Name" value={extForm.externalVendorText} onChange={(e) => setExtForm((f) => ({ ...f, externalVendorText: e.target.value }))} />
          <InputField id="ext-ref" label="Invoice / Reference" value={extForm.externalReferenceText} onChange={(e) => setExtForm((f) => ({ ...f, externalReferenceText: e.target.value }))} />
          <InputField id="ext-hm" label="Hour Meter Reading" type="number" step="0.1" value={extForm.hourMeterReading} onChange={(e) => setExtForm((f) => ({ ...f, hourMeterReading: e.target.value }))} />
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={Boolean(extForm.fullTankIndicator)}
              onChange={(e) => setExtForm((f) => ({ ...f, fullTankIndicator: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            Full tank fill (used for Full-to-Full consumption cycles)
          </label>
          <FuelEvidenceUploader
            label="Fill Receipt / Meter Photo (Optional)"
            value={extForm.photoFiles || []}
            onChange={(files) => setExtForm((f) => ({ ...f, photoFiles: files }))}
          />
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setExtOpen(false)} className="btn btn-outline btn-sm">Cancel</button><button type="submit" disabled={submitting} className="btn btn-primary btn-sm">Record</button></div>
        </form>
      </ModalBasic>

      {/* Compute Cycle Modal */}
      <ModalBasic isOpen={cycleOpen} onClose={() => setCycleOpen(false)} title="Compute Consumption Cycle" size="md">
        <form onSubmit={handleComputeCycle} className="space-y-4 p-5">
          <SelectField id="cyc-method" label="Method" value={cycleForm.method} onChange={(e) => setCycleForm((f) => ({ ...f, method: e.target.value }))} options={CYCLE_METHODS} />
          {cycleForm.method === "FULL_TO_FULL" ? (
            <>
              <SelectField id="cyc-of" label="Opening Fill" required value={cycleForm.openingFillId} onChange={(e) => setCycleForm((f) => ({ ...f, openingFillId: e.target.value }))} options={fillOptions} />
              <SelectField id="cyc-cf" label="Closing Fill" required value={cycleForm.closingFillId} onChange={(e) => setCycleForm((f) => ({ ...f, closingFillId: e.target.value }))} options={fillOptions} />
            </>
          ) : (
            <>
              <SelectField id="cyc-oo" label="Opening Observation" required value={cycleForm.openingObservationId} onChange={(e) => setCycleForm((f) => ({ ...f, openingObservationId: e.target.value }))} options={observationOptions} />
              <SelectField id="cyc-co" label="Closing Observation" required value={cycleForm.closingObservationId} onChange={(e) => setCycleForm((f) => ({ ...f, closingObservationId: e.target.value }))} options={observationOptions} />
            </>
          )}
          {cycleForm.method === "ESTIMATED_OBSERVATION" && (
            <InputField id="cyc-unc" label="Uncertainty Label (min 3 chars)" required value={cycleForm.uncertaintyLabel} onChange={(e) => setCycleForm((f) => ({ ...f, uncertaintyLabel: e.target.value }))} />
          )}
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setCycleOpen(false)} className="btn btn-outline btn-sm">Cancel</button><button type="submit" disabled={submitting} className="btn btn-primary btn-sm">Compute</button></div>
        </form>
      </ModalBasic>

      {/* Review Cycle Modal */}
      <ModalBasic isOpen={Boolean(reviewTarget)} onClose={() => setReviewTarget(null)} title="Review Consumption Cycle" size="sm">
        <form onSubmit={handleReviewCycle} className="space-y-4 p-5">
          <SelectField id="rc-out" label="Outcome" value={reviewForm.outcome} onChange={(e) => setReviewForm((f) => ({ ...f, outcome: e.target.value }))} options={[{ value: "REVIEWED", label: "Reviewed" }, { value: "VARIANCE_FLAGGED", label: "Flag Variance" }]} />
          <TextareaField id="rc-note" label="Review Note (min 10 chars)" required value={reviewForm.reviewNote} onChange={(e) => setReviewForm((f) => ({ ...f, reviewNote: e.target.value }))} />
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setReviewTarget(null)} className="btn btn-outline btn-sm">Cancel</button><button type="submit" disabled={submitting} className="btn btn-primary btn-sm">Submit</button></div>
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
