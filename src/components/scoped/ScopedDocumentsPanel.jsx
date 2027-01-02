import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useFormik } from "formik";
import * as Yup from "yup";
import {
  IconDownload,
  IconEdit,
  IconEye,
  IconFileText,
  IconLink,
  IconUpload,
} from "@tabler/icons-react";
import { toast } from "sonner";
import DataTable from "@components/ui/DataTable";
import ModalBasic from "@components/ui/ModalBasic";
import RefreshButton from "@components/ui/RefreshButton";
import StatusBadge from "@components/ui/StatusBadge";
import DragDropUploader from "@components/fields/DragDropUploader";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { getScopeHandler } from "./scope.config";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";
import { openMediaPreview } from "@utils/mediaPreview.utils";

const DOCUMENT_TYPE_OPTIONS = [
  { value: "MASTER_PLAN", label: "Master Plan" },
  { value: "LAYOUT_PLAN", label: "Layout Plan" },
  { value: "DRAWING", label: "Drawing" },
  { value: "BOQ", label: "BOQ" },
  { value: "CONTRACT", label: "Contract" },
  { value: "WORK_ORDER", label: "Work Order" },
  { value: "LAND_RECORD", label: "Land Record" },
  { value: "SURVEY", label: "Survey" },
  { value: "GEOTECH_REPORT", label: "Geotech Report" },
  { value: "APPROVAL_LETTER", label: "Approval Letter" },
  { value: "HANDOVER_RECORD", label: "Handover Record" },
  { value: "SITE_PHOTO", label: "Site Photo" },
  { value: "SAFETY_PLAN", label: "Safety Plan" },
  { value: "OTHER", label: "Other" },
];

const DISCIPLINE_OPTIONS = [
  { value: "ARCHITECTURAL", label: "Architectural" },
  { value: "STRUCTURAL", label: "Structural" },
  { value: "CIVIL", label: "Civil" },
  { value: "MEP", label: "MEP" },
  { value: "ELECTRICAL", label: "Electrical" },
  { value: "PLUMBING", label: "Plumbing" },
  { value: "HVAC", label: "HVAC" },
  { value: "FIRE_SAFETY", label: "Fire Safety" },
  { value: "SURVEY", label: "Survey" },
  { value: "GEOTECHNICAL", label: "Geotechnical" },
  { value: "OTHER", label: "Other" },
];

const LINK_STATUS_OPTIONS = [
  { value: "DRAFT", label: "Draft" },
  { value: "ISSUED", label: "Issued" },
  { value: "FOR_CONSTRUCTION", label: "For Construction" },
  { value: "SUPERSEDED", label: "Superseded" },
  { value: "VOID", label: "Void" },
];

const LINK_STATUS_TONES = {
  FOR_CONSTRUCTION: "emerald",
  ISSUED: "indigo",
  DRAFT: "slate",
  SUPERSEDED: "amber",
  VOID: "rose",
};

const toDateInput = (val) => {
  if (!val) return "";
  return String(val).slice(0, 10);
};

const parseFilenameFromDisposition = (header, fallback) => {
  if (header) {
    const utfMatch = /filename\*=UTF-8''([^;]+)/i.exec(header);
    if (utfMatch?.[1]) return decodeURIComponent(utfMatch[1]);
    const match = /filename="?([^";]+)"?/i.exec(header);
    if (match?.[1]) return match[1];
  }
  return fallback || "document";
};

const extractBlobError = async (err, fallbackMessage) => {
  const data = err?.response?.data;
  if (data instanceof Blob) {
    try {
      const text = await data.text();
      const parsed = JSON.parse(text);
      return parsed?.error?.message || parsed?.message || fallbackMessage;
    } catch {
      return fallbackMessage;
    }
  }
  return err?.response?.data?.error?.message || err?.message || fallbackMessage;
};

export default function ScopedDocumentsPanel({
  scopeType,
  scopeId,
  canUpload = false,
  canLink = false,
}) {
  const dispatch = useDispatch();
  const handler = getScopeHandler(scopeType);
  const scopeState = useSelector((state) => state[handler.sliceKey]);
  const documents = scopeState[handler.docsKey];
  const isLoadingDocuments = scopeState[handler.docsLoadingKey];
  const isMutating = scopeState[handler.mutatingKey];

  // modalMode: null | "upload" | "link" | "edit"
  const [modalMode, setModalMode] = useState(null);
  const [editingDoc, setEditingDoc] = useState(null);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [downloadingId, setDownloadingId] = useState(null);

  const loadDocs = useCallback(() => {
    if (!scopeId) return;
    dispatch(handler.fetchDocs({ [handler.idKey]: scopeId }));
  }, [dispatch, handler, scopeId]);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  const closeModal = () => {
    setModalMode(null);
    setEditingDoc(null);
    setSelectedFiles([]);
    formik.resetForm();
  };

  const formik = useFormik({
    initialValues: {
      documentId: "",
      title: "",
      documentType: "OTHER",
      documentNumber: "",
      discipline: "",
      revision: "",
      issueDate: "",
      linkStatus: "ISSUED",
    },
    validationSchema: Yup.object({
      documentId: Yup.string().when([], {
        is: () => modalMode === "link",
        then: (s) =>
          s
            .trim()
            .uuid("Enter a valid Document UUID")
            .required("Document ID is required"),
        otherwise: (s) => s.notRequired(),
      }),
      title: Yup.string().when([], {
        is: () => modalMode === "upload",
        then: (s) => s.trim().max(200, "Max 200 characters"),
        otherwise: (s) =>
          s
            .trim()
            .min(1, "Title is required")
            .max(200, "Max 200 characters")
            .required("Title is required"),
      }),
      documentType: Yup.string().required("Document type is required"),
      documentNumber: Yup.string().trim().max(80, "Max 80 characters"),
      revision: Yup.string().trim().max(20, "Max 20 characters"),
    }),
    onSubmit: async (values) => {
      try {
        if (modalMode === "upload") {
          if (!selectedFiles.length) return;
          const formData = new FormData();
          formData.append("file", selectedFiles[0]);
          if (values.title.trim()) formData.append("title", values.title.trim());
          if (values.documentType) formData.append("documentType", values.documentType);
          if (values.documentNumber.trim()) {
            formData.append("documentNumber", values.documentNumber.trim());
          }
          if (values.discipline) formData.append("discipline", values.discipline);
          if (values.revision.trim()) formData.append("revision", values.revision.trim());
          if (values.issueDate) formData.append("issueDate", values.issueDate);
          if (values.linkStatus) formData.append("linkStatus", values.linkStatus);

          await dispatch(
            handler.uploadDoc({ [handler.idKey]: scopeId, formData })
          ).unwrap();
        } else if (modalMode === "link") {
          const payload = {
            documentId: values.documentId.trim(),
            documentType: values.documentType || "OTHER",
            title: values.title.trim(),
            ...(values.documentNumber.trim() && {
              documentNumber: values.documentNumber.trim(),
            }),
            ...(values.discipline && { discipline: values.discipline }),
            ...(values.revision.trim() && { revision: values.revision.trim() }),
            ...(values.issueDate && { issueDate: values.issueDate }),
            ...(values.linkStatus && { linkStatus: values.linkStatus }),
          };
          await dispatch(
            handler.linkDoc({ [handler.idKey]: scopeId, values: payload })
          ).unwrap();
        } else if (modalMode === "edit" && editingDoc) {
          const payload = {
            title: values.title.trim(),
            documentType: values.documentType,
            documentNumber: values.documentNumber.trim() || null,
            discipline: values.discipline || null,
            revision: values.revision.trim() || null,
            issueDate: values.issueDate || null,
            linkStatus: values.linkStatus,
            expectedVersion: editingDoc.version ?? 0,
          };
          await dispatch(
            handler.updateDoc({
              [handler.idKey]: scopeId,
              linkId: editingDoc.id,
              values: payload,
            })
          ).unwrap();
        }

        closeModal();
        loadDocs();
      } catch {
        // Error toast handled in slice
      }
    },
  });

  const openUploadModal = () => {
    setEditingDoc(null);
    setSelectedFiles([]);
    formik.resetForm({
      values: {
        documentId: "",
        title: "",
        documentType: "OTHER",
        documentNumber: "",
        discipline: "",
        revision: "",
        issueDate: "",
        linkStatus: "ISSUED",
      },
    });
    setModalMode("upload");
  };

  const openLinkModal = () => {
    setEditingDoc(null);
    setSelectedFiles([]);
    formik.resetForm({
      values: {
        documentId: "",
        title: "",
        documentType: "OTHER",
        documentNumber: "",
        discipline: "",
        revision: "",
        issueDate: "",
        linkStatus: "ISSUED",
      },
    });
    setModalMode("link");
  };

  const openEditModal = useCallback((doc) => {
    setEditingDoc(doc);
    setSelectedFiles([]);
    formik.resetForm({
      values: {
        documentId: doc.documentId || "",
        title: doc.title || "",
        documentType: doc.documentType || "OTHER",
        documentNumber: doc.documentNumber || "",
        discipline: doc.discipline || "",
        revision: doc.revision || "",
        issueDate: toDateInput(doc.issueDate),
        linkStatus: doc.linkStatus || "ISSUED",
      },
    });
    setModalMode("edit");
  }, [formik]);

  const columns = useMemo(
    () => [
      {
        key: "title",
        header: "Document",
        render: (d) => (
          <div>
            <span className="font-semibold text-xs block text-slate-800 dark:text-slate-100">
              {d.title || d.name || "Untitled"}
            </span>
            <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-slate-400">
              <span className="font-mono">{formatText(d.documentType || "OTHER")}</span>
              {d.documentNumber && (
                <>
                  <span>•</span>
                  <span className="font-mono">{d.documentNumber}</span>
                </>
              )}
            </div>
          </div>
        ),
      },
      {
        key: "discipline",
        header: "Discipline & Rev",
        render: (d) => (
          <div className="text-xs">
            <span className="text-slate-700 dark:text-slate-200 block">
              {d.discipline ? formatText(d.discipline) : "—"}
            </span>
            {d.revision && (
              <span className="text-[11px] font-mono text-slate-400">
                Rev: {d.revision}
              </span>
            )}
          </div>
        ),
      },
      {
        key: "linkStatus",
        header: "Status",
        render: (d) => {
          const st = d.linkStatus || "ISSUED";
          return (
            <StatusBadge
              label={formatText(st)}
              tone={LINK_STATUS_TONES[st] || "slate"}
              size="xs"
            />
          );
        },
      },
      {
        key: "issueDate",
        header: "Issue / Linked",
        render: (d) => (
          <div className="text-xs">
            <span className="block text-slate-700 dark:text-slate-200">
              {d.issueDate ? formatDate(d.issueDate) : "—"}
            </span>
            <span className="text-[11px] text-slate-400">
              Linked {formatDate(d.createdAt)}
            </span>
          </div>
        ),
      },
    ],
    []
  );

  const handleStreamDocument = useCallback(
    async (doc, disposition) => {
      if (!scopeId || !doc?.id) return;
      setDownloadingId(doc.id);
      try {
        const res = await handler.downloadDocApi({
          id: scopeId,
          linkId: doc.id,
          disposition,
        });
        const blob = res.data;
        const contentDisposition = res.headers?.["content-disposition"] || "";

        const blobUrl = URL.createObjectURL(blob);
        if (disposition === "inline") {
          const fileName = parseFilenameFromDisposition(
            contentDisposition,
            doc.title || doc.fileName || "document"
          );
          openMediaPreview({
            url: blobUrl,
            name: fileName,
            contentType: blob?.type || doc.contentType || "",
            revokeOnClose: true,
          });
        } else {
          const fileName = parseFilenameFromDisposition(
            contentDisposition,
            doc.title || doc.fileName || "document"
          );
          const a = document.createElement("a");
          a.href = blobUrl;
          a.download = fileName;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
        }
      } catch (err) {
        const msg = await extractBlobError(err, "Failed to stream document");
        toast.error(msg);
      } finally {
        setDownloadingId(null);
      }
    },
    [handler, scopeId]
  );

  const actions = useMemo(() => {
    const list = [
      {
        label: "Preview",
        icon: IconEye,
        disabled: Boolean(downloadingId),
        onClick: (doc) => handleStreamDocument(doc, "inline"),
      },
      {
        label: "Download",
        icon: IconDownload,
        disabled: Boolean(downloadingId),
        onClick: (doc) => handleStreamDocument(doc, "attachment"),
      },
    ];
    if (canLink) {
      list.push({
        label: "Edit Metadata",
        icon: IconEdit,
        onClick: openEditModal,
      });
    }
    return list;
  }, [canLink, downloadingId, handleStreamDocument, openEditModal]);

  const modalTitle =
    modalMode === "upload"
      ? "Upload Register Document"
      : modalMode === "edit"
      ? "Edit Register Metadata"
      : "Link Existing Document";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {canUpload && (
          <button
            type="button"
            onClick={openUploadModal}
            className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
          >
            <IconUpload size={15} />
            <span>Upload Document</span>
          </button>
        )}
        {canLink && (
          <button
            type="button"
            onClick={openLinkModal}
            className="btn btn-outline btn-sm h-9 inline-flex items-center gap-1.5"
          >
            <IconLink size={15} />
            <span>Link Existing</span>
          </button>
        )}
        <RefreshButton
          onClick={loadDocs}
          loading={isLoadingDocuments}
          className="h-9 w-9 inline-flex items-center justify-center border border-slate-200 dark:border-slate-700/60"
        />
      </div>

      <DataTable
        columns={columns}
        data={documents}
        actions={actions}
        loading={isLoadingDocuments}
        empty={{
          icon: IconFileText,
          title: "No Documents",
          description: "No register documents are linked to this scope yet.",
        }}
      />

      <ModalBasic
        isOpen={Boolean(modalMode)}
        onClose={closeModal}
        title={modalTitle}
        size="md"
      >
        <form onSubmit={formik.handleSubmit} className="space-y-4 p-6">
          {modalMode === "upload" && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-200">
                File (PNG, JPEG, or PDF, max 10 MB) <span className="text-rose-500">*</span>
              </label>
              <DragDropUploader
                value={selectedFiles}
                onChange={(files) => setSelectedFiles(files)}
                multiple={false}
                accept="application/pdf,image/jpeg,image/png"
                maxFiles={1}
                maxSize={10 * 1024 * 1024}
                size="sm"
                disabled={isMutating}
              />
              {!selectedFiles.length && (
                <p className="mt-1 text-[11px] text-slate-400">
                  Uploaded files are auto-approved and linked to this register in one step.
                </p>
              )}
            </div>
          )}

          {modalMode === "link" && (
            <InputField
              id="documentId"
              name="documentId"
              label="Existing Document ID (UUID)"
              placeholder="e.g. a91b...-doc-uuid"
              required
              value={formik.values.documentId}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.documentId && formik.errors.documentId}
            />
          )}

          <InputField
            id="title"
            name="title"
            label="Title"
            placeholder={
              modalMode === "upload"
                ? "Defaults to filename if left blank"
                : "e.g. Tower B — second floor framing"
            }
            required={modalMode !== "upload"}
            value={formik.values.title}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched.title && formik.errors.title}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SelectField
              id="documentType"
              name="documentType"
              label="Document Type"
              required
              options={DOCUMENT_TYPE_OPTIONS}
              value={formik.values.documentType}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.documentType && formik.errors.documentType}
            />
            <SelectField
              id="discipline"
              name="discipline"
              label="Discipline"
              placeholder="Select discipline (optional)"
              options={DISCIPLINE_OPTIONS}
              value={formik.values.discipline}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              id="documentNumber"
              name="documentNumber"
              label="Document Number"
              placeholder="e.g. BOQ/2026/114"
              value={formik.values.documentNumber}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.documentNumber && formik.errors.documentNumber}
            />
            <InputField
              id="revision"
              name="revision"
              label="Revision"
              placeholder="e.g. R2"
              value={formik.values.revision}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.revision && formik.errors.revision}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              id="issueDate"
              name="issueDate"
              type="date"
              label="Issue Date"
              value={formik.values.issueDate}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
            />
            <SelectField
              id="linkStatus"
              name="linkStatus"
              label="Register Status"
              options={LINK_STATUS_OPTIONS}
              value={formik.values.linkStatus}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={closeModal}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={isMutating || (modalMode === "upload" && !selectedFiles.length)}
            >
              {isMutating
                ? "Saving..."
                : modalMode === "upload"
                ? "Upload & Link"
                : modalMode === "edit"
                ? "Save Changes"
                : "Link Document"}
            </button>
          </div>
        </form>
      </ModalBasic>
    </div>
  );
}
