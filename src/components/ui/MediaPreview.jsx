import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  IconDownload,
  IconExternalLink,
  IconFile,
  IconFileTypePdf,
  IconMaximize,
  IconPhotoOff,
  IconX,
} from "@tabler/icons-react";

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|bmp|svg|avif)(\?|$)/i;
const PDF_EXT_RE = /\.pdf(\?|$)/i;
const VIDEO_EXT_RE = /\.(mp4|webm|ogg|mov)(\?|$)/i;

function detectMediaKind(url = "", contentType = "", fileName = "") {
  const mime = String(contentType || "").toLowerCase();
  if (mime.startsWith("image/")) return "image";
  if (mime === "application/pdf") return "pdf";
  if (mime.startsWith("video/")) return "video";
  const target = `${fileName || ""} ${url || ""}`;
  if (IMAGE_EXT_RE.test(target)) return "image";
  if (PDF_EXT_RE.test(target)) return "pdf";
  if (VIDEO_EXT_RE.test(target)) return "video";
  return "file";
}

function getFileExtension(fileName = "", url = "") {
  const clean = String(fileName || url || "").split("?")[0];
  const dot = clean.lastIndexOf(".");
  if (dot === -1 || dot === clean.length - 1) return "";
  return clean.slice(dot + 1).toUpperCase().slice(0, 6);
}

const SIZE_CLASSES = {
  sm: "h-24",
  md: "h-36",
  lg: "h-48",
};

function MediaLightbox({ open, onClose, url, name, kind }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/85 p-2 sm:p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="motion-popover-enter relative flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-700/80 bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-700/80 px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
          <span className="min-w-0 truncate text-xs font-medium text-slate-100 sm:text-sm">
            {name}
          </span>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <a
              href={url}
              download={name}
              aria-label="Download"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 px-2 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 sm:px-2.5"
            >
              <IconDownload size={14} />
              <span className="hidden sm:inline">Download</span>
            </a>
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              aria-label="Open in new tab"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 px-2 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 sm:px-2.5"
            >
              <IconExternalLink size={14} />
              <span className="hidden sm:inline">Open</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <IconX size={18} />
            </button>
          </div>
        </div>

        <div
          className={`flex flex-1 items-center justify-center bg-slate-950/60 ${
            kind === "pdf"
              ? "h-[80dvh] w-full p-2 sm:p-3"
              : "max-h-[84dvh] w-full overflow-hidden p-2 sm:p-4"
          }`}
        >
          {kind === "image" && (
            <img
              src={url}
              alt={name}
              className="block max-h-[80dvh] max-w-full w-auto h-auto rounded-lg object-contain"
            />
          )}
          {kind === "pdf" && (
            <iframe
              src={url}
              title={name}
              className="h-full w-full rounded-lg bg-white"
            />
          )}
          {kind === "video" && (
            <video
              src={url}
              controls
              className="max-h-[80dvh] max-w-full rounded-lg object-contain"
            />
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

/**
 * Reusable inline preview card for images, PDFs, videos, and generic files.
 * Displays an inline preview by default and opens a full-resolution lightbox on click.
 */
export default function MediaPreview({
  url,
  fileName,
  originalFileName,
  contentType,
  label,
  size = "md",
  inlinePdf = true,
  className = "",
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  if (!url) return null;

  const displayName = label || originalFileName || fileName || "Attachment";
  const kind = detectMediaKind(url, contentType, originalFileName || fileName);
  const ext = getFileExtension(originalFileName || fileName, url);
  const heightCls = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  return (
    <>
      <div
        className={`group relative flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700/60 dark:bg-slate-800/40 ${className}`}
      >
        <div
          className={`relative w-full overflow-hidden bg-slate-100 dark:bg-slate-900/60 ${heightCls}`}
        >
          {kind === "image" && !imgFailed ? (
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="block h-full w-full cursor-zoom-in focus:outline-none"
              title={`Preview ${displayName}`}
            >
              <img
                src={url}
                alt={displayName}
                loading="lazy"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
              />
            </button>
          ) : kind === "pdf" && inlinePdf ? (
            <div className="relative h-full w-full">
              <iframe
                src={`${url}#toolbar=0&navpanes=0&scrollbar=0`}
                title={displayName}
                className="h-full w-full border-0 bg-white pointer-events-none"
              />
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                className="absolute inset-0 flex items-end justify-end bg-transparent p-1.5 transition-colors hover:bg-slate-900/15"
                title={`Expand ${displayName}`}
              >
                <span className="inline-flex items-center gap-1 rounded bg-slate-900/80 px-1.5 py-0.5 text-[10px] font-medium text-white shadow">
                  <IconMaximize size={11} />
                  PDF
                </span>
              </button>
            </div>
          ) : kind === "video" ? (
            <video
              src={url}
              controls
              preload="metadata"
              className="h-full w-full object-cover"
            />
          ) : (
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-slate-400 hover:text-indigo-500"
            >
              {kind === "image" && imgFailed ? (
                <>
                  <IconPhotoOff size={24} />
                  <span className="text-[11px]">Preview unavailable</span>
                </>
              ) : kind === "pdf" ? (
                <>
                  <IconFileTypePdf size={28} className="text-rose-500" />
                  <span className="text-[11px] font-medium">PDF Document</span>
                </>
              ) : (
                <>
                  <IconFile size={26} />
                  <span className="text-[11px] font-medium">{ext || "FILE"}</span>
                </>
              )}
            </a>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs">
          <span
            className="min-w-0 truncate font-medium text-slate-700 dark:text-slate-200"
            title={displayName}
          >
            {displayName}
          </span>
          <div className="flex shrink-0 items-center gap-1">
            {(kind === "image" || kind === "pdf" || kind === "video") && !imgFailed && (
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label={`Expand ${displayName}`}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-700/60 dark:hover:text-indigo-400"
              >
                <IconMaximize size={13} />
              </button>
            )}
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              aria-label={`Open ${displayName}`}
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-700/60 dark:hover:text-indigo-400"
            >
              <IconExternalLink size={13} />
            </a>
          </div>
        </div>
      </div>

      <MediaLightbox
        open={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        url={url}
        name={displayName}
        kind={kind}
      />
    </>
  );
}

/**
 * Responsive grid of inline MediaPreview cards.
 */
export function MediaPreviewGallery({
  items = [],
  size = "sm",
  columnsClass = "grid-cols-2 sm:grid-cols-3",
  className = "",
}) {
  const valid = (items || []).filter((item) => Boolean(item?.url));
  if (valid.length === 0) return null;

  return (
    <div className={`grid gap-2.5 ${columnsClass} ${className}`}>
      {valid.map((item, idx) => (
        <MediaPreview
          key={item.key || item.documentId || `${item.url}-${idx}`}
          url={item.url}
          fileName={item.fileName}
          originalFileName={item.originalFileName}
          contentType={item.contentType}
          label={item.label}
          size={size}
        />
      ))}
    </div>
  );
}
