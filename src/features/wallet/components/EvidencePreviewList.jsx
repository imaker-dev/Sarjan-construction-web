import { MediaPreviewGallery } from "@components/ui/MediaPreview";

/**
 * Reusable inline image / PDF evidence preview gallery for wallet
 * expenses, vouchers, and transfer proofs.
 */
export default function EvidencePreviewList({
  documents = [],
  emptyText = "No evidence attached.",
  size = "lg",
}) {
  const valid = Array.isArray(documents) ? documents.filter((d) => Boolean(d?.url)) : [];
  if (valid.length === 0) {
    return (
      <p className="py-4 text-center text-xs text-slate-400">{emptyText}</p>
    );
  }

  return (
    <MediaPreviewGallery
      items={valid}
      size={size}
      columnsClass={valid.length === 1 ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"}
    />
  );
}
