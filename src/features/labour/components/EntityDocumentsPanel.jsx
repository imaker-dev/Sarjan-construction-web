import { useMemo, useState } from "react";
import {
  Download,
  ExternalLink,
  FileText,
  Files,
  History,
  Upload,
} from "lucide-react";
import DataTable from "@components/ui/DataTable";
import ModalBasic from "@components/ui/ModalBasic";
import StatusBadge from "@components/ui/StatusBadge";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";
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

export default function EntityDocumentsPanel({
  entityType = "labour",
  title = "Documents",
  items = [],
  history = [],
  loading = false,
  uploading = false,
  canUpload = false,
  onUpload,
  onFallbackDownload,
}) {
  const [showHistory, setShowHistory] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);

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

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      toast.error("Only JPEG, PNG, or PDF files are allowed.");
      e.target.value = "";
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      toast.error("File size must be 10 MB or less.");
      e.target.value = "";
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  };

  const handleOpenDocument = (doc) => {
    if (doc.downloadUrl) {
      window.open(doc.downloadUrl, "_blank", "noopener,noreferrer");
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
    formData.append("file", selectedFile);
    formData.append("documentType", documentType);
    if (docTitle.trim()) formData.append("title", docTitle.trim());
    if (documentNumber.trim()) {
      formData.append("documentNumber", documentNumber.trim());
    }
    if (expiryDate) formData.append("expiryDate", expiryDate);

    const ok = await onUpload?.(formData);
    if (ok) {
      resetForm();
      setUploadOpen(false);
    }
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
            {doc.createdAt ? formatDate(doc.createdAt, { withTime: true }) : "—"}
          </span>
        ),
      },
    ],
    [],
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
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onFallbackDownload],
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
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
              onChange={handleFileChange}
              required
              className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-600 hover:file:bg-indigo-100 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-200 dark:file:bg-indigo-500/15 dark:file:text-indigo-300"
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
    </div>
  );
}
