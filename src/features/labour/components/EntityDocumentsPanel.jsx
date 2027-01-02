import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Files,
  History,
  Upload,
  XCircle,
} from "lucide-react";
import DataTable from "@components/ui/DataTable";
import ModalBasic from "@components/ui/ModalBasic";
import DragDropUploader from "@components/fields/DragDropUploader";
import StatusBadge from "@components/ui/StatusBadge";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";
import { openMediaPreview } from "@utils/mediaPreview.utils";
import { toast } from "sonner";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "application/pdf",
]);

const LABOUR_DOCUMENT_TYPES = [
  "AADHAAR",
  "PAN",
  "VOTER_ID",
  "PASSPORT",
  "DRIVING_LICENSE",
  "OPERATOR_LICENSE",
  "TRADE_CERTIFICATE",
  "ACADEMIC_CERTIFICATE",
  "FITNESS_CERTIFICATE",
  "POLICE_VERIFICATION",
  "EMPLOYMENT_CONTRACT",
  "BANK_DETAILS",
  "PHOTO",
];

const CONTRACTOR_DOCUMENT_TYPES = [
  "LABOUR_LICENCE",
  "WC_POLICY",
  "GST_CERTIFICATE",
  "PAN_CARD",
  "WORK_ORDER",
  "BANK_PROOF",
  "PF_REGISTRATION",
  "ESIC_REGISTRATION",
  "OTHER",
];

const DAY_MS = 86_400_000;

function getExpiryBadge(dateValue) {
  if (!dateValue) return null;
  const ts = new Date(dateValue).getTime();
  if (Number.isNaN(ts)) return null;
  const diffDays = (ts - Date.now()) / DAY_MS;
  if (diffDays < 0) return { label: "Expired", tone: "rose" };
  if (diffDays <= 30) return { label: "Expiring ≤ 30d", tone: "amber" };
  return { label: "Valid", tone: "emerald" };
}

function getVerificationMeta(status) {
  switch (status) {
    case "VERIFIED":
      return { label: "Verified", tone: "emerald" };
    case "REJECTED":
      return { label: "Rejected", tone: "rose" };
    case "PENDING":
    default:
      return { label: "Pending Review", tone: "amber" };
  }
}

export default function EntityDocumentsPanel({
  entityType = "labour",
  title = "Documents",
  items = [],
  history = [],
  loading = false,
  uploading = false,
  canUpload = false,
  canVerify = false,
  onUpload,
  onVerify,
  onFallbackDownload,
}) {
  const [showHistory, setShowHistory] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [verifyingDocId, setVerifyingDocId] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");

  const typeOptions = useMemo(() => {
    const list =
      entityType === "contractor"
        ? CONTRACTOR_DOCUMENT_TYPES
        : LABOUR_DOCUMENT_TYPES;
    return list.map((t) => ({ value: t, label: formatText(t) }));
  }, [entityType]);

  const [documentType, setDocumentType] = useState(
    entityType === "contractor" ? "LABOUR_LICENCE" : "AADHAAR",
  );
  const [docTitle, setDocTitle] = useState("");
  const [documentNumber, setDocumentNumber] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);

  const resetForm = () => {
    setDocumentType(
      entityType === "contractor" ? "LABOUR_LICENCE" : "AADHAAR",
    );
    setDocTitle("");
    setDocumentNumber("");
    setExpiryDate("");
    setSelectedFile(null);
  };

  const handleFileChange = (files) => {
    const file = files?.[0];
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      toast.error("Only JPEG, PNG, or PDF files are allowed.");
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      toast.error("File size must be 10 MB or less.");
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  };

  const handleOpenDocument = (doc) => {
    if (doc.downloadUrl) {
      openMediaPreview({
        url: doc.downloadUrl,
        name: doc.title || doc.documentType || "Document",
        contentType: doc.contentType || doc.document?.contentType || "",
      });
      return;
    }
    onFallbackDownload?.(doc);
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.error("Please select a JPEG, PNG, or PDF file.");
      return;
    }
    const formData = new FormData();
    // Append text fields before file so multipart parsers always read metadata first.
    formData.append("documentType", documentType);
    if (docTitle.trim()) formData.append("title", docTitle.trim());
    if (documentNumber.trim()) {
      formData.append("documentNumber", documentNumber.trim());
    }
    if (expiryDate) formData.append("expiryDate", expiryDate);
    formData.append("file", selectedFile);

    const ok = await onUpload?.(formData);
    if (ok) {
      resetForm();
      setUploadOpen(false);
    }
  };

  const handleVerifyAction = async (doc, status, reason) => {
    if (!onVerify || !doc?.id) return;
    setVerifyingDocId(doc.id);
    try {
      const ok = await onVerify(doc, status, reason);
      if (ok && status === "REJECTED") {
        setRejectTarget(null);
        setRejectionReason("");
      }
    } finally {
      setVerifyingDocId(null);
    }
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    const trimmed = rejectionReason.trim();
    if (!trimmed) {
      toast.error("Please provide a rejection reason.");
      return;
    }
    if (trimmed.length > 500) {
      toast.error("Rejection reason must be 500 characters or less.");
      return;
    }
    await handleVerifyAction(rejectTarget, "REJECTED", trimmed);
  };

  const columns = useMemo(
    () => [
      {
        key: "title",
        header: "Document",
        render: (doc) => (
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
              <FileText size={16} />
            </div>
            <div className="min-w-0 leading-tight">
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate text-[13px] font-medium text-slate-800 dark:text-slate-100">
                  {doc.title || doc.fileName || formatText(doc.documentType)}
                </span>
                {doc.isLatest ? (
                  <StatusBadge label="Active" tone="emerald" size="xs" />
                ) : (
                  <StatusBadge label="Superseded" tone="slate" size="xs" />
                )}
              </div>
              <div className="mt-0.5 text-[11.5px] text-slate-400 dark:text-slate-500">
                {formatText(doc.documentType || "DOCUMENT")}
              </div>
            </div>
          </div>
        ),
      },
      {
        key: "documentNumber",
        header: "Document Number",
        render: (doc) => (
          <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
            {doc.documentNumber || "—"}
          </span>
        ),
      },
      ...(entityType === "labour" || entityType === "contractor"
        ? [
            {
              key: "verificationStatus",
              header: "Verification",
              render: (doc) => {
                const meta = getVerificationMeta(doc.verificationStatus);
                return (
                  <div className="space-y-1">
                    <StatusBadge
                      label={meta.label}
                      tone={meta.tone}
                      size="xs"
                    />
                    {doc.verificationStatus === "REJECTED" &&
                      doc.rejectionReason && (
                        <p
                          className="max-w-[200px] truncate text-[11px] text-rose-500 dark:text-rose-400"
                          title={doc.rejectionReason}
                        >
                          {doc.rejectionReason}
                        </p>
                      )}
                  </div>
                );
              },
            },
          ]
        : []),
      {
        key: "expiryDate",
        header: "Expiry",
        render: (doc) => {
          if (!doc.expiryDate) {
            return <span className="text-xs text-slate-400">—</span>;
          }
          const badge = getExpiryBadge(doc.expiryDate);
          return (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs tabular-nums text-slate-600 dark:text-slate-300">
                {formatDate(doc.expiryDate)}
              </span>
              {badge && (
                <StatusBadge label={badge.label} tone={badge.tone} size="xs" />
              )}
            </div>
          );
        },
      },
      {
        key: "createdAt",
        header: "Uploaded",
        render: (doc) => (
          <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {doc.createdAt ? formatDate(doc.createdAt, "shortTime") : "—"}
          </span>
        ),
      },
    ],
    [entityType],
  );

  const rowActions = useMemo(
    () => [
      {
        label: "View / Download",
        icon: ExternalLink,
        onClick: handleOpenDocument,
      },
      ...(onFallbackDownload
        ? [
            {
              label: "Download File",
              icon: Download,
              onClick: (doc) => onFallbackDownload(doc),
            },
          ]
        : []),
      ...(canVerify &&
      onVerify &&
      (entityType === "labour" || entityType === "contractor")
        ? [
            {
              label: "Verify",
              icon: CheckCircle2,
              hidden: (doc) =>
                doc.documentType === "PHOTO" ||
                doc.verificationStatus === "VERIFIED" ||
                verifyingDocId === doc.id,
              onClick: (doc) => handleVerifyAction(doc, "VERIFIED"),
            },
            {
              label: "Reject",
              icon: XCircle,
              hidden: (doc) =>
                doc.documentType === "PHOTO" ||
                doc.verificationStatus === "REJECTED" ||
                verifyingDocId === doc.id,
              onClick: (doc) => {
                setRejectionReason(doc.rejectionReason || "");
                setRejectTarget(doc);
              },
            },
          ]
        : []),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onFallbackDownload, canVerify, onVerify, entityType, verifyingDocId],
  );

  return (
    <div className="space-y-4">
      <DataTable
        title={title}
        columns={columns}
        data={items}
        loading={loading}
        headerActions={[
          ...(history.length > 0
            ? [
                {
                  label: showHistory
                    ? `Hide History (${history.length})`
                    : `Version History (${history.length})`,
                  icon: History,
                  variant: "outline",
                  onClick: () => setShowHistory((v) => !v),
                },
              ]
            : []),
          ...(canUpload
            ? [
                {
                  label: "Upload Document",
                  icon: Upload,
                  variant: "primary",
                  onClick: () => {
                    resetForm();
                    setUploadOpen(true);
                  },
                },
              ]
            : []),
        ]}
        actions={rowActions}
        empty={{
          icon: Files,
          title: "No active documents",
          description:
            "Uploaded identity, licence, and compliance documents will appear here (latest active version per type).",
        }}
      />

      {showHistory && history.length > 0 && (
        <DataTable
          title="Previous / Superseded Versions"
          columns={columns}
          data={history}
          loading={loading}
          actions={rowActions}
          empty={{
            icon: History,
            title: "No previous versions",
            description: "Older versions appear here when a document is replaced.",
          }}
        />
      )}

      <ModalBasic
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload Document"
        description="Upload JPEG, PNG, or PDF (max 10 MB). Uploading an existing type supersedes the previous version."
        size="md"
      >
        <form onSubmit={handleUploadSubmit} className="space-y-4">
          <SelectField
            label="Document Type"
            name="documentType"
            required
            value={documentType}
            onChange={(e) => setDocumentType(e.target.value)}
            options={typeOptions}
          />

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-200">
              File (JPEG, PNG, PDF &le; 10 MB){" "}
              <span className="text-rose-500">*</span>
            </label>
            <DragDropUploader
              value={selectedFile ? [selectedFile] : []}
              onChange={handleFileChange}
              accept="image/jpeg,image/png,application/pdf"
              maxSize={MAX_FILE_BYTES}
              size="sm"
              title="Drop document or click to browse"
              description="JPEG, PNG, or PDF (max 10 MB)"
              disabled={uploading}
            />
          </div>

          <InputField
            label="Title (Optional)"
            name="title"
            placeholder="Defaults to document type if omitted"
            value={docTitle}
            onChange={(e) => setDocTitle(e.target.value)}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <InputField
              label="Document Number (Optional)"
              name="documentNumber"
              placeholder="e.g. Aadhaar / Licence No."
              value={documentNumber}
              onChange={(e) => setDocumentNumber(e.target.value)}
            />
            <InputField
              label="Expiry Date (Optional)"
              name="expiryDate"
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || !selectedFile}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {uploading ? "Uploading..." : "Upload Document"}
            </button>
          </div>
        </form>
      </ModalBasic>

      <ModalBasic
        isOpen={Boolean(rejectTarget)}
        onClose={() => {
          setRejectTarget(null);
          setRejectionReason("");
        }}
        title="Reject Document"
        description={`Provide a reason for rejecting "${rejectTarget?.title || formatText(rejectTarget?.documentType || "Document")}".`}
        size="sm"
      >
        <form onSubmit={handleRejectSubmit} className="space-y-4 p-5">
          <div>
            <label
              htmlFor="doc-rejection-reason"
              className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              Rejection Reason <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="doc-rejection-reason"
              rows={3}
              maxLength={500}
              required
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g. Blurry scan or expired certificate"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <p className="mt-1 text-right text-[11px] tabular-nums text-slate-400">
              {rejectionReason.length}/500
            </p>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setRejectTarget(null);
                setRejectionReason("");
              }}
              disabled={verifyingDocId === rejectTarget?.id}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                !rejectionReason.trim() || verifyingDocId === rejectTarget?.id
              }
              className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
            >
              {verifyingDocId === rejectTarget?.id
                ? "Rejecting..."
                : "Reject Document"}
            </button>
          </div>
        </form>
      </ModalBasic>
    </div>
  );
}
