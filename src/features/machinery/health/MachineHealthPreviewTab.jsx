import { useCallback, useEffect, useState } from "react";
import { IconAlertTriangle, IconCheck, IconLock, IconRefresh } from "@tabler/icons-react";
import { toast } from "sonner";
import StatusBadge from "@components/ui/StatusBadge";
import { SelectField } from "@components/fields/SelectField";
import machineryHealthApi from "@store/api/machineryHealth.api";
import { extractApiError } from "@utils/error.handlers";
import { formatText } from "@utils/text.utils";

const PURPOSE_OPTIONS = [
  { value: "PRE_USE", label: "Pre-Use" },
  { value: "INITIAL_RECEIPT", label: "Initial Receipt" },
  { value: "PERIODIC", label: "Periodic" },
  { value: "POST_REPAIR", label: "Post Repair" },
  { value: "RELOCATION_REASSEMBLY", label: "Relocation / Reassembly" },
];

const COMPLIANCE_TONES = {
  VALID: "emerald",
  MISSING: "rose",
  EXPIRED: "rose",
  REJECTED: "rose",
  AWAITING_VERIFICATION: "amber",
  APPLICABILITY_UNRESOLVED: "amber",
  NOT_APPLICABLE: "slate",
};

export default function MachineHealthPreviewTab({ machineId }) {
  const [purpose, setPurpose] = useState("PRE_USE");
  const [checklist, setChecklist] = useState(null);
  const [compliance, setCompliance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadPreviews = useCallback(async () => {
    if (!machineId) return;
    setLoading(true);
    setError(null);
    try {
      const [clRes, compRes] = await Promise.all([
        machineryHealthApi.getChecklistPreviewApi({ machineId, purpose }),
        machineryHealthApi.getDocCompliancePreviewApi(machineId),
      ]);
      setChecklist(clRes.data);
      setCompliance(compRes.data);
    } catch (err) {
      const msg = extractApiError(err, "Failed to load machine health previews");
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [machineId, purpose]);

  useEffect(() => {
    if (!machineId) return undefined;
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadPreviews();
    });
    return () => {
      active = false;
    };
  }, [machineId, loadPreviews]);

  return (
    <div className="space-y-6">
      {/* Checklist Resolution Preview */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
              Applicable Inspection Checklists
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Preview which checklist items apply to this machine (more specific rules override broader category and common templates).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-48">
              <SelectField
                id="previewPurpose"
                name="previewPurpose"
                options={PURPOSE_OPTIONS}
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
              />
            </div>
            <button
              type="button"
              onClick={loadPreviews}
              disabled={loading}
              className="btn btn-outline btn-sm h-9 inline-flex items-center gap-1"
            >
              <IconRefresh size={14} className={loading ? "animate-spin" : ""} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 flex items-center justify-between gap-2">
            <span>{error}</span>
            <button type="button" onClick={loadPreviews} className="underline font-medium">
              Retry
            </button>
          </div>
        )}

        {loading && !checklist && (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
            Loading checklist preview...
          </p>
        )}

        {checklist && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <StatusBadge
                label={
                  checklist.status === "AMBIGUOUS_CONFIGURATION"
                    ? "Conflicting Rules — Needs Setup"
                    : formatText(checklist.status || "RESOLVED")
                }
                tone={
                  checklist.status === "RESOLVED"
                    ? "emerald"
                    : checklist.status === "AMBIGUOUS_CONFIGURATION"
                    ? "rose"
                    : "amber"
                }
                size="sm"
              />
              <span className="text-xs text-slate-500">
                {checklist.items?.length || 0} resolved check(s)
              </span>
            </div>

            {checklist.compositionExplanation?.length > 0 && (
              <ul className="rounded-lg bg-slate-50 dark:bg-slate-800/50 p-3 text-xs space-y-1 text-slate-600 dark:text-slate-300">
                {checklist.compositionExplanation.map((line, i) => (
                  <li key={i}>• {line}</li>
                ))}
              </ul>
            )}

            {checklist.items?.length > 0 && (
              <div className="divide-y divide-slate-100 dark:divide-slate-700/60">
                {checklist.items.map((entry, idx) => (
                  <div key={entry.item?.key || idx} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {entry.item?.check || entry.item?.key}
                      </span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        From: {formatText(entry.originScopeLevel ?? entry.origin?.scopeLevel ?? "COMMON")} (Version{" "}
                        {entry.originRevision ?? entry.origin?.revision ?? 1}) • Priority:{" "}
                        {formatText(entry.item?.severity || "MAJOR")}
                      </span>
                    </div>
                    <StatusBadge
                      label={formatText(entry.applicabilityState || "APPLIES")}
                      tone={entry.applicabilityState === "APPLIES" ? "emerald" : "amber"}
                      size="xs"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Document Compliance Preview */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-4">
        <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
          Document Compliance Preview
        </h3>
        {loading && !compliance ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Loading document compliance preview...
          </p>
        ) : !compliance?.requirements?.length ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">No active document requirements match this machine.</p>
        ) : (
          <div className="space-y-2.5">
            {compliance.requirements.map((req, idx) => (
              <div
                key={req.documentTypeKey || idx}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-700/60 p-3 text-xs"
              >
                <div className="flex items-center gap-2">
                  {req.state === "VALID" ? (
                    <IconCheck size={16} className="text-emerald-500" />
                  ) : (
                    <IconAlertTriangle size={16} className="text-amber-500" />
                  )}
                  <div>
                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                      {req.documentTypeName || req.documentType?.name || formatText(req.documentTypeKey)}
                    </span>
                    {req.documentTypeKey && (
                      <span className="ml-2 text-[11px] font-mono text-slate-400">
                        ({req.documentTypeKey})
                      </span>
                    )}
                    {req.accessRestricted && (
                      <span className="ml-2 inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                        <IconLock size={12} /> Access restricted
                      </span>
                    )}
                  </div>
                </div>
                <StatusBadge
                  label={formatText(req.state)}
                  tone={COMPLIANCE_TONES[req.state] || "slate"}
                  size="xs"
                />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
