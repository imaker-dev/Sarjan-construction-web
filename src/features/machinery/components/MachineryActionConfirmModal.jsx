import { useState } from "react";
import ModalBasic from "@components/ui/ModalBasic";

const TONE_CLASSES = {
  danger:
    "btn bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-60 border-transparent",
  warning:
    "btn bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-60 border-transparent",
  primary: "btn btn-primary disabled:opacity-60",
};

function ConfirmForm({
  onClose,
  onConfirm,
  confirmLabel,
  cancelLabel,
  tone,
  requireReason,
  showReason,
  reasonLabel,
  reasonPlaceholder,
  reasonMinLength,
  reasonMaxLength,
  initialReason,
  loading,
}) {
  const [reason, setReason] = useState(initialReason);
  const [error, setError] = useState("");

  const shouldRenderReason = showReason || requireReason;
  const trimmedLength = reason.trim().length;
  const needsMore =
    requireReason && reasonMinLength > 0 && trimmedLength < reasonMinLength;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (needsMore) {
      setError(
        `Please enter at least ${reasonMinLength} characters (${trimmedLength}/${reasonMinLength}).`
      );
      return;
    }
    setError("");
    await onConfirm(reason.trim());
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
      {shouldRenderReason && (
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {reasonLabel}
              {requireReason && <span className="ml-0.5 text-rose-500">*</span>}
            </label>
            {reasonMinLength > 0 && (
              <span
                className={`text-[11px] tabular-nums ${
                  trimmedLength >= reasonMinLength || !requireReason
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                {trimmedLength}/{reasonMinLength} min
              </span>
            )}
          </div>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError("");
            }}
            maxLength={reasonMaxLength}
            placeholder={reasonPlaceholder}
            disabled={loading}
            className="form-textarea w-full"
            autoFocus
          />
          {error && (
            <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          className="btn btn-outline"
        >
          {cancelLabel}
        </button>
        <button
          type="submit"
          disabled={loading || needsMore}
          className={TONE_CLASSES[tone] || TONE_CLASSES.primary}
        >
          {loading ? "Processing..." : confirmLabel}
        </button>
      </div>
    </form>
  );
}

/**
 * Reusable confirmation modal for irreversible or audited Machinery actions.
 * Optionally collects a reason/notes string with live character counting.
 */
export default function MachineryActionConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title = "Confirm Action",
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "danger",
  requireReason = false,
  showReason = false,
  reasonLabel = "Reason",
  reasonPlaceholder = "Enter a brief reason for this change...",
  reasonMinLength = 5,
  reasonMaxLength = 1000,
  initialReason = "",
  loading = false,
}) {
  return (
    <ModalBasic
      isOpen={isOpen}
      onClose={loading ? () => {} : onClose}
      title={title}
      description={description}
      size="md"
    >
      {isOpen && (
        <ConfirmForm
          key={`${title}-${initialReason}`}
          onClose={onClose}
          onConfirm={onConfirm}
          confirmLabel={confirmLabel}
          cancelLabel={cancelLabel}
          tone={tone}
          requireReason={requireReason}
          showReason={showReason}
          reasonLabel={reasonLabel}
          reasonPlaceholder={reasonPlaceholder}
          reasonMinLength={reasonMinLength}
          reasonMaxLength={reasonMaxLength}
          initialReason={initialReason}
          loading={loading}
        />
      )}
    </ModalBasic>
  );
}
