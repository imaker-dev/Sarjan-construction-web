import { IconExternalLink, IconFileTypePdf, IconPhoto } from "@tabler/icons-react";

/**
 * Reusable inline image / PDF evidence preview gallery for wallet
 * expenses, vouchers, and transfer proofs.
 */
export default function EvidencePreviewList({
  documents = [],
  emptyText = "No evidence attached.",
  maxHeightClass = "max-h-72",
}) {
  const valid = Array.isArray(documents) ? documents.filter(Boolean) : [];
  if (valid.length === 0) {
    return (
      <p className="py-4 text-center text-xs text-slate-400">{emptyText}</p>
    );
  }

  return (
    <div className="space-y-3">
      {valid.map((doc) => {
        const isPdf =
          doc.contentType === "application/pdf" ||
          /\.pdf$/i.test(doc.originalFileName || "");
        const isImage =
          doc.contentType?.startsWith("image/") ||
          (!isPdf && Boolean(doc.url));
        const label = doc.originalFileName || (isPdf ? "Document (PDF)" : "Evidence Image");

        return (
          <div
            key={doc.documentId}
            className="overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/70 dark:border-slate-700/60 dark:bg-slate-900/40"
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 px-3 py-2 text-xs dark:border-slate-700/60">
              <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
                {isPdf ? (
                  <IconFileTypePdf size={15} className="shrink-0 text-rose-500" />
                ) : (
                  <IconPhoto size={15} className="shrink-0 text-primary-500" />
                )}
                <span className="truncate">{label}</span>
              </span>
              {doc.url && (
                <a
                  href={doc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-primary-600 hover:underline dark:text-primary-400"
                >
                  <span>Open Full Size</span>
                  <IconExternalLink size={12} />
                </a>
              )}
            </div>

            {doc.url ? (
              isPdf ? (
                <iframe
                  src={doc.url}
                  title={label}
                  className="h-72 w-full bg-white"
                />
              ) : isImage ? (
                <a
                  href={doc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Click to open full resolution"
                  className="flex items-center justify-center bg-white/70 p-2 dark:bg-slate-950/40"
                >
                  <img
                    src={doc.url}
                    alt={label}
                    className={`${maxHeightClass} w-auto rounded-lg object-contain`}
                  />
                </a>
              ) : null
            ) : (
              <p className="px-3 py-4 text-center text-[11px] text-slate-400">
                Preview URL unavailable.
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
