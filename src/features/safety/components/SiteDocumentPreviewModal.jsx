import { useEffect, useState } from "react";
import { Download, ExternalLink, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import ModalBasic from "@components/ui/ModalBasic";
import siteApi from "@store/api/site.api";
import { extractApiError } from "@utils/error.handlers";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";

function getDocDateKey(doc) {
  if (!doc?.createdAt) return "";
  try {
    return new Date(doc.createdAt).toLocaleDateString("en-CA", {
      timeZone: "Asia/Kolkata",
    });
  } catch {
    return String(doc.createdAt).slice(0, 10);
  }
}

export default function SiteDocumentPreviewModal({
  isOpen,
  onClose,
  siteId,
  docRef, // { linkId, dateStr, employeeName, siteDocumentCount }
}) {
  const [loadingList, setLoadingList] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [documents, setDocuments] = useState([]);
  const [activeLinkId, setActiveLinkId] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [mimeType, setMimeType] = useState("");
  const [fileName, setFileName] = useState("");

  const initialLinkId = docRef?.linkId;
  const targetDate = docRef?.dateStr || "";

  // 1. Load metadata list & collect all documents uploaded by the same user on that date
  useEffect(() => {
    if (!isOpen || !siteId || !initialLinkId) return;
    let active = true;

    const loadList = async () => {
      setLoadingList(true);
      setDocuments([]);
      setActiveLinkId(initialLinkId);
      try {
        const res = await siteApi.getSiteDocumentsApi(siteId);
        if (!active) return;
        const payload = res?.data?.data ?? res?.data;
        const items = Array.isArray(payload)
          ? payload
          : Array.isArray(payload?.items)
            ? payload.items
            : [];

        const clicked = items.find((item) => item.id === initialLinkId);
        if (!clicked) {
          setDocuments([{ id: initialLinkId }]);
          return;
        }

        const principalId = clicked.attachedByPrincipalId;
        const clickedDate = targetDate || getDocDateKey(clicked);

        const sameDayDocs = items
          .filter((item) => {
            if (item.id === initialLinkId) return true;
            const sameUser =
              principalId && item.attachedByPrincipalId === principalId;
            const sameDate = clickedDate && getDocDateKey(item) === clickedDate;
            return sameUser && sameDate;
          })
          .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

        setDocuments(sameDayDocs.length > 0 ? sameDayDocs : [clicked]);
      } catch (err) {
        if (active) {
          toast.error(extractApiError(err, "Failed to load site documents"));
          setDocuments([{ id: initialLinkId }]);
        }
      } finally {
        if (active) setLoadingList(false);
      }
    };

    loadList();
    return () => {
      active = false;
    };
  }, [isOpen, siteId, initialLinkId, targetDate]);

  // 2. Load inline preview blob whenever the active document changes
  useEffect(() => {
    if (!isOpen || !siteId || !activeLinkId) return;
    let active = true;
    let createdUrl = "";

    const loadPreview = async () => {
      setLoadingPreview(true);
      setPreviewUrl("");
      setMimeType("");
      setFileName("");

      try {
        const res = await siteApi.downloadSiteDocumentApi({
          id: siteId,
          linkId: activeLinkId,
          disposition: "inline",
        });
        if (!active) return;

        const blob = res.data;
        const contentType =
          blob?.type || res.headers?.["content-type"] || "application/octet-stream";
        const disposition = res.headers?.["content-disposition"] || "";
        const match = /filename="?([^";]+)"?/i.exec(disposition);

        createdUrl = window.URL.createObjectURL(blob);
        setPreviewUrl(createdUrl);
        setMimeType(contentType);
        setFileName(match?.[1] || "");
      } catch (err) {
        if (active) {
          toast.error(extractApiError(err, "Failed to load document preview"));
        }
      } finally {
        if (active) setLoadingPreview(false);
      }
    };

    loadPreview();

    return () => {
      active = false;
      if (createdUrl) {
        window.URL.revokeObjectURL(createdUrl);
      }
    };
  }, [isOpen, siteId, activeLinkId]);

  const activeDoc = documents.find((d) => d.id === activeLinkId) || documents[0];
  const title =
    activeDoc?.title ||
    activeDoc?.fileName ||
    activeDoc?.originalName ||
    fileName ||
    "Uploaded Site Document";
  const resolvedName =
    fileName ||
    activeDoc?.fileName ||
    activeDoc?.originalName ||
    `document-${activeLinkId?.slice(0, 8) || "file"}`;
  const isImage = mimeType.startsWith("image/");
  const isPdf = mimeType === "application/pdf";

  const handleDownload = () => {
    if (!previewUrl) return;
    const link = document.createElement("a");
    link.href = previewUrl;
    link.download = resolvedName;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <ModalBasic
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      description={
        [
          docRef?.employeeName ? `Uploaded by ${docRef.employeeName}` : null,
          docRef?.dateStr ? formatDate(docRef.dateStr) : null,
          documents.length > 1 ? `${documents.length} files` : null,
          activeDoc?.documentType ? formatText(activeDoc.documentType) : null,
        ]
          .filter(Boolean)
          .join(" • ") || undefined
      }
      size="lg"
    >
      <div className="space-y-4 p-5">
        {/* Document switcher when multiple documents were uploaded on this day */}
        {documents.length > 1 && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              All Documents ({documents.length})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {documents.map((doc, idx) => {
                const isActive = doc.id === activeLinkId;
                const label =
                  doc.title ||
                  doc.fileName ||
                  doc.originalName ||
                  `Document ${idx + 1}`;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => setActiveLinkId(doc.id)}
                    className={`inline-flex max-w-[220px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      isActive
                        ? "border-primary-500 bg-primary-50 text-primary-700 dark:border-primary-400 dark:bg-primary-500/15 dark:text-primary-300"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700/60"
                    }`}
                  >
                    <FileText size={13} className="shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {loadingList || loadingPreview ? (
          <div className="flex items-center justify-center py-14 text-xs text-slate-500 dark:text-slate-400">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary-500" />
            Loading document preview...
          </div>
        ) : !previewUrl ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 py-12 text-center dark:border-slate-700/60 dark:bg-slate-900/40">
            <FileText size={24} className="mb-2 text-slate-400" />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Preview unavailable for this document.
            </p>
          </div>
        ) : (
          <>
            {isImage && (
              <div className="flex max-h-[65vh] items-center justify-center overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-700/60 dark:bg-slate-900/40">
                <img
                  src={previewUrl}
                  alt={title}
                  className="max-h-[60vh] w-auto rounded-lg object-contain"
                />
              </div>
            )}

            {isPdf && (
              <iframe
                src={previewUrl}
                title={title}
                className="h-[65vh] w-full rounded-xl border border-slate-200 bg-white dark:border-slate-700/60"
              />
            )}

            {!isImage && !isPdf && (
              <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 py-12 text-center dark:border-slate-700/60 dark:bg-slate-900/40">
                <FileText size={28} className="mb-2 text-primary-500" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  {resolvedName}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Inline preview is not available for {mimeType || "this file type"}.
                  Download to view it.
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-700/60">
              <span className="truncate text-xs text-slate-500 dark:text-slate-400">
                {resolvedName}
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={previewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
                >
                  <ExternalLink size={14} />
                  Open
                </a>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
                >
                  <Download size={14} />
                  Download
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </ModalBasic>
  );
}
