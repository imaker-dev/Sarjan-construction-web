import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Pencil,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import ModalBasic from "@components/ui/ModalBasic";
import StatusBadge from "@components/ui/StatusBadge";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import labourApi from "@store/api/labour.api";
import { formatDate } from "@utils/date.utils";
import { extractApiError } from "@utils/error.handlers";

const toDateInput = (val) => {
  if (!val) return "";
  return String(val).slice(0, 10);
};

function getFitnessState(eng) {
  if (!eng?.fitnessStatus) {
    return { label: "Pending", tone: "amber", ok: false };
  }
  if (eng.fitnessStatus === "UNFIT") {
    return { label: "Unfit", tone: "rose", ok: false };
  }
  if (eng.fitnessUntil) {
    const untilMs = new Date(`${toDateInput(eng.fitnessUntil)}T23:59:59Z`).getTime();
    if (!Number.isNaN(untilMs) && untilMs < Date.now()) {
      return {
        label: `Expired (${formatDate(eng.fitnessUntil)})`,
        tone: "rose",
        ok: false,
      };
    }
    return {
      label: `Fit until ${formatDate(eng.fitnessUntil)}`,
      tone: "emerald",
      ok: true,
    };
  }
  return { label: "Fit", tone: "emerald", ok: true };
}

export default function SiteAccessComplianceCard({
  employeeId,
  engagement,
  cardState,
  canEdit = false,
  onUpdated,
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    fitnessStatus: "",
    fitnessUntil: "",
    safetyInductionAt: "",
    ppeIssuedAt: "",
  });

  const openModal = () => {
    setForm({
      fitnessStatus: engagement?.fitnessStatus || "",
      fitnessUntil: toDateInput(engagement?.fitnessUntil),
      safetyInductionAt: toDateInput(engagement?.safetyInductionAt),
      ppeIssuedAt: toDateInput(engagement?.ppeIssuedAt),
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!employeeId || !engagement?.id) return;

    if (form.fitnessStatus === "FIT" && !form.fitnessUntil) {
      toast.error("Fitness valid-until date is required when status is FIT.");
      return;
    }

    const payload = {
      fitnessStatus: form.fitnessStatus || null,
      fitnessUntil:
        form.fitnessStatus === "FIT" ? form.fitnessUntil || null : null,
      safetyInductionAt: form.safetyInductionAt || null,
      ppeIssuedAt: form.ppeIssuedAt || null,
      expectedVersion: engagement.version ?? 0,
    };

    setSaving(true);
    try {
      await labourApi.updateEngagementComplianceApi({
        id: employeeId,
        engagementId: engagement.id,
        values: payload,
      });
      toast.success("Site access compliance updated.");
      setModalOpen(false);
      onUpdated?.();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to update compliance markers"));
    } finally {
      setSaving(false);
    }
  };

  const fitness = getFitnessState(engagement);
  const inductionOk = Boolean(engagement?.safetyInductionAt);
  const ppeOk = Boolean(engagement?.ppeIssuedAt);
  const cardOk = cardState?.status === "ACTIVE";

  const rows = [
    {
      label: "Safety induction",
      ok: inductionOk,
      badge: inductionOk
        ? `Done ${formatDate(engagement.safetyInductionAt)}`
        : "Pending",
      tone: inductionOk ? "emerald" : "amber",
    },
    {
      label: "Medical fitness",
      ok: fitness.ok,
      badge: fitness.label,
      tone: fitness.tone,
    },
    {
      label: "PPE compliance",
      ok: ppeOk,
      badge: ppeOk
        ? `Issued ${formatDate(engagement.ppeIssuedAt)}`
        : "Non-compliant",
      tone: ppeOk ? "emerald" : "amber",
    },
    {
      label: "Labour card",
      ok: cardOk,
      badge: cardState?.status ? cardState.status : "Not issued",
      tone: cardOk ? "emerald" : "amber",
    },
  ];

  return (
    <>
      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} className="text-indigo-500" />
            <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
              Site Access Compliance
            </h3>
          </div>
          {canEdit && engagement?.id && (
            <button
              type="button"
              onClick={openModal}
              className="btn btn-outline btn-xs inline-flex items-center gap-1"
            >
              <Pencil size={12} />
              Update
            </button>
          )}
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-700/50">
          {rows.map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between gap-3 py-2.5 text-xs"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                    row.ok
                      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                      : row.tone === "rose"
                        ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                        : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                  }`}
                >
                  {row.ok ? (
                    <CheckCircle2 size={14} />
                  ) : (
                    <AlertTriangle size={14} />
                  )}
                </span>
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  {row.label}
                </span>
              </div>
              <StatusBadge label={row.badge} tone={row.tone} size="xs" />
            </div>
          ))}
        </div>
      </section>

      <ModalBasic
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Update Site Access Compliance"
        description="Set or clear medical fitness, safety induction, and PPE issuance dates for the active engagement."
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <SelectField
            label="Medical Fitness Status"
            value={form.fitnessStatus}
            onChange={(e) => {
              const next = e.target.value;
              setForm((p) => ({
                ...p,
                fitnessStatus: next,
                ...(next !== "FIT" ? { fitnessUntil: "" } : {}),
              }));
            }}
            options={[
              { value: "", label: "Pending / Not set" },
              { value: "FIT", label: "FIT" },
              { value: "UNFIT", label: "UNFIT" },
            ]}
          />

          {form.fitnessStatus === "FIT" && (
            <InputField
              type="date"
              label="Fitness Valid Until"
              required
              value={form.fitnessUntil}
              onChange={(e) =>
                setForm((p) => ({ ...p, fitnessUntil: e.target.value }))
              }
            />
          )}

          <InputField
            type="date"
            label="Safety Induction Date"
            value={form.safetyInductionAt}
            onChange={(e) =>
              setForm((p) => ({ ...p, safetyInductionAt: e.target.value }))
            }
          />

          <InputField
            type="date"
            label="PPE Issued Date"
            value={form.ppeIssuedAt}
            onChange={(e) =>
              setForm((p) => ({ ...p, ppeIssuedAt: e.target.value }))
            }
          />

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700/60">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={saving}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn btn-primary btn-sm"
            >
              {saving ? "Saving..." : "Save Compliance"}
            </button>
          </div>
        </form>
      </ModalBasic>
    </>
  );
}
