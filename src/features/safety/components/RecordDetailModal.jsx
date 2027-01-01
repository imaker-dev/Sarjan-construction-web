import { useEffect, useState } from "react";
import {
  Check,
  CornerUpLeft,
  Download,
  Eye,
  FileText,
  History,
  Loader2,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import ModalBasic from "@components/ui/ModalBasic";
import StatusBadge from "@components/ui/StatusBadge";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import safetyRecordsApi from "@store/api/safetyRecords.api";
import { extractApiError } from "@utils/error.handlers";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";

const STATUS_TONE = {
  DRAFT: "slate",
  SUBMITTED: "amber",
  UNDER_REVIEW: "indigo",
  RETURNED: "rose",
  ACCEPTED: "emerald",
};

export default function RecordDetailModal({
  isOpen,
  onClose,
  record,
  employees = [],
  canReview = false,
  onUpdated,
}) {
  const [detail, setDetail] = useState(null);
  const [events, setEvents] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [downloadingDocId, setDownloadingDocId] = useState(null);
  const [mode, setMode] = useState("view"); // view | return | assign | accept
  const [returnReason, setReturnReason] = useState("");
  const [reviewNotes, setReviewNotes] = useState("");
  const [assigneeEmployeeId, setAssigneeEmployeeId] = useState("");
  const [assignNote, setAssignNote] = useState("");

  const recordId = record?.id;

  useEffect(() => {
    if (!isOpen || !recordId) return;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setLoading(true);
      setMode("view");
      setReturnReason("");
      setReviewNotes("");
      setAssigneeEmployeeId("");
      setAssignNote("");
      Promise.allSettled([
        safetyRecordsApi.getRecordApi(recordId),
        safetyRecordsApi.getRecordEventsApi(recordId),
        safetyRecordsApi.getRecordSubmissionsApi(recordId),
      ])
        .then(([recRes, evRes, subRes]) => {
          if (!active) return;
          if (recRes.status === "fulfilled") {
            setDetail(recRes.value?.data?.data ?? recRes.value?.data ?? record);
          } else {
            setDetail(record);
          }
          if (evRes.status === "fulfilled") {
            const payload = evRes.value?.data?.data ?? evRes.value?.data;
            setEvents(
              Array.isArray(payload)
                ? payload
                : Array.isArray(payload?.items)
                  ? payload.items
                  : [],
            );
          } else {
            setEvents([]);
          }
          if (subRes.status === "fulfilled") {
            const payload = subRes.value?.data?.data ?? subRes.value?.data;
            setSubmissions(
              Array.isArray(payload)
                ? payload
                : Array.isArray(payload?.items)
                  ? payload.items
                  : [],
            );
          } else {
            setSubmissions([]);
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    });
    return () => {
      active = false;
    };
  }, [isOpen, recordId, record]);

  const current = detail || record;
  const status = current?.status || "DRAFT";
  const version = current?.version ?? 0;
  const documentIds = Array.isArray(current?.documentIds)
    ? current.documentIds
    : [];
  const canAct =
    canReview && (status === "SUBMITTED" || status === "UNDER_REVIEW");

  const handleDownloadDoc = async (docId) => {
    if (!current?.id) return;
    setDownloadingDocId(docId);
    try {
      const res = await safetyRecordsApi.downloadRecordDocumentApi(
        current.id,
        docId,
      );
      const blob = res.data;
      const disposition = res.headers?.["content-disposition"] || "";
      const match = /filename="?([^";]+)"?/i.exec(disposition);
      const fileName = match?.[1] || `evidence-${docId.slice(0, 8)}`;
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to download evidence file"));
    } finally {
      setDownloadingDocId(null);
    }
  };

  const handleAcknowledge = async () => {
    if (!current?.id) return;
    setBusy(true);
    try {
      await safetyRecordsApi.acknowledgeRecordApi(current.id, {
        expectedVersion: version,
        ...(reviewNotes.trim() ? { notes: reviewNotes.trim() } : {}),
      });
      toast.success("Safety record acknowledged");
      onUpdated?.();
      onClose();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to acknowledge record"));
    } finally {
      setBusy(false);
    }
  };

  const handleAccept = async () => {
    if (!current?.id) return;
    setBusy(true);
    try {
      await safetyRecordsApi.acceptRecordApi(
        current.id,
        version,
        reviewNotes.trim() || undefined,
      );
      toast.success("Safety record accepted");
      onUpdated?.();
      onClose();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to accept record"));
    } finally {
      setBusy(false);
    }
  };

  const handleReturn = async () => {
    if (!current?.id || !returnReason.trim()) {
      toast.error("Please enter a reason to return this record");
      return;
    }
    setBusy(true);
    try {
      await safetyRecordsApi.returnRecordApi(current.id, {
        reason: returnReason.trim(),
        expectedVersion: version,
      });
      toast.success("Safety record returned for revision");
      onUpdated?.();
      onClose();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to return record"));
    } finally {
      setBusy(false);
    }
  };

  const handleAssignAction = async () => {
    if (!current?.id || !assigneeEmployeeId) {
      toast.error("Please select an employee to assign action");
      return;
    }
    setBusy(true);
    try {
      await safetyRecordsApi.assignActionApi(current.id, {
        assigneeEmployeeId,
        ...(assignNote.trim() ? { note: assignNote.trim() } : {}),
        expectedVersion: version,
      });
      toast.success("Corrective action assigned");
      onUpdated?.();
      onClose();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to assign corrective action"));
    } finally {
      setBusy(false);
    }
  };

  const valueEntries =
    current?.values && typeof current.values === "object"
      ? Object.entries(current.values)
      : [];

  return (
    <ModalBasic
      isOpen={isOpen}
      onClose={onClose}
      title={current?.recordTypeName || current?.code || "Safety Report Details"}
      description={
        current?.workDate
          ? `Work Date: ${formatDate(current.workDate)} • Rev ${current?.latestSubmissionRevision ?? 1}`
          : undefined
      }
      size="lg"
    >
      <div className="space-y-5 p-5">
        {loading ? (
          <div className="flex items-center justify-center py-10 text-xs text-slate-400">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading report details...
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-3 dark:bg-slate-800/40">
              <div className="min-w-0">
                <p className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  {current?.code || current?.id?.slice(0, 8)}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {current?.workActivity || "General Safety Record"}
                  {current?.zone ? ` • ${current.zone}` : ""}
                  {current?.floor ? ` • Floor ${current.floor}` : ""}
                </p>
              </div>
              <StatusBadge
                label={formatText(status)}
                tone={STATUS_TONE[status] || "slate"}
              />
            </div>

            {valueEntries.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Submitted Values
                </h4>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {valueEntries.map(([key, val]) => (
                    <div
                      key={key}
                      className="rounded-lg border border-slate-200/80 px-3 py-2 text-xs dark:border-slate-700/60"
                    >
                      <p className="text-[11px] text-slate-400">{formatText(key)}</p>
                      <p className="mt-0.5 font-medium text-slate-800 wrap-anywhere dark:text-slate-100">
                        {typeof val === "object"
                          ? JSON.stringify(val)
                          : String(val ?? "—")}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Evidence Documents (gated binary download) */}
            <div className="space-y-2">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <FileText size={13} />
                Evidence Documents ({documentIds.length})
              </h4>
              {documentIds.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No evidence files attached to this record.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {documentIds.map((docId, idx) => (
                    <button
                      key={docId}
                      type="button"
                      disabled={downloadingDocId === docId}
                      onClick={() => handleDownloadDoc(docId)}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 px-3 py-2 text-left text-xs transition hover:border-indigo-400 hover:bg-indigo-50/40 dark:border-slate-700/60 dark:hover:bg-indigo-500/10"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <FileText
                          size={14}
                          className="shrink-0 text-indigo-500"
                        />
                        <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                          Evidence #{idx + 1} ({docId.slice(0, 8)})
                        </span>
                      </div>
                      {downloadingDocId === docId ? (
                        <Loader2 size={13} className="shrink-0 animate-spin" />
                      ) : (
                        <Download size={13} className="shrink-0 text-slate-400" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Submission Revisions */}
            {submissions.length > 0 && (
              <div className="space-y-2">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  <History size={13} />
                  Submission History ({submissions.length})
                </h4>
                <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200/80 dark:divide-slate-700/50 dark:border-slate-700/60">
                  {submissions.map((sub, idx) => (
                    <li
                      key={sub.id || idx}
                      className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          Revision {sub.revision ?? idx + 1}
                        </span>
                        <span className="ml-2 text-[11px] text-slate-400">
                          {(sub.documentIds || []).length} file(s)
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {sub.submittedAt || sub.createdAt
                          ? formatDate(sub.submittedAt || sub.createdAt)
                          : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Activity Timeline */}
            {events.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Activity Timeline
                </h4>
                <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200/80 dark:divide-slate-700/50 dark:border-slate-700/60">
                  {events.slice(0, 10).map((ev, idx) => (
                    <li
                      key={ev.id || idx}
                      className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-slate-800 dark:text-slate-100">
                          {formatText(ev.type || ev.action || "EVENT")}
                        </span>
                        {(ev.note || ev.reason) && (
                          <p className="truncate text-[11px] text-slate-500">
                            {ev.note || ev.reason}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 text-[11px] text-slate-400">
                        {ev.createdAt ? formatDate(ev.createdAt) : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {mode === "return" && (
              <TextareaField
                label="Reason for Returning"
                required
                rows={3}
                placeholder="Explain what needs to be corrected before resubmission..."
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
              />
            )}

            {mode === "assign" && (
              <div className="space-y-3 rounded-lg border border-slate-200/80 p-3 dark:border-slate-700/60">
                <SelectField
                  label="Assign Corrective Action To"
                  required
                  placeholder="Select employee"
                  options={employees.map((emp) => ({
                    label: emp.employeeCode
                      ? `${emp.displayName} (${emp.employeeCode})`
                      : emp.displayName || emp.id,
                    value: emp.id,
                  }))}
                  value={assigneeEmployeeId}
                  onChange={(e) => setAssigneeEmployeeId(e.target.value)}
                />
                <InputField
                  label="Action Note (Optional)"
                  placeholder="e.g. Fix guardrail by Friday"
                  value={assignNote}
                  onChange={(e) => setAssignNote(e.target.value)}
                />
              </div>
            )}

            {mode === "accept" && (
              <TextareaField
                label="Review Notes (Optional)"
                rows={2}
                placeholder="Verified — matches site observations"
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
              />
            )}
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 px-5 py-3.5 dark:border-slate-700/60">
        {mode === "view" && canAct && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => setMode("assign")}
              className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
            >
              <UserPlus size={14} />
              Assign Action
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setMode("return")}
              className="btn btn-outline btn-sm inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400"
            >
              <CornerUpLeft size={14} />
              Return
            </button>
            {status === "SUBMITTED" && (
              <button
                type="button"
                disabled={busy}
                onClick={handleAcknowledge}
                className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
              >
                <Eye size={14} />
                Acknowledge
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => setMode("accept")}
              className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
            >
              <Check size={14} />
              Accept
            </button>
          </>
        )}

        {mode === "return" && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => setMode("view")}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleReturn}
              className="btn btn-primary btn-sm"
            >
              {busy ? "Returning..." : "Confirm Return"}
            </button>
          </>
        )}

        {mode === "assign" && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => setMode("view")}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleAssignAction}
              className="btn btn-primary btn-sm"
            >
              {busy ? "Assigning..." : "Confirm Assign"}
            </button>
          </>
        )}

        {mode === "accept" && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => setMode("view")}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleAccept}
              className="btn btn-primary btn-sm"
            >
              {busy ? "Accepting..." : "Confirm Accept"}
            </button>
          </>
        )}

        {mode === "view" && (
          <button type="button" onClick={onClose} className="btn btn-outline btn-sm">
            Close
          </button>
        )}
      </div>
    </ModalBasic>
  );
}
