import { useEffect, useMemo, useState } from "react";
import { Download, ExternalLink, FileText, ImageIcon } from "lucide-react";
import safetyApi from "@store/api/safety.api";
import { downloadFile } from "@utils/download.utils";

export default function HazardEvidenceGallery({
  hazardId,
  documentIds = [],
  documentUrls = [],
  emptyText = "No evidence files attached.",
}) {
  const [loadedState, setLoadedState] = useState({ key: "", items: [] });

  const hasDirectUrls = Array.isArray(documentUrls) && documentUrls.length > 0;
  const idsKey =
    !hasDirectUrls && Array.isArray(documentIds) ? documentIds.join(",") : "";
  const requestKey = hazardId && idsKey ? `${hazardId}:${idsKey}` : "";

  useEffect(() => {
    const ids = idsKey ? idsKey.split(",").filter(Boolean) : [];
    if (!hazardId || ids.length === 0) {
      return undefined;
    }

    let cancelled = false;
    const createdUrls = [];

    Promise.all(
      ids.map(async (docId, idx) => {
        try {
          const res = await safetyApi.getHazardDocumentApi({
            id: hazardId,
            documentId: docId,
          });
          const blob = res.data;
          const mime = blob?.type || "";
          const url = URL.createObjectURL(blob);
          createdUrls.push(url);
          return {
            docId,
            label: `Evidence #${idx + 1}`,
            url,
            blob,
            isImage: mime.startsWith("image/"),
          };
        } catch {
          return {
            docId,
            label: `Evidence #${idx + 1}`,
            error: true,
          };
        }
      }),
    ).then((results) => {
      if (cancelled) {
        createdUrls.forEach((u) => URL.revokeObjectURL(u));
        return;
      }
      setLoadedState({ key: `${hazardId}:${idsKey}`, items: results });
    });

    return () => {
      cancelled = true;
      createdUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [hazardId, idsKey]);

  const directItems = useMemo(() => {
    if (!hasDirectUrls) return [];
    return documentUrls.map((url, idx) => ({
      docId: documentIds?.[idx] || `url-${idx}`,
      label: `Evidence #${idx + 1}`,
      url,
      isImage: true,
      isDirect: true,
    }));
  }, [hasDirectUrls, documentUrls, documentIds]);

  if (!hasDirectUrls && !documentIds?.length) {
    return (
      <p className="text-xs text-slate-400 dark:text-slate-500">{emptyText}</p>
    );
  }

  const loading =
    !hasDirectUrls && Boolean(requestKey) && loadedState.key !== requestKey;
  const items = hasDirectUrls
    ? directItems
    : loadedState.key === requestKey
      ? loadedState.items
      : [];

  if (loading) {
    return (
      <p className="text-xs text-slate-400 dark:text-slate-500">
        Loading evidence previews...
      </p>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {items.map((item) => (
        <div
          key={item.docId}
          className="group overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/70 dark:border-slate-700/60 dark:bg-slate-900/40"
        >
          {item.error ? (
            <div className="flex h-28 flex-col items-center justify-center gap-1 p-2 text-center text-[11px] text-rose-500">
              <ImageIcon className="h-5 w-5" />
              <span>Failed to load</span>
            </div>
          ) : item.isImage ? (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="block h-28 w-full overflow-hidden"
            >
              <img
                src={item.url}
                alt={item.label}
                className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
              />
            </a>
          ) : (
            <div className="flex h-28 flex-col items-center justify-center gap-1.5 p-2 text-slate-500 dark:text-slate-300">
              <FileText className="h-6 w-6" />
              <span className="text-[11px] font-medium">{item.label}</span>
            </div>
          )}

          {!item.error && (
            <div className="flex items-center justify-between border-t border-slate-200/70 px-2.5 py-1.5 text-[11px] dark:border-slate-700/60">
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline dark:text-indigo-400"
              >
                <ExternalLink className="h-3 w-3" />
                Open
              </a>
              {item.blob && (
                <button
                  type="button"
                  onClick={() =>
                    downloadFile({
                      data: item.blob,
                      fileName: `${item.label.toLowerCase().replace(/\s+/g, "-")}-${item.docId.slice(0, 8)}`,
                    })
                  }
                  className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  <Download className="h-3 w-3" />
                  Save
                </button>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
