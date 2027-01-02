import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { IconDownload, IconExternalLink, IconX } from "@tabler/icons-react";
import { MEDIA_PREVIEW_EVENT } from "@utils/mediaPreview.utils";

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|bmp|svg|avif)(\?|$)/i;
const PDF_EXT_RE = /\.pdf(\?|$)/i;
const VIDEO_EXT_RE = /\.(mp4|webm|ogg|mov)(\?|$)/i;

function resolveKind({ kind, contentType, name, url }) {
  if (kind) return kind;
  const mime = String(contentType || "").toLowerCase();
  if (mime.startsWith("image/")) return "image";
  if (mime === "application/pdf") return "pdf";
  if (mime.startsWith("video/")) return "video";
  const target = `${name || ""} ${url || ""}`;
  if (IMAGE_EXT_RE.test(target) || /\bphoto\b|\bimage\b|\bavatar\b/i.test(name || "")) {
    return "image";
  }
  if (PDF_EXT_RE.test(target)) return "pdf";
  if (VIDEO_EXT_RE.test(target)) return "video";
  // Signed media URLs often omit extensions/content-type; try <img> first and
  // gracefully fall back to PDF <iframe> on error.
  return "auto-image";
}

export default function GlobalMediaPreviewHost() {
  const [item, setItem] = useState(null);
  const [autoFallbackPdf, setAutoFallbackPdf] = useState(false);

  const handleClose = useCallback(() => {
    setAutoFallbackPdf(false);
    setItem((prev) => {
      if (prev?.revokeOnClose && prev?.url) {
        URL.revokeObjectURL(prev.url);
      }
      return null;
    });
  }, []);

  useEffect(() => {
    const onOpen = (e) => {
      const detail = e.detail;
      if (!detail?.url) return;
      e.preventDefault();
      setAutoFallbackPdf(false);
      setItem((prev) => {
        if (prev?.revokeOnClose && prev?.url && prev.url !== detail.url) {
          URL.revokeObjectURL(prev.url);
        }
        return {
          ...detail,
          resolvedKind: resolveKind(detail),
        };
      });
    };
    window.addEventListener(MEDIA_PREVIEW_EVENT, onOpen);
    return () => window.removeEventListener(MEDIA_PREVIEW_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (!item) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [item, handleClose]);

  if (!item || typeof document === "undefined") return null;

  const effectiveKind =
    item.resolvedKind === "auto-image"
      ? autoFallbackPdf
        ? "pdf"
        : "image"
      : item.resolvedKind;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/85 p-2 sm:p-4 backdrop-blur-sm"
      onClick={handleClose}
    >
      <div
        className="motion-popover-enter relative flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-700/80 bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-700/80 px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
          <span className="min-w-0 truncate text-xs font-medium text-slate-100 sm:text-sm">
            {item.name || "Preview"}
          </span>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <a
              href={item.url}
              download={item.name || "download"}
              aria-label="Download"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 px-2 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 sm:px-2.5"
            >
              <IconDownload size={14} />
              <span className="hidden sm:inline">Download</span>
            </a>
            <a
              href={item.url}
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
              onClick={handleClose}
              aria-label="Close preview"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <IconX size={18} />
            </button>
          </div>
        </div>

        <div
          className={`flex flex-1 items-center justify-center bg-slate-950/60 ${
            effectiveKind === "pdf"
              ? "h-[80dvh] w-full p-2 sm:p-3"
              : "max-h-[84dvh] w-full overflow-hidden p-2 sm:p-4"
          }`}
        >
          {effectiveKind === "image" && (
            <img
              src={item.url}
              alt={item.name || "Preview"}
              onError={() => {
                if (item.resolvedKind === "auto-image") setAutoFallbackPdf(true);
              }}
              className="block max-h-[80dvh] max-w-full w-auto h-auto rounded-lg object-contain"
            />
          )}
          {effectiveKind === "pdf" && (
            <iframe
              src={item.url}
              title={item.name || "PDF Preview"}
              className="h-full w-full rounded-lg bg-white"
            />
          )}
          {effectiveKind === "video" && (
            <video
              src={item.url}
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
