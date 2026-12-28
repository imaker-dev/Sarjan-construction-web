import { useEffect, useMemo, useState, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import {
  FileText,
  Files,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Download,
  Upload,
} from "lucide-react";
import { toast } from "sonner";

import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import DataTable from "@components/ui/DataTable";
import ModalAction from "@components/ui/ModalAction";
import ModalBasic from "@components/ui/ModalBasic";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import DragDropUploader from "@components/fields/DragDropUploader";

import {
  downloadEmployeeDocument,
  getEmployeeDocuments,
  verifyEmployeeDocument,
} from "@store/slices/employee.slice";
import employeeApi from "@store/api/employee.api";
import useAccess from "@hooks/useAccess";
import { PERMISSIONS } from "@constants/permissions";
import { ROLES } from "@constants/roles";
import { ROUTES } from "@constants/routes";
import { useQueryParams } from "@hooks/useQueryParams";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";
import { handleResponse } from "@utils/async.utils";
import { downloadFile } from "@utils/download.utils";
import { extractApiError } from "@utils/error.handlers";

const DOCUMENT_TYPE_OPTIONS = [
  { value: "OPERATOR_LICENSE", label: "Operator License" },
  { value: "TRADE_CERTIFICATE", label: "Trade / Training Certificate" },
  { value: "DRIVING_LICENSE", label: "Driving License" },
  { value: "FITNESS_CERTIFICATE", label: "Fitness Certificate" },
  { value: "AADHAAR", label: "Aadhaar Card" },
  { value: "PAN", label: "PAN Card" },
  { value: "VOTER_ID", label: "Voter ID" },
  { value: "PASSPORT", label: "Passport" },
  { value: "ACADEMIC_CERTIFICATE", label: "Academic Certificate" },
  { value: "POLICE_VERIFICATION", label: "Police Verification" },
  { value: "EMPLOYMENT_CONTRACT", label: "Employment Contract" },
  { value: "BANK_DETAILS", label: "Bank Details" },
  { value: "PHOTO", label: "Photo" },
  { value: "OTHER", label: "Other" },
];

const EMPTY_UPLOAD_FORM = {
  documentType: "OPERATOR_LICENSE",
  title: "",
  documentNumber: "",
  issuingAuthority: "",
  issueDate: "",
  expiryDate: "",
  files: [],
};

// --------------------------------------------------
// Helpers
// --------------------------------------------------

const Muted = ({ children }) => (
  <span className="text-slate-400 dark:text-slate-500">{children}</span>
);

const getVerificationStyle = (status) => {
  const styles = {
    VERIFIED:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400",
    PENDING:
      "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400",
    REJECTED: "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400",
  };

  return (
    styles[status] ||
    "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
  );
};

// --------------------------------------------------
// Employee Documents Page
// --------------------------------------------------

const EmployeeDocumentsPage = () => {
  const dispatch = useDispatch();
  const { get } = useQueryParams();
  const { user, can, assignments = [] } = useAccess();

  const employeeId = get("employeeId");
  const isSelf = Boolean(user?.employeeId && employeeId && user.employeeId === employeeId);
  const isCompanyManager =
    can({ roles: [ROLES.PLATFORM_ADMIN, ROLES.COMPANY_OWNER, ROLES.HO_ADMIN] }) ||
    (can({ permissions: [PERMISSIONS.EMPLOYEE.MANAGE] }) &&
      assignments.some((a) => a.scopeType === "COMPANY" && a.roleKey !== "EMPLOYEE"));
  const canUpload =
    isSelf || isCompanyManager || can({ permissions: [PERMISSIONS.EMPLOYEE.MANAGE] });

  const {
    isLoadingEmployeeDocuments,
    employeeDocuments,
    isVerifyingEmployeeDocument,
  } = useSelector((state) => state.employee);

  // --------------------------------------------------
  // Modal States
  // --------------------------------------------------

  const [verificationModal, setVerificationModal] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadForm, setUploadForm] = useState(EMPTY_UPLOAD_FORM);
  const [uploading, setUploading] = useState(false);
  const [showNextStepHint, setShowNextStepHint] = useState(false);

  // --------------------------------------------------
  // Fetch Documents
  // --------------------------------------------------

  useEffect(() => {
    if (!employeeId) return;

    dispatch(getEmployeeDocuments(employeeId));
  }, [dispatch, employeeId]);

  // --------------------------------------------------
  // Table Data
  // --------------------------------------------------

  const rows = useMemo(
    () => (Array.isArray(employeeDocuments) ? employeeDocuments : []),
    [employeeDocuments],
  );

  // --------------------------------------------------
  // Verification Actions
  // --------------------------------------------------

  const handleOpenVerification = useCallback((doc, status) => {
    setVerificationModal({ doc, status });
    setRejectionReason("");
  }, []);

  const handleCloseVerification = useCallback(() => {
    if (isVerifyingEmployeeDocument) return;

    setVerificationModal(null);
    setRejectionReason("");
  }, [isVerifyingEmployeeDocument]);

  const handleSubmitVerification = async () => {
    if (!verificationModal) return;

    const { doc, status } = verificationModal;

    if (status === "REJECTED" && !rejectionReason.trim()) return;

    try {
      await dispatch(
        verifyEmployeeDocument({
          id: employeeId,
          docId: doc.id,
          values: {
            status,
            expectedVersion: doc.version ?? 0,
            ...(status === "REJECTED" && {
              rejectionReason: rejectionReason.trim(),
            }),
          },
        }),
      ).unwrap();

      setVerificationModal(null);
      setRejectionReason("");
      if (status === "VERIFIED") setShowNextStepHint(true);
    } catch {
      // Error notification is handled by Redux.
    }
  };

  const downloadDocument = useCallback(
    async (doc) => {
      await handleResponse(
        dispatch(downloadEmployeeDocument({ employeeId, docId: doc.id })),
        (res) => {
          downloadFile({ data: res.payload, fileName: doc.title });
        },
      );
    },
    [dispatch, employeeId],
  );
  // --------------------------------------------------
  // Table Columns
  // --------------------------------------------------

  const columns = useMemo(
    () => [
      {
        key: "title",
        header: "Document",
        render: (doc) => (
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
              <FileText size={18} strokeWidth={1.7} />
            </div>

            <div className="min-w-0 leading-tight">
              <div className="max-w-[280px] truncate text-[13.5px] font-medium text-slate-800 dark:text-slate-100">
                {doc.title || doc.document?.originalFileName || "Untitled"}
              </div>

              <div className="mt-1 text-[12px] text-slate-400 dark:text-slate-500">
                {formatText(doc.documentType)}
              </div>
            </div>
          </div>
        ),
      },
      {
        key: "documentNumber",
        header: "Document Number",
        render: (doc) =>
          doc.documentNumber ? (
            <span className="text-[13px] text-slate-600 dark:text-slate-300">
              {doc.documentNumber}
            </span>
          ) : (
            <Muted>Not provided</Muted>
          ),
      },
      {
        key: "issuingAuthority",
        header: "Issuing Authority",
        render: (doc) =>
          doc.issuingAuthority ? (
            <span className="text-[13px] text-slate-600 dark:text-slate-300">
              {doc.issuingAuthority}
            </span>
          ) : (
            <Muted>—</Muted>
          ),
      },
      {
        key: "createdAt",
        header: "Uploaded",
        className: "whitespace-nowrap",
        render: (doc) => formatDate(doc.createdAt),
      },
      {
        key: "verificationStatus",
        header: "Verification",
        render: (doc) => (
          <div className="flex flex-col items-start gap-1">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex rounded-md px-2.5 py-1 text-[11px] font-semibold ${getVerificationStyle(doc.verificationStatus)}`}
              >
                {formatText(doc.verificationStatus)}
              </span>

              {doc.verificationStatus === "REJECTED" && doc.rejectionReason && (
                <span
                  title={doc.rejectionReason}
                  className="max-w-[160px] truncate text-xs text-red-500"
                >
                  {doc.rejectionReason}
                </span>
              )}
            </div>

            {["VERIFIED", "REJECTED"].includes(doc.verificationStatus) && (
              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                {doc.verifiedAt ? formatDate(doc.verifiedAt) : "—"}
                {" · "}
                {doc.verifiedBy?.loginId || "Unknown"}
              </span>
            )}
          </div>
        ),
      },
    ],
    [],
  );

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!employeeId || !uploadForm.files.length) {
      toast.error("Please choose a file to upload");
      return;
    }
    setUploading(true);
    try {
      const file = uploadForm.files[0];
      const formData = new FormData();
      formData.append("file", file);
      formData.append("documentType", uploadForm.documentType);
      formData.append("title", uploadForm.title.trim() || file.name);
      if (uploadForm.documentNumber.trim()) {
        formData.append("documentNumber", uploadForm.documentNumber.trim());
      }
      if (uploadForm.issuingAuthority.trim()) {
        formData.append("issuingAuthority", uploadForm.issuingAuthority.trim());
      }
      if (uploadForm.issueDate) formData.append("issueDate", uploadForm.issueDate);
      if (uploadForm.expiryDate) formData.append("expiryDate", uploadForm.expiryDate);

      await employeeApi.uploadEmployeeDocumentApi({ id: employeeId, formData });
      toast.success("Document uploaded successfully");
      setUploadOpen(false);
      setUploadForm(EMPTY_UPLOAD_FORM);
      setShowNextStepHint(true);
      dispatch(getEmployeeDocuments(employeeId));
    } catch (err) {
      toast.error(extractApiError(err, "Failed to upload document"));
    } finally {
      setUploading(false);
    }
  };

  // --------------------------------------------------
  // Table Actions
  // --------------------------------------------------

  const actions = useMemo(
    () => [
      {
        label: "Download",
        icon: Download,
        onClick: (doc) => downloadDocument(doc),
      },
      {
        label: "Verify",
        icon: CheckCircle2,
        onClick: (doc) => handleOpenVerification(doc, "VERIFIED"),
        hidden: (doc) => !isCompanyManager || doc.verificationStatus !== "PENDING",
      },
      {
        label: "Reject",
        icon: XCircle,
        onClick: (doc) => handleOpenVerification(doc, "REJECTED"),
        danger: true,
        hidden: (doc) => !isCompanyManager || doc.verificationStatus !== "PENDING",
      },
    ],
    [downloadDocument, handleOpenVerification, isCompanyManager],
  );

  // --------------------------------------------------
  // Render
  // --------------------------------------------------

  return (
    <div className="space-y-5">
      <PageHeaderBanner title="Employee Documents" />

      {showNextStepHint && employeeId && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
          <span>
            <strong>Next step:</strong> Once verified by HR/Admin, link this certificate to the inspector&apos;s competency rule.
          </span>
          <Link
            to={`${ROUTES.MACHINERY.COMPETENCY_CLEARANCE}?employeeId=${employeeId}`}
            className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300"
          >
            Go to Competency & Clearance →
          </Link>
        </div>
      )}

      <DataTable
        title="Uploaded Documents"
        columns={columns}
        data={rows}
        actions={actions}
        headerActions={
          canUpload && employeeId
            ? [
                {
                  label: "Upload Document",
                  icon: Upload,
                  onClick: () => {
                    setUploadForm(EMPTY_UPLOAD_FORM);
                    setUploadOpen(true);
                  },
                },
              ]
            : []
        }
        loading={isLoadingEmployeeDocuments}
        empty={{
          icon: Files,
          title: "No documents found",
          description: "Upload a license or certificate for this employee to get started.",
        }}
      />

      {/* Upload Document on Behalf Modal */}
      <ModalBasic
        isOpen={uploadOpen}
        onClose={() => !uploading && setUploadOpen(false)}
        title="Upload Employee Document"
        size="md"
      >
        <form onSubmit={handleUploadSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SelectField
              label="Document Type"
              required
              value={uploadForm.documentType}
              onChange={(e) =>
                setUploadForm((p) => ({ ...p, documentType: e.target.value }))
              }
              options={DOCUMENT_TYPE_OPTIONS}
            />
            <InputField
              label="Title"
              required
              placeholder="e.g. Tower Crane Inspector Certificate"
              value={uploadForm.title}
              onChange={(e) =>
                setUploadForm((p) => ({ ...p, title: e.target.value }))
              }
            />
            <InputField
              label="Document Number"
              placeholder="Optional"
              value={uploadForm.documentNumber}
              onChange={(e) =>
                setUploadForm((p) => ({ ...p, documentNumber: e.target.value }))
              }
            />
            <InputField
              label="Issuing Authority"
              placeholder="Optional"
              value={uploadForm.issuingAuthority}
              onChange={(e) =>
                setUploadForm((p) => ({ ...p, issuingAuthority: e.target.value }))
              }
            />
            <InputField
              type="date"
              label="Issue Date"
              value={uploadForm.issueDate}
              onChange={(e) =>
                setUploadForm((p) => ({ ...p, issueDate: e.target.value }))
              }
            />
            <InputField
              type="date"
              label="Expiry Date"
              value={uploadForm.expiryDate}
              onChange={(e) =>
                setUploadForm((p) => ({ ...p, expiryDate: e.target.value }))
              }
            />
          </div>

          <DragDropUploader
            files={uploadForm.files}
            onFilesChange={(files) =>
              setUploadForm((p) => ({ ...p, files }))
            }
            maxFiles={1}
            accept=".pdf,image/jpeg,image/png,image/webp"
          />

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
              disabled={uploading}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || !uploadForm.files.length}
              className="btn btn-primary btn-sm"
            >
              {uploading ? "Uploading..." : "Upload Document"}
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Document Verification / Rejection Modal */}
      <ModalAction
        id="employee-document-verification"
        isOpen={!!verificationModal}
        onClose={handleCloseVerification}
        onSubmit={handleSubmitVerification}
        title={
          verificationModal?.status === "VERIFIED"
            ? "Verify Document"
            : "Reject Document"
        }
        desc={
          verificationModal?.status === "VERIFIED"
            ? "Are you sure you want to verify this employee document?"
            : "Please provide a reason for rejecting this employee document."
        }
        icon={verificationModal?.status === "VERIFIED" ? ShieldCheck : XCircle}
        theme={verificationModal?.status === "VERIFIED" ? "success" : "danger"}
        submitText={
          verificationModal?.status === "VERIFIED"
            ? "Verify Document"
            : "Reject Document"
        }
        loadingText={
          verificationModal?.status === "VERIFIED"
            ? "Verifying..."
            : "Rejecting..."
        }
        loading={isVerifyingEmployeeDocument}
        submitDisabled={
          !verificationModal ||
          (verificationModal.status === "REJECTED" && !rejectionReason.trim())
        }
        cancelText="Cancel"
      >
        {/* Document Details */}
        <div className="rounded-xl border border-border bg-muted/30 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-background text-muted-foreground">
              <FileText size={20} />
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                {verificationModal?.doc?.title}
              </p>

              <p className="mt-1 text-xs text-muted-foreground">
                {formatText(verificationModal?.doc?.documentType)}
              </p>
            </div>
          </div>
        </div>

        {/* Rejection Reason */}
        {verificationModal?.status === "REJECTED" && (
          <div className="mt-4">
            <TextareaField
              label="Rejection Reason"
              name="rejectionReason"
              required
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Explain why this document is being rejected..."
              maxLength={1000}
              helperText={
                <div className="flex items-center justify-between gap-2">
                  <span>
                    Provide a clear reason so the employee can correct the
                    document.
                  </span>
                  <span className="shrink-0">
                    {rejectionReason.length}/1000
                  </span>
                </div>
              }
            />
          </div>
        )}

        {/* Verification Information */}
        {verificationModal?.status === "VERIFIED" && (
          <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
            Once verified, this document will be marked as verified in the
            employee's records.
          </p>
        )}
      </ModalAction>
    </div>
  );
};

export default EmployeeDocumentsPage;
