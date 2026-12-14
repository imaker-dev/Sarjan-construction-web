import { useState } from "react";
import { AlertTriangle, BellRing } from "lucide-react";
import ModalBasic from "@components/ui/ModalBasic";
import StatusBadge from "@components/ui/StatusBadge";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import { formatText } from "@utils/text.utils";

export default function PendingOnboardingCard({
  pendingCount = 0,
  missingItems = [],
  siteOptions = [],
  loading = false,
  onSendReminder,
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [note, setNote] = useState("");
  const [siteId, setSiteId] = useState("");

  const items = Array.isArray(missingItems) ? missingItems : [];
  const count = Number(pendingCount ?? items.length);

  if (count <= 0 && items.length === 0) return null;

  const handleClose = () => {
    if (loading) return;
    setModalOpen(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(siteId ? { siteId } : {}),
    };
    const ok = await onSendReminder?.(payload);
    if (ok !== false) {
      setNote("");
      setSiteId("");
      setModalOpen(false);
    }
  };

  return (
    <>
      <section className="rounded-xl border border-amber-200/80 bg-white p-5 shadow-sm dark:border-amber-500/30 dark:bg-[#1C2536]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
              <AlertTriangle size={16} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                  Pending Onboarding Checklist
                </h3>
                <StatusBadge
                  label={`${count} pending`}
                  tone={count >= 3 ? "rose" : "amber"}
                  size="xs"
                />
              </div>
              <p className="text-xs text-slate-400 dark:text-slate-500">
                Missing items required to complete onboarding.
              </p>
            </div>
          </div>

          {onSendReminder && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
            >
              <BellRing size={14} />
              <span>Send Reminder to Site Engineer</span>
            </button>
          )}
        </div>

        {items.length > 0 && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <div
                key={item.key || item.label}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-700/60 dark:bg-slate-800/40"
              >
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  {item.label}
                </span>
                {item.category && (
                  <span className="shrink-0 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                    {formatText(item.category)}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <ModalBasic
        isOpen={modalOpen}
        onClose={handleClose}
        title="Send Reminder to Site Engineer"
        description="Notifies active Site Engineers via In-App Inbox and WebSocket about the pending onboarding items."
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {siteOptions.length > 0 && (
            <SelectField
              id="reminderSiteId"
              name="siteId"
              label="Target Site (Optional)"
              placeholder="All assigned sites"
              options={siteOptions}
              value={siteId}
              onChange={(e) => setSiteId(e.target.value)}
            />
          )}

          <TextareaField
            id="reminderNote"
            name="note"
            label="Note (Optional)"
            rows={3}
            placeholder="e.g. Please collect missing documents before tomorrow's shift."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700/60">
            <button
              type="button"
              onClick={handleClose}
              disabled={loading}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
            >
              <BellRing size={14} />
              <span>{loading ? "Sending..." : "Send Reminder"}</span>
            </button>
          </div>
        </form>
      </ModalBasic>
    </>
  );
}
