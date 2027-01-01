import { useEffect, useState } from "react";
import {
  Check,
  CornerUpLeft,
  Download,
  ExternalLink,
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
  const [previews, setPreviews] = useState({});
  const [activePreviewDocId, setActivePreviewDocId] = useState(null);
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
  const documentIdsKey = documentIds.join(",");
  const canAct =
    canReview && (status === "SUBMITTED" || status === "UNDER_REVIEW");

  // Load inline blob previews for all attached evidence documents
  useEffect(() => {
    const revokeAll = (map) => {
      Object.values(map).forEach((entry) => {
        if (entry?.url) window.URL.revokeObjectURL(entry.url);
      });
    };

    if (!isOpen || !current?.id || !documentIdsKey) {
      let alive = true;
      Promise.resolve().then(() => {
        if (!alive) return;
        setPreviews({});
        setActivePreviewDocId(null);
      });
      return () => {
        alive = false;
      };
    }

    let active = true;
    const ids = documentIdsKey.split(",").filter(Boolean);
    const localMap = {};

    Promise.resolve().then(() => {
      if (!active) return;
      setPreviews(
        Object.fromEntries(
          ids.map((id) => [
            id,
            { loading: true, url: "", mimeType: "", fileName: "", error: false },
          ]),
        ),
      );

      ids.forEach((docId) => {
        safetyRecordsApi
          .downloadRecordDocumentApi(current.id, docId)
          .then((res) => {
            if (!active) return;
            const blob = res.data;
            const mimeType =
              blob?.type ||
              res.headers?.["content-type"] ||
              "application/octet-stream";
            const disposition = res.headers?.["content-disposition"] || "";
            const match = /filename="?([^";]+)"?/i.exec(disposition);
            const url = window.URL.createObjectURL(blob);
            localMap[docId] = {
              loading: false,
              url,
              mimeType,
              fileName: match?.[1] || "",
              error: false,
            };
            setPreviews((prev) => ({ ...prev, [docId]: localMap[docId] }));
          })
          .catch(() => {
            if (!active) return;
            setPreviews((prev) => ({
              ...prev,
              [docId]: {
                loading: false,
                url: "",
                mimeType: "",
                fileName: "",
                error: true,
              },
            }));
          });
      });
    });

    return () => {
      active = false;
      revokeAll(localMap);
    };
  }, [isOpen, current?.id, documentIdsKey]);

  const handleDownloadDoc = async (docId) => {
    const cached = previews[docId];
    if (cached?.url) {
      const link = document.createElement("a");
      link.href = cached.url;
      link.download = cached.fileName || `evidence-${docId.slice(0, 8)}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      return;
    }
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
      <div className="max-h-[72vh] space-y-5 overflow-y-auto p-5">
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

            {/* Evidence Documents (inline preview + gated binary download) */}
            <div className="space-y-2.5">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <FileText size={13} />
                Evidence Documents ({documentIds.length})
              </h4>
              {documentIds.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No evidence files attached to this record.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {documentIds.map((docId, idx) => {
                    const prev = previews[docId];
                    const isImage = prev?.mimeType?.startsWith("image/");
                    const isPdf = prev?.mimeType === "application/pdf";
                    const displayLabel =
                      prev?.fileName || `Evidence #${idx + 1} (${docId.slice(0, 8)})`;

                    return (
                      <div
                        key={docId}
                        className="overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/50 transition hover:border-indigo-400/70 dark:border-slate-700/60 dark:bg-slate-800/40"
                      >
                        {prev?.loading ? (
                          <div className="flex h-36 items-center justify-center bg-slate-100/70 text-xs text-slate-400 dark:bg-slate-900/40">
                            <Loader2 className="mr-1.5 h-4 w-4 animate-spin text-indigo-500" />
                            Loading preview...
                          </div>
                        ) : isImage && prev?.url ? (
                          <button
                            type="button"
                            onClick={() => setActivePreviewDocId(docId)}
                            className="group relative block h-36 w-full overflow-hidden bg-slate-900/5 dark:bg-slate-900/50"
                          >
                            <img
                              src={prev.url}
                              alt={displayLabel}
                              className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.03]"
                            />
                            <span className="absolute inset-0 flex items-center justify-center bg-slate-900/0 text-xs font-medium text-white opacity-0 transition group-hover:bg-slate-900/35 group-hover:opacity-100">
                              <Eye size={15} className="mr-1" />
                              View full
                            </span>
                          </button>
                        ) : isPdf && prev?.url ? (
                          <button
                            type="button"
                            onClick={() => setActivePreviewDocId(docId)}
                            className="flex h-36 w-full flex-col items-center justify-center gap-1.5 bg-slate-100/70 text-xs text-slate-600 transition hover:bg-indigo-50/50 dark:bg-slate-900/40 dark:text-slate-300 dark:hover:bg-indigo-500/10"
                          >
                            <FileText size={28} className="text-rose-500" />
                            <span className="font-medium">PDF Document</span>
                            <span className="inline-flex items-center gap-1 text-[11px] text-indigo-600 dark:text-indigo-400">
                              <Eye size={12} /> Click to preview
                            </span>
                          </button>
                        ) : (
                          <div className="flex h-24 w-full flex-col items-center justify-center gap-1 bg-slate-100/70 text-xs text-slate-500 dark:bg-slate-900/40 dark:text-slate-400">
                            <FileText size={22} className="text-indigo-500" />
                            <span className="text-[11px]">
                              {prev?.error
                                ? "Preview unavailable"
                                : prev?.mimeType || "Attachment"}
                            </span>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 border-t border-slate-200/70 px-3 py-2 dark:border-slate-700/60">
                          <span
                            className="truncate text-xs font-medium text-slate-700 dark:text-slate-200"
                            title={displayLabel}
                          >
                            {displayLabel}
                          </span>
                          <div className="flex shrink-0 items-center gap-1">
                            {prev?.url && (isImage || isPdf) && (
                              <button
                                type="button"
                                onClick={() => setActivePreviewDocId(docId)}
                                title="Preview"
                                aria-label="Preview document"
                                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-200/70 hover:text-indigo-600 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-indigo-300"
                              >
                                <Eye size={14} />
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={downloadingDocId === docId}
                              onClick={() => handleDownloadDoc(docId)}
                              title="Download"
                              aria-label="Download document"
                              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-200/70 hover:text-indigo-600 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-indigo-300 disabled:opacity-50"
                            >
                              {downloadingDocId === docId ? (
                                <Loader2 size={14} className="animate-spin" />
                              ) : (
                                <Download size={14} />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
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

      {/* Full-size Evidence Preview Modal */}
      {(() => {
        const activePrev = activePreviewDocId ? previews[activePreviewDocId] : null;
        if (!activePrev?.url) return null;
        const isImg = activePrev.mimeType?.startsWith("image/");
        const isPdf = activePrev.mimeType === "application/pdf";
        const label =
          activePrev.fileName ||
          `Evidence (${activePreviewDocId.slice(0, 8)})`;
        return (
          <ModalBasic
            isOpen={Boolean(activePreviewDocId)}
            onClose={() => setActivePreviewDocId(null)}
            title={label}
            size="2xl"
          >
            <div className="space-y-4 p-5">
              {isImg && (
                <div className="flex max-h-[68vh] items-center justify-center overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-700/60 dark:bg-slate-900/40">
                  <img
                    src={activePrev.url}
                    alt={label}
                    className="max-h-[64vh] w-auto rounded-lg object-contain"
                  />
                </div>
              )}
              {isPdf && (
                <iframe
                  src={activePrev.url}
                  title={label}
                  className="h-[68vh] w-full rounded-xl border border-slate-200 bg-white dark:border-slate-700/60"
                />
              )}
              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-700/60">
                <a
                  href={activePrev.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
                >
                  <ExternalLink size={14} />
                  Open in tab
                </a>
                <button
                  type="button"
                  onClick={() => handleDownloadDoc(activePreviewDocId)}
                  className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
                >
                  <Download size={14} />
                  Download
                </button>
              </div>
            </div>
          </ModalBasic>
        );
      })()}
    </ModalBasic>
  );
}
