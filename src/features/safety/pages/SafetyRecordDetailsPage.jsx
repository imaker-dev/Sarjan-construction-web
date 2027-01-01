import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  CornerUpLeft,
  Download,
  ExternalLink,
  Eye,
  FileText,
  History,
  Loader2,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import Avatar from "@components/ui/Avatar";
import ModalBasic from "@components/ui/ModalBasic";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import RefreshButton from "@components/ui/RefreshButton";
import StatusBadge from "@components/ui/StatusBadge";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import { PERMISSIONS } from "@constants/permissions";
import { ROUTES } from "@constants/routes";
import { useAccess } from "@hooks/useAccess";
import { useQueryParams } from "@hooks/useQueryParams";
import safetyRecordsApi from "@store/api/safetyRecords.api";
import { listEmployees } from "@store/slices/employee.slice";
import { listSites } from "@store/slices/site.slice";
import { extractList } from "@utils/api.utils";
import { formatDate } from "@utils/date.utils";
import { extractApiError } from "@utils/error.handlers";
import { formatText } from "@utils/text.utils";

const STATUS_TONE = {
  DRAFT: "slate",
  SUBMITTED: "amber",
  UNDER_REVIEW: "indigo",
  RETURNED: "rose",
  ACCEPTED: "emerald",
};

const InfoRow = ({ label, value }) => (
  <div className="flex items-start justify-between gap-4 border-b border-slate-100 py-2.5 text-xs last:border-b-0 dark:border-slate-700/50">
    <span className="shrink-0 text-slate-400 dark:text-slate-500">{label}</span>
    <span className="text-right font-medium text-slate-800 dark:text-slate-100">
      {value || "—"}
    </span>
  </div>
);

export default function SafetyRecordDetailsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { get } = useQueryParams();
  const recordId = get("recordId");

  const { can, isCompanyAdmin } = useAccess();
  const canReview =
    isCompanyAdmin || can({ permissions: [PERMISSIONS.SAFETY.RECORD_REVIEW] });

  const { employeesData } = useSelector((state) => state.employee);
  const { sitesData } = useSelector((state) => state.site);
  const employees = useMemo(() => extractList(employeesData), [employeesData]);
  const sites = useMemo(() => extractList(sitesData), [sitesData]);

  const initialRecord = location.state?.record || null;
  const backTo = location.state?.backTo || ROUTES.SAFETY.RECORDS;
  const backLabel = location.state?.backLabel || "Back to Safety Reports";

  const [detail, setDetail] = useState(initialRecord);
  const [events, setEvents] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Evidence previews
  const [previews, setPreviews] = useState({});
  const [activePreviewDocId, setActivePreviewDocId] = useState(null);
  const [downloadingDocId, setDownloadingDocId] = useState(null);

  // Review action state
  const [mode, setMode] = useState("view"); // view | return | assign | accept
  const [returnReason, setReturnReason] = useState("");
  const [reviewNotes, setReviewNotes] = useState("");
  const [assigneeEmployeeId, setAssigneeEmployeeId] = useState("");
  const [assignNote, setAssignNote] = useState("");

  useEffect(() => {
    if (employees.length === 0) dispatch(listEmployees({ status: "ACTIVE" }));
    if (sites.length === 0) dispatch(listSites());
  }, [dispatch, employees.length, sites.length]);

  const loadRecord = useCallback(async () => {
    if (!recordId) return;
    setLoading(true);
    setError("");
    const [recRes, evRes, subRes] = await Promise.allSettled([
      safetyRecordsApi.getRecordApi(recordId),
      safetyRecordsApi.getRecordEventsApi(recordId),
      safetyRecordsApi.getRecordSubmissionsApi(recordId),
    ]);

    if (recRes.status === "fulfilled") {
      setDetail(recRes.value?.data?.data ?? recRes.value?.data ?? null);
    } else {
      const msg = extractApiError(recRes.reason, "Failed to load safety report");
      setError(msg);
      toast.error(msg);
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

    setLoading(false);
  }, [recordId]);

  useEffect(() => {
    Promise.resolve().then(() => {
      loadRecord();
    });
  }, [loadRecord]);

  const current = detail;
  const status = current?.status || "DRAFT";
  const version = current?.version ?? 0;
  const documentIds = Array.isArray(current?.documentIds)
    ? current.documentIds
    : [];
  const documentIdsKey = documentIds.join(",");
  const canAct =
    canReview && (status === "SUBMITTED" || status === "UNDER_REVIEW");

  // Load inline evidence blob previews cleanly with URL revocation
  useEffect(() => {
    const revokeAll = (map) => {
      Object.values(map).forEach((entry) => {
        if (entry?.url) window.URL.revokeObjectURL(entry.url);
      });
    };

    if (!recordId || !documentIdsKey) {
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
          .downloadRecordDocumentApi(recordId, docId)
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
  }, [recordId, documentIdsKey]);

  const submitter = useMemo(() => {
    if (!current) return { name: "—", code: null, photoUrl: undefined };
    const emp =
      (current.submittedByEmployeeId &&
        employees.find((e) => e.id === current.submittedByEmployeeId)) ||
      (current.submittedByPrincipalId &&
        employees.find(
          (e) =>
            e.principalId === current.submittedByPrincipalId ||
            e.userId === current.submittedByPrincipalId,
        )) ||
      null;
    if (emp) {
      return {
        name: emp.displayName || emp.name || "User",
        code: emp.employeeCode || emp.designation || null,
        photoUrl: emp.photoUrl || undefined,
      };
    }
    const fallbackId =
      current.submittedByEmployeeId || current.submittedByPrincipalId;
    return {
      name:
        current.submittedByName ||
        (fallbackId ? `User ${String(fallbackId).slice(0, 6)}` : "—"),
      code: null,
      photoUrl: undefined,
    };
  }, [current, employees]);

  const siteName = useMemo(() => {
    if (!current?.siteId) return "—";
    const s = sites.find((item) => item.id === current.siteId);
    if (!s) return current.siteName || current.siteId.slice(0, 8);
    return s.code ? `${s.name} (${s.code})` : s.name;
  }, [current, sites]);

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
    if (!recordId) return;
    setDownloadingDocId(docId);
    try {
      const res = await safetyRecordsApi.downloadRecordDocumentApi(
        recordId,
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

  const resetActionState = () => {
    setMode("view");
    setReturnReason("");
    setReviewNotes("");
    setAssigneeEmployeeId("");
    setAssignNote("");
  };

  const handleAcknowledge = async () => {
    if (!recordId) return;
    setBusy(true);
    try {
      await safetyRecordsApi.acknowledgeRecordApi(recordId, {
        expectedVersion: version,
        ...(reviewNotes.trim() ? { notes: reviewNotes.trim() } : {}),
      });
      toast.success("Safety report acknowledged");
      resetActionState();
      loadRecord();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to acknowledge report"));
    } finally {
      setBusy(false);
    }
  };

  const handleAccept = async () => {
    if (!recordId) return;
    setBusy(true);
    try {
      await safetyRecordsApi.acceptRecordApi(
        recordId,
        version,
        reviewNotes.trim() || undefined,
      );
      toast.success("Safety report accepted");
      resetActionState();
      loadRecord();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to accept report"));
    } finally {
      setBusy(false);
    }
  };

  const handleReturn = async () => {
    if (!recordId || !returnReason.trim()) {
      toast.error("Please enter a reason to return this report");
      return;
    }
    setBusy(true);
    try {
      await safetyRecordsApi.returnRecordApi(recordId, {
        reason: returnReason.trim(),
        expectedVersion: version,
      });
      toast.success("Safety report returned for revision");
      resetActionState();
      loadRecord();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to return report"));
    } finally {
      setBusy(false);
    }
  };

  const handleAssignAction = async () => {
    if (!recordId || !assigneeEmployeeId) {
      toast.error("Please select an employee to assign action");
      return;
    }
    setBusy(true);
    try {
      await safetyRecordsApi.assignActionApi(recordId, {
        assigneeEmployeeId,
        ...(assignNote.trim() ? { note: assignNote.trim() } : {}),
        expectedVersion: version,
      });
      toast.success("Corrective action assigned");
      resetActionState();
      loadRecord();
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

  const activePrev = activePreviewDocId ? previews[activePreviewDocId] : null;

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate(backTo)}
          className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
        >
          <ArrowLeft size={15} />
          <span>{backLabel}</span>
        </button>

        <RefreshButton
          loading={loading}
          onClick={loadRecord}
          className="h-9 w-9 inline-flex items-center justify-center border border-slate-200 dark:border-slate-700/60"
        />
      </div>

      <PageHeaderBanner
        title={
          current?.recordTypeName ||
          current?.recordType?.name ||
          current?.code ||
          "Safety Report Details"
        }
        description={[
          current?.code || (recordId ? recordId.slice(0, 8) : ""),
          current?.workDate ? `Work Date: ${formatDate(current.workDate)}` : "",
          current?.latestSubmissionRevision
            ? `Rev ${current.latestSubmissionRevision}`
            : "",
        ]
          .filter(Boolean)
          .join(" • ")}
      />

      {!recordId ? (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-700 dark:text-rose-300">
          Missing report ID. Return to Safety Reports and select a report.
        </div>
      ) : loading && !current ? (
        <div className="flex items-center justify-center rounded-xl border border-slate-200/80 bg-white py-20 text-sm text-slate-400 dark:border-slate-700/60 dark:bg-[#1C2536]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-500" />
          Loading safety report...
        </div>
      ) : error && !current ? (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* LEFT MAIN COLUMN */}
          <div className="space-y-5 lg:col-span-2">
            {/* Summary & Submitted Values */}
            <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                    Report Summary & Values
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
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

              {valueEntries.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No structured form values submitted.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {valueEntries.map(([key, val]) => (
                    <div
                      key={key}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/50 px-3.5 py-2.5 text-xs dark:border-slate-700/60 dark:bg-slate-800/35"
                    >
                      <p className="text-[11px] font-medium text-slate-400">
                        {formatText(key)}
                      </p>
                      <p className="mt-1 font-medium text-slate-800 wrap-anywhere dark:text-slate-100">
                        {typeof val === "object"
                          ? JSON.stringify(val)
                          : String(val ?? "—")}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Evidence Documents with Inline Preview */}
            <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
              <h3 className="mb-3 flex items-center gap-2 text-[15px] font-semibold text-slate-800 dark:text-white">
                <FileText size={17} className="text-indigo-500" />
                Evidence Documents ({documentIds.length})
              </h3>

              {documentIds.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No evidence files attached to this report.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {documentIds.map((docId, idx) => {
                    const prev = previews[docId];
                    const isImage = prev?.mimeType?.startsWith("image/");
                    const isPdf = prev?.mimeType === "application/pdf";
                    const displayLabel =
                      prev?.fileName ||
                      `Evidence #${idx + 1} (${docId.slice(0, 8)})`;

                    return (
                      <div
                        key={docId}
                        className="overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/50 transition hover:border-indigo-400/70 dark:border-slate-700/60 dark:bg-slate-800/40"
                      >
                        {prev?.loading ? (
                          <div className="flex h-52 items-center justify-center bg-slate-100/70 text-xs text-slate-400 dark:bg-slate-900/40">
                            <Loader2 className="mr-1.5 h-4 w-4 animate-spin text-indigo-500" />
                            Loading preview...
                          </div>
                        ) : isImage && prev?.url ? (
                          <button
                            type="button"
                            onClick={() => setActivePreviewDocId(docId)}
                            className="group relative block h-52 w-full overflow-hidden bg-slate-900/5 dark:bg-slate-900/50"
                          >
                            <img
                              src={prev.url}
                              alt={displayLabel}
                              className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.03]"
                            />
                            <span className="absolute inset-0 flex items-center justify-center bg-slate-900/0 text-xs font-medium text-white opacity-0 transition group-hover:bg-slate-900/35 group-hover:opacity-100">
                              <Eye size={16} className="mr-1.5" />
                              View full size
                            </span>
                          </button>
                        ) : isPdf && prev?.url ? (
                          <button
                            type="button"
                            onClick={() => setActivePreviewDocId(docId)}
                            className="flex h-52 w-full flex-col items-center justify-center gap-2 bg-slate-100/70 text-xs text-slate-600 transition hover:bg-indigo-50/50 dark:bg-slate-900/40 dark:text-slate-300 dark:hover:bg-indigo-500/10"
                          >
                            <FileText size={36} className="text-rose-500" />
                            <span className="font-semibold">PDF Document</span>
                            <span className="inline-flex items-center gap-1 text-[11px] text-indigo-600 dark:text-indigo-400">
                              <Eye size={12} /> Click to preview
                            </span>
                          </button>
                        ) : (
                          <div className="flex h-36 w-full flex-col items-center justify-center gap-1.5 bg-slate-100/70 text-xs text-slate-500 dark:bg-slate-900/40 dark:text-slate-400">
                            <FileText size={26} className="text-indigo-500" />
                            <span className="text-[11px]">
                              {prev?.error
                                ? "Preview unavailable"
                                : prev?.mimeType || "Attachment"}
                            </span>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 border-t border-slate-200/70 px-3.5 py-2.5 dark:border-slate-700/60">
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
                            {prev?.url && (
                              <a
                                href={prev.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Open in new tab"
                                aria-label="Open in new tab"
                                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-200/70 hover:text-indigo-600 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-indigo-300"
                              >
                                <ExternalLink size={14} />
                              </a>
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
            </section>

            {/* Submission History */}
            {submissions.length > 0 && (
              <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
                <h3 className="mb-3 flex items-center gap-2 text-[15px] font-semibold text-slate-800 dark:text-white">
                  <History size={17} className="text-indigo-500" />
                  Submission History ({submissions.length})
                </h3>
                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 dark:divide-slate-700/50 dark:border-slate-700/60">
                  {submissions.map((sub, idx) => (
                    <li
                      key={sub.id || idx}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          Revision {sub.revision ?? idx + 1}
                        </span>
                        <span className="ml-2 text-[11px] text-slate-400">
                          {(sub.documentIds || []).length} file(s)
                        </span>
                      </div>
                      <span className="tabular-nums text-[11.5px] text-slate-400">
                        {sub.submittedAt || sub.createdAt
                          ? formatDate(
                              sub.submittedAt || sub.createdAt,
                              "shortTime",
                            )
                          : "—"}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Activity Timeline */}
            {events.length > 0 && (
              <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
                <h3 className="mb-3 text-[15px] font-semibold text-slate-800 dark:text-white">
                  Activity Timeline
                </h3>
                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 dark:divide-slate-700/50 dark:border-slate-700/60">
                  {events.map((ev, idx) => (
                    <li
                      key={ev.id || idx}
                      className="flex flex-wrap items-start justify-between gap-3 px-4 py-3 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-medium text-slate-800 dark:text-slate-100">
                          {formatText(ev.type || ev.action || "EVENT")}
                        </span>
                        {(ev.note || ev.reason) && (
                          <p className="mt-0.5 text-[11.5px] text-slate-500 dark:text-slate-400">
                            {ev.note || ev.reason}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 tabular-nums text-[11.5px] text-slate-400">
                        {ev.createdAt
                          ? formatDate(ev.createdAt, "shortTime")
                          : "—"}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          {/* RIGHT SIDEBAR COLUMN */}
          <div className="space-y-5">
            {/* Report Metadata */}
            <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
              <h3 className="mb-3 text-[15px] font-semibold text-slate-800 dark:text-white">
                Report Details
              </h3>

              <div className="mb-3 flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-700/60 dark:bg-slate-800/35">
                <Avatar
                  src={submitter.photoUrl}
                  name={submitter.name}
                  size={40}
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-800 dark:text-white">
                    {submitter.name}
                  </p>
                  <p className="truncate text-[11px] text-slate-400">
                    {submitter.code || "Submitted By"}
                  </p>
                </div>
              </div>

              <InfoRow
                label="Report Code"
                value={current?.code || current?.id?.slice(0, 8)}
              />
              <InfoRow label="Site" value={siteName} />
              <InfoRow
                label="Work Date"
                value={
                  current?.workDate ? formatDate(current.workDate) : "—"
                }
              />
              <InfoRow
                label="Revision"
                value={`Rev ${current?.latestSubmissionRevision ?? 1}`}
              />
              <InfoRow
                label="Submitted At"
                value={
                  current?.submittedAt
                    ? formatDate(current.submittedAt, "shortTime")
                    : current?.createdAt
                      ? formatDate(current.createdAt, "shortTime")
                      : "—"
                }
              />
              <InfoRow
                label="Last Updated"
                value={
                  current?.updatedAt
                    ? formatDate(current.updatedAt, "shortTime")
                    : "—"
                }
              />
            </section>

            {/* Review Actions */}
            {canReview && (
              <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
                <div className="mb-3 flex items-center gap-2">
                  <ShieldCheck size={17} className="text-indigo-500" />
                  <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                    Review & Actions
                  </h3>
                </div>

                {!canAct ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    This report is currently{" "}
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {formatText(status)}
                    </span>
                    . Review actions are available when a report is Submitted or
                    Under Review.
                  </p>
                ) : mode === "view" ? (
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setMode("accept")}
                      className="btn btn-primary btn-sm inline-flex w-full items-center justify-center gap-1.5"
                    >
                      <Check size={14} />
                      Accept Report
                    </button>
                    {status === "SUBMITTED" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleAcknowledge}
                        className="btn btn-outline btn-sm inline-flex w-full items-center justify-center gap-1.5"
                      >
                        <Eye size={14} />
                        Acknowledge
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setMode("assign")}
                      className="btn btn-outline btn-sm inline-flex w-full items-center justify-center gap-1.5"
                    >
                      <UserPlus size={14} />
                      Assign Corrective Action
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setMode("return")}
                      className="btn btn-outline btn-sm inline-flex w-full items-center justify-center gap-1.5 text-rose-600 dark:text-rose-400"
                    >
                      <CornerUpLeft size={14} />
                      Return for Revision
                    </button>
                  </div>
                ) : mode === "return" ? (
                  <div className="space-y-3">
                    <TextareaField
                      label="Reason for Returning"
                      required
                      rows={3}
                      placeholder="Explain what needs to be corrected before resubmission..."
                      value={returnReason}
                      onChange={(e) => setReturnReason(e.target.value)}
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={resetActionState}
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
                    </div>
                  </div>
                ) : mode === "assign" ? (
                  <div className="space-y-3">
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
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={resetActionState}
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
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <TextareaField
                      label="Review Notes (Optional)"
                      rows={2}
                      placeholder="Verified — matches site observations"
                      value={reviewNotes}
                      onChange={(e) => setReviewNotes(e.target.value)}
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={resetActionState}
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
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      )}

      {/* Full-size Evidence Preview Lightbox */}
      <ModalBasic
        isOpen={Boolean(activePreviewDocId && activePrev?.url)}
        onClose={() => setActivePreviewDocId(null)}
        title={
          activePrev?.fileName ||
          (activePreviewDocId
            ? `Evidence (${activePreviewDocId.slice(0, 8)})`
            : "Evidence Preview")
        }
        size="4xl"
      >
        {activePrev?.url && (
          <div className="space-y-4 p-5">
            {activePrev.mimeType?.startsWith("image/") && (
              <div className="flex max-h-[72vh] items-center justify-center overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-700/60 dark:bg-slate-900/40">
                <img
                  src={activePrev.url}
                  alt={activePrev.fileName || "Evidence preview"}
                  className="max-h-[68vh] w-auto rounded-lg object-contain"
                />
              </div>
            )}
            {activePrev.mimeType === "application/pdf" && (
              <iframe
                src={activePrev.url}
                title={activePrev.fileName || "PDF preview"}
                className="h-[72vh] w-full rounded-xl border border-slate-200 bg-white dark:border-slate-700/60"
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
        )}
      </ModalBasic>
    </div>
  );
}
