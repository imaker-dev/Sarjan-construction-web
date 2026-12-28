import { useMemo, useState } from "react";
import {
  IconAlertTriangle,
  IconDeviceFloppy,
  IconPhoto,
  IconPlus,
  IconSend,
  IconTrash,
} from "@tabler/icons-react";
import { toast } from "sonner";
import ModalBasic from "@components/ui/ModalBasic";
import StatusBadge from "@components/ui/StatusBadge";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import machineryInspectionApi from "@store/api/machineryInspection.api";
import siteApi from "@store/api/site.api";
import { extractApiError } from "@utils/error.handlers";
import { formatText } from "@utils/text.utils";

const ANSWER_OPTIONS = ["PASS", "FAIL", "ATTENTION", "NOT_APPLICABLE"];

function buildInitialAnswersMap(draft) {
  const map = {};
  const draftAnswers = Array.isArray(draft?.answers) ? draft.answers : [];
  for (const a of draftAnswers) {
    map[a.itemKey] = {
      answer: a.answer || "PENDING",
      remarks: a.remarks || "",
      naExplanation: a.naExplanation || "",
      measurementValue: a.measurementValue != null ? String(a.measurementValue) : "",
      photoDocumentIds: Array.isArray(a.photoDocumentIds) ? a.photoDocumentIds : [],
    };
  }
  return map;
}

function TaskExecutionForm({ report, resolvedItems, onClose, onCompleted }) {
  const draft = report.draftJson || {};

  const [answersMap, setAnswersMap] = useState(() => buildInitialAnswersMap(draft));
  const [meterHours, setMeterHours] = useState(draft.meterReadingHours ?? "");
  const [meterKm, setMeterKm] = useState(draft.meterReadingKm ?? "");
  const [fuelMethod, setFuelMethod] = useState(draft.fuelObservation?.method || "UNKNOWN");
  const [fuelValue, setFuelValue] = useState(
    draft.fuelObservation?.litres ??
      draft.fuelObservation?.percentage ??
      draft.fuelObservation?.gaugeText ??
      ""
  );
  const [conditionRating, setConditionRating] = useState(
    draft.generalCondition?.conditionRating || "GOOD"
  );
  const [conditionSummary, setConditionSummary] = useState(
    draft.generalCondition?.summary || ""
  );
  const [damages, setDamages] = useState(
    Array.isArray(draft.damageObservations) ? draft.damageObservations : []
  );
  const [declaration, setDeclaration] = useState(
    "I confirm this inspection was conducted accurately on site to the best of my knowledge."
  );
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingKey, setUploadingKey] = useState(null);
  const [reportVersion, setReportVersion] = useState(report.version ?? 0);

  const pendingCount = useMemo(
    () =>
      resolvedItems.filter((it) => {
        const ans = answersMap[it.key]?.answer;
        return !ans || ans === "PENDING";
      }).length,
    [answersMap, resolvedItems]
  );

  const updateAnswer = (key, patch) => {
    setAnswersMap((prev) => ({
      ...prev,
      [key]: {
        answer: "PENDING",
        remarks: "",
        naExplanation: "",
        measurementValue: "",
        photoDocumentIds: [],
        ...(prev[key] || {}),
        ...patch,
      },
    }));
  };

  const handlePhotoUpload = async (itemKey, file) => {
    if (!file) return;
    if (!report?.siteId) {
      toast.error("Cannot upload photo: this report is missing a linked site.");
      return;
    }
    setUploadingKey(itemKey);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("documentType", "OTHER");
      formData.append("title", `Inspection ${report.code} - ${itemKey}`);
      const upRes = await siteApi.uploadSiteDocumentApi({ id: report.siteId, formData });
      const docId = upRes.data?.documentId || upRes.data?.id;
      if (docId) {
        const existing = answersMap[itemKey]?.photoDocumentIds || [];
        updateAnswer(itemKey, { photoDocumentIds: [...existing, docId] });
        toast.success("Photo attached to item");
      }
    } catch (err) {
      toast.error(extractApiError(err, "Failed to upload photo"));
    } finally {
      setUploadingKey(null);
    }
  };

  const buildDraftPayload = (expectedVersion) => {
    const answers = resolvedItems
      .map((it) => {
        const cur = answersMap[it.key];
        if (!cur) return null;
        return {
          itemKey: it.key,
          answer: cur.answer || "PENDING",
          ...(cur.measurementValue ? { measurementValue: String(cur.measurementValue).trim() } : {}),
          ...(cur.remarks?.trim() ? { remarks: cur.remarks.trim() } : {}),
          ...(cur.answer === "NOT_APPLICABLE" && cur.naExplanation?.trim()
            ? { naExplanation: cur.naExplanation.trim() }
            : {}),
          ...(cur.photoDocumentIds?.length ? { photoDocumentIds: cur.photoDocumentIds } : {}),
        };
      })
      .filter(Boolean);

    const fuelObservation =
      fuelMethod === "LITRES"
        ? { method: "LITRES", ...(fuelValue ? { litres: String(fuelValue).trim() } : {}) }
        : fuelMethod === "PERCENTAGE"
        ? { method: "PERCENTAGE", ...(fuelValue ? { percentage: String(fuelValue).trim() } : {}) }
        : fuelMethod === "GAUGE_OBSERVATION"
        ? { method: "GAUGE_OBSERVATION", ...(fuelValue ? { gaugeText: fuelValue } : {}) }
        : { method: fuelMethod };

    return {
      expectedVersion,
      answers,
      ...(meterHours ? { meterReadingHours: String(meterHours).trim() } : {}),
      ...(meterKm ? { meterReadingKm: String(meterKm).trim() } : {}),
      fuelObservation,
      generalCondition: {
        conditionRating,
        ...(conditionSummary.trim() ? { summary: conditionSummary.trim() } : {}),
      },
      damageObservations: damages
        .filter((d) => d.description && d.description.trim().length >= 5)
        .map((d) => ({
          severity: d.severity || "MEDIUM",
          description: d.description.trim(),
          ...(d.immediateAction?.trim() ? { immediateAction: d.immediateAction.trim() } : {}),
        })),
    };
  };

  const handleSaveDraft = async ({ silent = false } = {}) => {
    if (!report) return null;
    setSaving(true);
    try {
      const res = await machineryInspectionApi.saveReportDraftApi({
        id: report.id,
        values: buildDraftPayload(reportVersion),
      });
      const nextVersion = res.data?.report?.version ?? res.data?.version ?? reportVersion + 1;
      setReportVersion(nextVersion);
      if (!silent) toast.success("Inspection draft saved");
      return nextVersion;
    } catch (err) {
      toast.error(extractApiError(err, "Failed to save inspection draft"));
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!report || declaration.trim().length < 10) return;
    setSubmitting(true);
    try {
      const savedVersion = await handleSaveDraft({ silent: true });
      if (savedVersion === null) return;
      await machineryInspectionApi.submitReportApi({
        id: report.id,
        values: {
          expectedVersion: savedVersion,
          declarationText: declaration.trim(),
          observedAt: new Date().toISOString(),
        },
      });
      toast.success("Inspection report submitted for review");
      onCompleted?.();
      onClose();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to submit inspection report"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkAllPass = () => {
    const next = { ...answersMap };
    for (const it of resolvedItems) {
      if (!next[it.key] || next[it.key].answer === "PENDING") {
        next[it.key] = {
          answer: "PASS",
          remarks: "",
          naExplanation: "",
          measurementValue: "",
          photoDocumentIds: [],
          ...(next[it.key] || {}),
        };
      }
    }
    setAnswersMap(next);
  };

  return (
        <form onSubmit={handleSubmit} className="max-h-[82vh] overflow-y-auto p-6 space-y-5 text-xs">
          {/* Readings & Condition */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <InputField
              label="Hour Meter Reading"
              placeholder="e.g. 1250.5"
              value={meterHours}
              onChange={(e) => setMeterHours(e.target.value)}
            />
            <InputField
              label="Odometer (km)"
              placeholder="e.g. 15200"
              value={meterKm}
              onChange={(e) => setMeterKm(e.target.value)}
            />
            <SelectField
              label="General Condition"
              options={[
                { value: "GOOD", label: "Good" },
                { value: "FAIR", label: "Fair" },
                { value: "POOR", label: "Poor" },
              ]}
              value={conditionRating}
              onChange={(e) => setConditionRating(e.target.value)}
            />
            <SelectField
              label="Fuel Method"
              options={[
                { value: "UNKNOWN", label: "Unknown / Skip" },
                { value: "LITRES", label: "Litres" },
                { value: "PERCENTAGE", label: "Percentage" },
                { value: "GAUGE_OBSERVATION", label: "Gauge Observation" },
                { value: "NOT_APPLICABLE", label: "N/A" },
              ]}
              value={fuelMethod}
              onChange={(e) => setFuelMethod(e.target.value)}
            />
            <InputField
              label="Fuel Reading"
              disabled={fuelMethod === "UNKNOWN" || fuelMethod === "NOT_APPLICABLE"}
              value={fuelValue}
              onChange={(e) => setFuelValue(e.target.value)}
            />
            <InputField
              label="Condition Summary"
              placeholder="Optional summary"
              value={conditionSummary}
              onChange={(e) => setConditionSummary(e.target.value)}
            />
          </div>

          {/* Checklist Items */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h4 className="font-semibold text-slate-800 dark:text-white">
                  Checklist Items ({resolvedItems.length})
                </h4>
                <StatusBadge
                  label={
                    pendingCount === 0
                      ? "All answered"
                      : `${pendingCount} unanswered`
                  }
                  tone={pendingCount === 0 ? "emerald" : "amber"}
                  size="xs"
                />
              </div>
              <button
                type="button"
                onClick={handleMarkAllPass}
                className="btn btn-outline btn-xs"
              >
                Mark Unanswered as Pass
              </button>
            </div>

            <div className="space-y-2">
              {resolvedItems.map((it) => {
                const cur = answersMap[it.key] || {
                  answer: "PENDING",
                  remarks: "",
                  naExplanation: "",
                  measurementValue: "",
                  photoDocumentIds: [],
                };
                return (
                  <div
                    key={it.key}
                    className="rounded-lg border border-slate-200 dark:border-slate-700/60 p-3 space-y-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex-1 min-w-[200px]">
                        <span className="font-medium text-slate-800 dark:text-slate-100 block">
                          {it.check || it.description || it.key}
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400">
                          {[it.section, it.severity, it.competency]
                            .filter(Boolean)
                            .map((part) => formatText(part))
                            .join(" • ")}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {ANSWER_OPTIONS.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => updateAnswer(it.key, { answer: opt })}
                            className={`min-h-[38px] sm:min-h-[30px] rounded-md px-3 py-2 sm:px-2.5 sm:py-1 text-[11px] font-semibold border transition ${
                              cur.answer === opt
                                ? opt === "PASS"
                                  ? "bg-emerald-600 text-white border-emerald-600"
                                  : opt === "FAIL"
                                  ? "bg-rose-600 text-white border-rose-600"
                                  : opt === "ATTENTION"
                                  ? "bg-amber-500 text-white border-amber-500"
                                  : "bg-slate-600 text-white border-slate-600"
                                : "border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                            }`}
                          >
                            {formatText(opt)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {it.responseType === "MEASUREMENT" && (
                        <InputField
                          placeholder="Measured value"
                          value={cur.measurementValue}
                          onChange={(e) =>
                            updateAnswer(it.key, { measurementValue: e.target.value })
                          }
                        />
                      )}
                      <InputField
                        placeholder={
                          cur.answer === "NOT_APPLICABLE"
                            ? "N/A explanation (required)"
                            : "Remarks (optional)"
                        }
                        value={cur.answer === "NOT_APPLICABLE" ? cur.naExplanation : cur.remarks}
                        onChange={(e) =>
                          updateAnswer(
                            it.key,
                            cur.answer === "NOT_APPLICABLE"
                              ? { naExplanation: e.target.value }
                              : { remarks: e.target.value }
                          )
                        }
                      />
                      <div className="flex items-center gap-2">
                        <label className="btn btn-outline btn-xs cursor-pointer inline-flex items-center gap-1 focus-within:ring-2 focus-within:ring-indigo-500 focus-within:ring-offset-1">
                          <IconPhoto size={13} />
                          <span>{uploadingKey === it.key ? "Uploading..." : "Add Photo"}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/avif"
                            className="sr-only"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handlePhotoUpload(it.key, file);
                              e.target.value = "";
                            }}
                          />
                        </label>
                        {cur.photoDocumentIds?.length > 0 && (
                          <StatusBadge
                            label={`${cur.photoDocumentIds.length} photo(s)`}
                            tone="indigo"
                            size="xs"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Damage Observations */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-white">
                <IconAlertTriangle size={15} className="text-rose-500" />
                <span>Damage Observations ({damages.length})</span>
              </h4>
              <button
                type="button"
                onClick={() =>
                  setDamages((prev) => [
                    ...prev,
                    { severity: "MEDIUM", description: "", immediateAction: "" },
                  ])
                }
                className="btn btn-outline btn-xs inline-flex items-center gap-1"
              >
                <IconPlus size={13} />
                <span>Add Damage</span>
              </button>
            </div>
            {damages.map((d, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 dark:border-slate-700/60 p-3 sm:grid-cols-2 lg:grid-cols-4 items-end"
              >
                <SelectField
                  label="Severity"
                  options={[
                    { value: "LOW", label: "Low" },
                    { value: "MEDIUM", label: "Medium" },
                    { value: "HIGH", label: "High" },
                    { value: "CRITICAL", label: "Critical" },
                  ]}
                  value={d.severity}
                  onChange={(e) =>
                    setDamages((p) =>
                      p.map((row, i) => (i === idx ? { ...row, severity: e.target.value } : row))
                    )
                  }
                />
                <InputField
                  label="Description (min 5 chars)"
                  value={d.description}
                  onChange={(e) =>
                    setDamages((p) =>
                      p.map((row, i) => (i === idx ? { ...row, description: e.target.value } : row))
                    )
                  }
                />
                <InputField
                  label="Immediate Action"
                  value={d.immediateAction || ""}
                  onChange={(e) =>
                    setDamages((p) =>
                      p.map((row, i) =>
                        i === idx ? { ...row, immediateAction: e.target.value } : row
                      )
                    )
                  }
                />
                <button
                  type="button"
                  onClick={() => setDamages((p) => p.filter((_, i) => i !== idx))}
                  className="btn btn-outline btn-sm text-rose-500 inline-flex items-center gap-1 justify-center"
                >
                  <IconTrash size={14} />
                  <span>Remove</span>
                </button>
              </div>
            ))}
          </div>

          {/* Declaration */}
          <TextareaField
            label="Signed Declaration (min 10 characters)"
            helperText={`${declaration.trim().length}/10 characters minimum${
              pendingCount > 0 ? ` • ${pendingCount} checklist item(s) still unanswered` : ""
            }`}
            required
            rows={2}
            value={declaration}
            onChange={(e) => setDeclaration(e.target.value)}
          />

          <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-700/60">
            <button
              type="button"
              onClick={() => handleSaveDraft()}
              disabled={saving || submitting}
              className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
            >
              <IconDeviceFloppy size={15} />
              <span>{saving ? "Saving..." : "Save Draft"}</span>
            </button>
            <button
              type="submit"
              disabled={saving || submitting || declaration.trim().length < 10}
              className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
            >
              <IconSend size={15} />
              <span>{submitting ? "Submitting..." : "Submit Report"}</span>
            </button>
          </div>
        </form>
  );
}

export default function TaskExecutionModal({
  isOpen,
  onClose,
  loading,
  reportPayload,
  machine,
  onCompleted,
}) {
  const report = reportPayload?.report || (reportPayload?.id ? reportPayload : null);
  const resolvedMachine =
    machine || reportPayload?.machine || report?.machine || null;
  const resolvedItems = useMemo(() => {
    const raw = report?.resolutionJson?.items || [];
    return raw.map((entry) => entry?.item || entry).filter((it) => it?.key);
  }, [report]);

  return (
    <ModalBasic
      isOpen={isOpen}
      onClose={onClose}
      title={report ? `Execute Inspection — ${report.code}` : "Execute Inspection"}
      size="xl"
    >
      {loading ? (
        <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          Loading checklist snapshot...
        </div>
      ) : !report ? (
        <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          Report not available.
        </div>
      ) : (
        <>
          {resolvedMachine && (
            <div className="mx-6 mt-5 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700/60 dark:bg-slate-800/40">
              {resolvedMachine.primaryPhotoUrl ? (
                <img
                  src={resolvedMachine.primaryPhotoUrl}
                  alt={resolvedMachine.name || "Machine"}
                  className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-200/70 text-[10px] font-mono text-slate-500 dark:bg-slate-700 dark:text-slate-300">
                  {resolvedMachine.code?.slice(-3) || "—"}
                </div>
              )}
              <div className="min-w-0 flex-1 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-slate-800 dark:text-slate-100">
                    {resolvedMachine.name || resolvedMachine.code}
                  </span>
                  {resolvedMachine.code && (
                    <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                      {resolvedMachine.code}
                    </span>
                  )}
                  {resolvedMachine.categoryName && (
                    <StatusBadge
                      label={resolvedMachine.categoryName}
                      tone="indigo"
                      size="xs"
                    />
                  )}
                  {resolvedMachine.energyType && (
                    <StatusBadge
                      label={formatText(resolvedMachine.energyType)}
                      tone="slate"
                      size="xs"
                    />
                  )}
                  {resolvedMachine.initialCondition && (
                    <StatusBadge
                      label={formatText(resolvedMachine.initialCondition)}
                      tone={
                        resolvedMachine.initialCondition === "GOOD" ||
                        resolvedMachine.initialCondition === "NEW"
                          ? "emerald"
                          : resolvedMachine.initialCondition === "FAIR"
                          ? "amber"
                          : "rose"
                      }
                      size="xs"
                    />
                  )}
                </div>
                <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {[
                    [resolvedMachine.manufacturer, resolvedMachine.model]
                      .filter(Boolean)
                      .join(" "),
                    resolvedMachine.serialNumber
                      ? `S/N: ${resolvedMachine.serialNumber}`
                      : null,
                    resolvedMachine.registrationNumber
                      ? `Reg: ${resolvedMachine.registrationNumber}`
                      : null,
                    [
                      resolvedMachine.workArea,
                      resolvedMachine.zone,
                      resolvedMachine.storageLocation,
                    ]
                      .filter(Boolean)
                      .join(" / "),
                  ]
                    .filter(Boolean)
                    .join(" • ") || "—"}
                </p>
              </div>
            </div>
          )}
          <TaskExecutionForm
            key={`${report.id}-${report.version ?? 0}`}
            report={report}
            resolvedItems={resolvedItems}
            onClose={onClose}
            onCompleted={onCompleted}
          />
        </>
      )}
    </ModalBasic>
  );
}
