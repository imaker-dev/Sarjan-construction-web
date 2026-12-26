import { useMemo, useState } from "react";
import {
  IconAlertTriangle,
  IconCheck,
  IconChecklist,
  IconFileText,
  IconGasStation,
  IconGauge,
  IconHistory,
  IconPhoto,
} from "@tabler/icons-react";
import ModalBasic from "@components/ui/ModalBasic";
import StatusBadge from "@components/ui/StatusBadge";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";

const ANSWER_TONE = {
  PASS: "emerald",
  FAIL: "rose",
  ATTENTION: "amber",
  NOT_APPLICABLE: "slate",
  PENDING: "slate",
};

const RESULT_TONE = {
  PASS: "emerald",
  PASS_WITH_ATTENTION: "amber",
  FAIL: "rose",
};

const SEVERITY_TONE = {
  CRITICAL: "rose",
  HIGH: "rose",
  MEDIUM: "amber",
  LOW: "slate",
};

export default function ReportReviewModal({
  isOpen,
  onClose,
  loading,
  payload,
  canReview,
  onSubmitDecision,
}) {
  const report = payload?.report || (payload?.id ? payload : null);
  const revisions = useMemo(() => payload?.revisions || [], [payload]);
  const reviews = useMemo(() => payload?.reviews || [], [payload]);

  const [selectedRevisionNum, setSelectedRevisionNum] = useState(null);
  const [decision, setDecision] = useState("ACCEPTED");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const activeRevision = useMemo(() => {
    if (!revisions.length) return null;
    if (selectedRevisionNum != null) {
      return revisions.find((r) => r.revision === selectedRevisionNum) || revisions[revisions.length - 1];
    }
    return revisions[revisions.length - 1];
  }, [revisions, selectedRevisionNum]);

  const itemMetaMap = useMemo(() => {
    const map = new Map();
    const resolved = report?.resolutionJson?.items || [];
    for (const entry of resolved) {
      const it = entry?.item || entry;
      if (it?.key) {
        map.set(it.key, it);
      }
    }
    return map;
  }, [report]);

  const answers = useMemo(() => {
    const raw = activeRevision?.answersJson;
    return Array.isArray(raw) ? raw : [];
  }, [activeRevision]);

  const damages = useMemo(() => {
    const raw = activeRevision?.damageObservationsJson;
    return Array.isArray(raw) ? raw : [];
  }, [activeRevision]);

  const docFindings = useMemo(() => {
    const raw = activeRevision?.documentFindingsJson;
    return Array.isArray(raw) ? raw : [];
  }, [activeRevision]);

  const fuel = activeRevision?.fuelObservationJson || null;
  const general = activeRevision?.generalConditionJson || null;

  const showDecisionForm =
    canReview &&
    report &&
    report.status !== "ACCEPTED" &&
    report.status !== "IN_PROGRESS" &&
    revisions.length > 0;

  const handleClose = () => {
    setSelectedRevisionNum(null);
    setDecision("ACCEPTED");
    setNotes("");
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!report || !activeRevision || notes.trim().length < 10) return;
    setSubmitting(true);
    try {
      await onSubmitDecision({
        reportId: report.id,
        revision: activeRevision.revision,
        decision,
        notes: notes.trim(),
      });
      handleClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalBasic
      isOpen={isOpen}
      onClose={handleClose}
      title={report ? `Inspection Report — ${report.code || "Review"}` : "Inspection Report"}
      size="xl"
    >
      {loading ? (
        <div className="p-8 text-center text-xs text-slate-400">Loading full inspection report...</div>
      ) : !report ? (
        <div className="p-8 text-center text-xs text-slate-400">Report not available.</div>
      ) : (
        <div className="max-h-[80vh] overflow-y-auto p-6 space-y-5 text-xs">
          {/* Header summary */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700/60 bg-slate-50/70 dark:bg-slate-800/40 p-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-semibold text-slate-800 dark:text-white">
                  {report.code}
                </span>
                <StatusBadge
                  label={formatText(report.status || "IN_PROGRESS")}
                  tone={
                    report.status === "ACCEPTED"
                      ? "emerald"
                      : report.status === "AWAITING_REVIEW"
                      ? "indigo"
                      : report.status === "RETURNED" || report.status === "REINSPECTION_REQUIRED"
                      ? "rose"
                      : "amber"
                  }
                  size="xs"
                />
                {activeRevision?.overallResult && (
                  <StatusBadge
                    label={`Result: ${formatText(activeRevision.overallResult)}`}
                    tone={RESULT_TONE[activeRevision.overallResult] || "slate"}
                    size="xs"
                  />
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Purpose: <strong>{formatText(report.purpose)}</strong> • Current Revision:{" "}
                <strong>r{report.currentRevision ?? 0}</strong>
                {activeRevision?.serverRecordedAt
                  ? ` • Submitted ${formatDate(activeRevision.serverRecordedAt)}`
                  : ""}
              </p>
            </div>

            {revisions.length > 1 && (
              <div className="w-44">
                <SelectField
                  label="Viewing Revision"
                  options={revisions.map((r) => ({
                    value: String(r.revision),
                    label: `Revision ${r.revision} (${formatText(r.overallResult || "OK")})`,
                  }))}
                  value={String(activeRevision?.revision ?? "")}
                  onChange={(e) => setSelectedRevisionNum(Number(e.target.value))}
                />
              </div>
            )}
          </div>

          {!activeRevision ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-4 text-amber-800 dark:border-amber-800/40 dark:bg-amber-900/20 dark:text-amber-200">
              This report has not been submitted yet (currently <strong>{formatText(report.status)}</strong>).
            </div>
          ) : (
            <>
              {/* Readings & General Condition */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200 dark:border-slate-700/60 p-3 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                    <IconGauge size={14} className="text-indigo-500" />
                    <span>Meter Readings</span>
                  </div>
                  <p className="text-slate-500 dark:text-slate-400">
                    Hours: <strong className="tabular-nums">{activeRevision.meterReadingHours ?? "—"}</strong>
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    Odometer (km): <strong className="tabular-nums">{activeRevision.meterReadingKm ?? "—"}</strong>
                  </p>
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-700/60 p-3 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                    <IconGasStation size={14} className="text-amber-500" />
                    <span>Fuel Observation</span>
                  </div>
                  <p className="text-slate-500 dark:text-slate-400">
                    Method: <strong>{fuel?.method ? formatText(fuel.method) : "—"}</strong>
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    Value:{" "}
                    <strong>
                      {fuel?.litres != null
                        ? `${fuel.litres} L`
                        : fuel?.percentage != null
                        ? `${fuel.percentage}%`
                        : fuel?.gaugeText || "—"}
                    </strong>
                  </p>
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-700/60 p-3 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                    <IconFileText size={14} className="text-emerald-500" />
                    <span>General Condition</span>
                  </div>
                  <p className="text-slate-500 dark:text-slate-400">
                    Rating: <strong>{general?.conditionRating ? formatText(general.conditionRating) : "—"}</strong>
                  </p>
                  <p className="text-slate-500 dark:text-slate-400 line-clamp-2">
                    {general?.summary || general?.notes || "—"}
                  </p>
                </div>
              </div>

              {/* Checklist Answers */}
              <div className="space-y-2">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                  <IconChecklist size={15} className="text-indigo-500" />
                  <span>Checklist Answers ({answers.length})</span>
                </h4>
                {!answers.length ? (
                  <p className="text-slate-400">No answers recorded in this revision.</p>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700/60">
                    <table className="w-full min-w-[560px] text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500">
                        <tr>
                          <th className="px-3 py-2">Check Item</th>
                          <th className="px-3 py-2">Answer</th>
                          <th className="px-3 py-2">Value / Remarks</th>
                          <th className="px-3 py-2">Evidence</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                        {answers.map((a, idx) => {
                          const meta = itemMetaMap.get(a.itemKey);
                          const photoCount = Array.isArray(a.photoDocumentIds)
                            ? a.photoDocumentIds.length
                            : 0;
                          return (
                            <tr key={a.itemKey || idx}>
                              <td className="px-3 py-2">
                                <span className="font-medium text-slate-800 dark:text-slate-100 block">
                                  {meta?.check || meta?.description || a.itemKey}
                                </span>
                                <span className="font-mono text-[10px] text-slate-400">
                                  {a.itemKey}
                                  {meta?.severity ? ` • ${meta.severity}` : ""}
                                </span>
                              </td>
                              <td className="px-3 py-2 whitespace-nowrap">
                                <StatusBadge
                                  label={formatText(a.answer || "PENDING")}
                                  tone={ANSWER_TONE[a.answer] || "slate"}
                                  size="xs"
                                />
                              </td>
                              <td className="px-3 py-2 text-slate-600 dark:text-slate-300">
                                {a.measurementValue != null
                                  ? `${a.measurementValue}${a.measurementUnit ? ` ${a.measurementUnit}` : ""}`
                                  : a.choice || a.text || a.remarks || a.naExplanation || "—"}
                                {a.remarks && (a.measurementValue != null || a.choice || a.text) ? (
                                  <span className="block text-[11px] text-slate-400">{a.remarks}</span>
                                ) : null}
                              </td>
                              <td className="px-3 py-2 whitespace-nowrap">
                                {photoCount > 0 ? (
                                  <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400">
                                    <IconPhoto size={13} />
                                    {photoCount}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Damage Observations */}
              {damages.length > 0 && (
                <div className="space-y-2">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                    <IconAlertTriangle size={15} className="text-rose-500" />
                    <span>Damage Observations ({damages.length})</span>
                  </h4>
                  <div className="space-y-2">
                    {damages.map((d, i) => (
                      <div
                        key={d.observationKey || i}
                        className="rounded-lg border border-rose-200/80 dark:border-rose-800/40 bg-rose-50/40 dark:bg-rose-900/10 p-3 flex items-start justify-between gap-3"
                      >
                        <div>
                          <p className="font-medium text-slate-800 dark:text-slate-100">
                            {d.description}
                          </p>
                          {d.immediateAction && (
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              Immediate action: {d.immediateAction}
                            </p>
                          )}
                        </div>
                        <StatusBadge
                          label={formatText(d.severity || "MEDIUM")}
                          tone={SEVERITY_TONE[d.severity] || "amber"}
                          size="xs"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Document Findings */}
              {docFindings.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    Document Findings ({docFindings.length})
                  </h4>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {docFindings.map((df, i) => (
                      <div
                        key={`${df.documentTypeKey}-${i}`}
                        className="rounded-lg border border-slate-200 dark:border-slate-700/60 p-2.5 flex items-center justify-between gap-2"
                      >
                        <div>
                          <span className="font-medium block">{formatText(df.documentTypeKey)}</span>
                          {df.remarks && <span className="text-[11px] text-slate-400">{df.remarks}</span>}
                        </div>
                        <StatusBadge
                          label={formatText(df.finding)}
                          tone={df.finding === "PRESENT_VALID" ? "emerald" : "amber"}
                          size="xs"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Declaration */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-700/60 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Inspector Declaration
                </span>
                <p className="mt-1 italic text-slate-600 dark:text-slate-300">
                  &ldquo;{activeRevision.declarationText}&rdquo;
                </p>
              </div>
            </>
          )}

          {/* Review History */}
          {reviews.length > 0 && (
            <div className="space-y-2">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                <IconHistory size={15} className="text-slate-500" />
                <span>Prior Review History ({reviews.length})</span>
              </h4>
              <div className="space-y-2">
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-700/60 p-3 flex items-start justify-between gap-3"
                  >
                    <div>
                      <span className="font-semibold">Revision r{rev.revision}</span>
                      <p className="text-slate-500 dark:text-slate-400 mt-0.5">{rev.notes}</p>
                      <span className="text-[10px] text-slate-400">{formatDate(rev.createdAt)}</span>
                    </div>
                    <StatusBadge
                      label={formatText(rev.decision)}
                      tone={rev.decision === "ACCEPTED" ? "emerald" : "rose"}
                      size="xs"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Decision Form */}
          {showDecisionForm ? (
            <form
              onSubmit={handleSubmit}
              className="rounded-xl border border-indigo-200 dark:border-indigo-800/50 bg-indigo-50/30 dark:bg-indigo-900/10 p-4 space-y-3"
            >
              <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-white">
                <IconCheck size={15} className="text-indigo-500" />
                <span>Submit Review Decision (Revision r{activeRevision.revision})</span>
              </h4>
              <SelectField
                label="Decision"
                options={[
                  { value: "ACCEPTED", label: "Accept Report" },
                  { value: "RETURNED", label: "Return for Correction" },
                  { value: "REINSPECTION_REQUIRED", label: "Reinspection Required" },
                ]}
                value={decision}
                onChange={(e) => setDecision(e.target.value)}
              />
              <TextareaField
                label="Review Notes (min 10 characters)"
                helperText={`${notes.trim().length}/10 characters minimum`}
                rows={3}
                required
                placeholder="Explain your verification findings or required corrections..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={handleClose} className="btn btn-outline btn-sm">
                  Close
                </button>
                <button
                  type="submit"
                  disabled={submitting || notes.trim().length < 10}
                  className="btn btn-primary btn-sm"
                >
                  {submitting ? "Submitting..." : "Submit Decision"}
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-700/60 pt-3">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {!canReview
                  ? "Review decisions are available to authorized reviewers only."
                  : report.status === "ACCEPTED"
                  ? "This report has already been accepted."
                  : report.status === "IN_PROGRESS" || !revisions.length
                  ? "Decision actions will appear once the inspector submits this report."
                  : "No review decision is currently available."}
              </p>
              <button type="button" onClick={handleClose} className="btn btn-outline btn-sm">
                Close
              </button>
            </div>
          )}
        </div>
      )}
    </ModalBasic>
  );
}
