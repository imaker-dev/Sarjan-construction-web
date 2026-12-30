import { useCallback, useEffect, useState } from "react";
import {
  IconClipboardCheck,
  IconClock,
  IconDeviceFloppy,
  IconInfoCircle,
  IconSettings,
} from "@tabler/icons-react";
import { toast } from "sonner";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import RefreshButton from "@components/ui/RefreshButton";
import StatusBadge from "@components/ui/StatusBadge";
import PermissionLock from "@components/ui/PermissionLock";
import { InputField } from "@components/fields/InputField";
import machineryBookingApi from "@store/api/machineryBooking.api";
import useAccess from "@hooks/useAccess";
import { PERMISSIONS } from "@constants/permissions";
import { formatDate } from "@utils/date.utils";
import { formatBookingErrorMessage, hasMachineryOperation } from "../booking.constants";

const DEFAULT_FORM = {
  version: 0,
  workEvidenceRequired: false,
  workEvidenceEnabledAt: null,
  bufferBeforeMinutes: 0,
  bufferAfterMinutes: 0,
  handoverGraceMinutes: 30,
  maxRequestHorizonDays: 90,
  autoNoShowEnabled: false,
  noShowGraceMinutes: 60,
  autoExpireEnabled: false,
  requestExpireAfterHours: 72,
};

export default function MachineryBookingSettingsPage() {
  const { user } = useAccess();
  const canConfigure =
    Boolean(user?.isCompanyScoped) ||
    hasMachineryOperation(user, "MACHINERY_BOOKING_RULES_CONFIGURE");

  const [form, setForm] = useState(DEFAULT_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await machineryBookingApi.getBookingSettingsApi();
      const data = res.data?.data ?? res.data ?? {};
      setForm({
        version: Number(data.version ?? 0),
        workEvidenceRequired: Boolean(data.workEvidenceRequired),
        workEvidenceEnabledAt: data.workEvidenceEnabledAt ?? null,
        bufferBeforeMinutes: Number(data.bufferBeforeMinutes ?? 0),
        bufferAfterMinutes: Number(data.bufferAfterMinutes ?? 0),
        handoverGraceMinutes: Number(data.handoverGraceMinutes ?? 30),
        maxRequestHorizonDays: Number(data.maxRequestHorizonDays ?? 90),
        autoNoShowEnabled: Boolean(data.autoNoShowEnabled),
        noShowGraceMinutes: Number(data.noShowGraceMinutes ?? 60),
        autoExpireEnabled: Boolean(data.autoExpireEnabled),
        requestExpireAfterHours: Number(data.requestExpireAfterHours ?? 72),
      });
      setDirty(false);
    } catch (err) {
      setError(formatBookingErrorMessage(err, "Failed to load booking settings."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(() => {
      loadSettings();
    });
  }, [loadSettings]);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const handleSave = async (e) => {
    e?.preventDefault?.();
    if (!canConfigure || saving) return;

    setSaving(true);
    setError("");
    try {
      const payload = {
        expectedVersion: form.version,
        workEvidenceRequired: Boolean(form.workEvidenceRequired),
        bufferBeforeMinutes: Number(form.bufferBeforeMinutes || 0),
        bufferAfterMinutes: Number(form.bufferAfterMinutes || 0),
        handoverGraceMinutes: Number(form.handoverGraceMinutes || 0),
        maxRequestHorizonDays: Number(form.maxRequestHorizonDays || 1),
        autoNoShowEnabled: Boolean(form.autoNoShowEnabled),
        noShowGraceMinutes: Number(form.noShowGraceMinutes || 0),
        autoExpireEnabled: Boolean(form.autoExpireEnabled),
        requestExpireAfterHours: Number(form.requestExpireAfterHours || 1),
      };

      const res = await machineryBookingApi.updateBookingSettingsApi(payload);
      const updated = res.data?.data ?? res.data ?? {};
      setForm((prev) => ({
        ...prev,
        version: Number(updated.version ?? prev.version + 1),
        workEvidenceRequired: Boolean(updated.workEvidenceRequired),
        workEvidenceEnabledAt: updated.workEvidenceEnabledAt ?? null,
        bufferBeforeMinutes: Number(updated.bufferBeforeMinutes ?? prev.bufferBeforeMinutes),
        bufferAfterMinutes: Number(updated.bufferAfterMinutes ?? prev.bufferAfterMinutes),
        handoverGraceMinutes: Number(updated.handoverGraceMinutes ?? prev.handoverGraceMinutes),
        maxRequestHorizonDays: Number(updated.maxRequestHorizonDays ?? prev.maxRequestHorizonDays),
        autoNoShowEnabled: Boolean(updated.autoNoShowEnabled),
        noShowGraceMinutes: Number(updated.noShowGraceMinutes ?? prev.noShowGraceMinutes),
        autoExpireEnabled: Boolean(updated.autoExpireEnabled),
        requestExpireAfterHours: Number(
          updated.requestExpireAfterHours ?? prev.requestExpireAfterHours
        ),
      }));
      setDirty(false);
      toast.success("Booking settings saved.");
    } catch (err) {
      const msg = formatBookingErrorMessage(err, "Failed to save booking settings.");
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 pb-8">
      <PageHeaderBanner
        title="Booking Settings"
        description="Configure work evidence rollout (Pre-Work & Completion Reports) and machinery booking rules."
      />

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          <div className="h-36 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60" />
          <div className="h-48 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60" />
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-5">
          {/* Work Evidence Rollout Card */}
          <section className="rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-500/15 dark:text-primary-300">
                  <IconClipboardCheck size={20} />
                </span>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[15px] font-semibold text-slate-900 dark:text-white">
                      Work Evidence (Pre-Work & Completion Reports)
                    </h2>
                    <StatusBadge
                      label={form.workEvidenceRequired ? "Enabled" : "Disabled"}
                      tone={form.workEvidenceRequired ? "emerald" : "slate"}
                      size="xs"
                    />
                  </div>
                  <p className="max-w-2xl text-xs text-slate-500 dark:text-slate-400">
                    When enabled, all newly accepted machinery bookings pin the work-evidence policy
                    (<code className="font-mono">workReportRequired: true</code>), unlocking Pre-Work
                    and Completion Report submissions.
                  </p>
                </div>
              </div>

              <PermissionLock
                allowed={canConfigure}
                permission={PERMISSIONS.MACHINERY.REQUEST_PORTAL}
                reason="Requires MACHINERY_BOOKING_RULES_CONFIGURE operation."
              >
                <div className="flex items-center gap-2.5 pt-1">
                  <div className="form-switch">
                    <input
                      id="workEvidenceRequired"
                      type="checkbox"
                      className="sr-only"
                      checked={form.workEvidenceRequired}
                      onChange={(e) => updateField("workEvidenceRequired", e.target.checked)}
                    />
                    <label htmlFor="workEvidenceRequired">
                      <span aria-hidden="true" />
                      <span className="sr-only">Toggle Work Evidence Required</span>
                    </label>
                  </div>
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {form.workEvidenceRequired ? "Required" : "Optional"}
                  </span>
                </div>
              </PermissionLock>
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-600 dark:bg-slate-800/35 dark:text-slate-300">
              <IconInfoCircle size={15} className="shrink-0 text-primary-500" />
              <span>
                Forward-only rollout: turning this on never alters pre-existing bookings.
                {form.workEvidenceEnabledAt
                  ? ` Currently enabled since ${formatDate(form.workEvidenceEnabledAt)}.`
                  : ""}
              </span>
              <span className="ml-auto font-mono text-[11px] text-slate-400 tabular-nums">
                Version: {form.version}
              </span>
            </div>
          </section>

          {/* Scheduling Buffers & Grace Periods */}
          <section className="rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-4">
            <div className="flex items-center gap-2">
              <IconClock size={18} className="text-primary-500" />
              <h2 className="text-[15px] font-semibold text-slate-900 dark:text-white">
                Scheduling Buffers & Grace Windows
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <InputField
                id="bufferBeforeMinutes"
                label="Buffer Before (mins)"
                type="number"
                value={form.bufferBeforeMinutes}
                disabled={!canConfigure}
                onChange={(e) => updateField("bufferBeforeMinutes", e.target.value)}
              />
              <InputField
                id="bufferAfterMinutes"
                label="Buffer After (mins)"
                type="number"
                value={form.bufferAfterMinutes}
                disabled={!canConfigure}
                onChange={(e) => updateField("bufferAfterMinutes", e.target.value)}
              />
              <InputField
                id="handoverGraceMinutes"
                label="Handover Grace (mins)"
                type="number"
                value={form.handoverGraceMinutes}
                disabled={!canConfigure}
                onChange={(e) => updateField("handoverGraceMinutes", e.target.value)}
              />
              <InputField
                id="maxRequestHorizonDays"
                label="Max Request Horizon (days)"
                type="number"
                value={form.maxRequestHorizonDays}
                disabled={!canConfigure}
                onChange={(e) => updateField("maxRequestHorizonDays", e.target.value)}
              />
            </div>
          </section>

          {/* Automation Rules */}
          <section className="rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-4">
            <div className="flex items-center gap-2">
              <IconSettings size={18} className="text-primary-500" />
              <h2 className="text-[15px] font-semibold text-slate-900 dark:text-white">
                Auto-No-Show & Request Expiry
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50/70 p-4 dark:bg-slate-800/35">
                <div className="space-y-0.5">
                  <label
                    htmlFor="autoNoShowEnabled"
                    className="text-xs font-semibold text-slate-800 dark:text-slate-100"
                  >
                    Auto No-Show
                  </label>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Automatically mark bookings as no-show after grace period.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-24">
                    <InputField
                      id="noShowGraceMinutes"
                      label="Grace (m)"
                      type="number"
                      value={form.noShowGraceMinutes}
                      disabled={!canConfigure}
                      onChange={(e) => updateField("noShowGraceMinutes", e.target.value)}
                    />
                  </div>
                  <div className="form-switch mt-4">
                    <input
                      id="autoNoShowEnabled"
                      type="checkbox"
                      className="sr-only"
                      disabled={!canConfigure}
                      checked={form.autoNoShowEnabled}
                      onChange={(e) => updateField("autoNoShowEnabled", e.target.checked)}
                    />
                    <label htmlFor="autoNoShowEnabled">
                      <span aria-hidden="true" />
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50/70 p-4 dark:bg-slate-800/35">
                <div className="space-y-0.5">
                  <label
                    htmlFor="autoExpireEnabled"
                    className="text-xs font-semibold text-slate-800 dark:text-slate-100"
                  >
                    Auto Expire Requests
                  </label>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Automatically expire unreviewed requests after cutoff hours.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-24">
                    <InputField
                      id="requestExpireAfterHours"
                      label="Hours"
                      type="number"
                      value={form.requestExpireAfterHours}
                      disabled={!canConfigure}
                      onChange={(e) => updateField("requestExpireAfterHours", e.target.value)}
                    />
                  </div>
                  <div className="form-switch mt-4">
                    <input
                      id="autoExpireEnabled"
                      type="checkbox"
                      className="sr-only"
                      disabled={!canConfigure}
                      checked={form.autoExpireEnabled}
                      onChange={(e) => updateField("autoExpireEnabled", e.target.checked)}
                    />
                    <label htmlFor="autoExpireEnabled">
                      <span aria-hidden="true" />
                    </label>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Sticky Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <RefreshButton onClick={loadSettings} loading={loading} />
            <div className="flex items-center gap-2">
              {dirty && (
                <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                  Unsaved changes
                </span>
              )}
              <PermissionLock
                allowed={canConfigure}
                permission={PERMISSIONS.MACHINERY.REQUEST_PORTAL}
                reason="Requires MACHINERY_BOOKING_RULES_CONFIGURE operation."
              >
                <button
                  type="submit"
                  disabled={saving || !dirty}
                  className="btn btn-primary btn-sm inline-flex h-9 items-center gap-1.5"
                >
                  <IconDeviceFloppy size={15} />
                  <span>{saving ? "Saving..." : "Save Settings"}</span>
                </button>
              </PermissionLock>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
