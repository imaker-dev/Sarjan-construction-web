const EVENT_NAME = "sarjan:media-preview";

/**
 * Opens the app-wide in-app Media Preview modal (supports images, PDFs, videos).
 * Falls back to opening a new tab if the host is not mounted.
 */
export function openMediaPreview({
  url,
  name = "Preview",
  contentType = "",
  kind = "",
  revokeOnClose = false,
}) {
  if (!url) return false;
  if (typeof window === "undefined") return false;

  const event = new CustomEvent(EVENT_NAME, {
    cancelable: true,
    detail: { url, name, contentType, kind, revokeOnClose },
  });
  const unhandled = window.dispatchEvent(event);
  if (unhandled) {
    window.open(url, "_blank", "noopener,noreferrer");
    if (revokeOnClose) {
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    }
  }
  return true;
}

/**
 * Opens a PDF Blob / ArrayBuffer in the app-wide PDF Preview Modal
 * (with embedded preview, Download, and Open in New Tab actions).
 */
export function openPdfPreview(blobData, fileName = "document.pdf") {
  if (!blobData) return false;
  const blob =
    blobData instanceof Blob && blobData.type === "application/pdf"
      ? blobData
      : new Blob([blobData], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  return openMediaPreview({
    url,
    name: fileName,
    contentType: "application/pdf",
    kind: "pdf",
    revokeOnClose: true,
  });
}

export const MEDIA_PREVIEW_EVENT = EVENT_NAME;
