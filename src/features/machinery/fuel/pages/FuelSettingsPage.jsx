import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "sonner";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import PermissionLock from "@components/ui/PermissionLock";
import RefreshButton from "@components/ui/RefreshButton";
import { InputField } from "@components/fields/InputField";
import { fetchFuelSettings } from "@store/slices/machineryFuel.slice";
import machineryFuelApi from "@store/api/machineryFuel.api";
import useAccess from "@hooks/useAccess";
import { PERMISSIONS } from "@constants/permissions";
import { extractApiError } from "@utils/error.handlers";
import { FUEL_ERROR_HINTS, newIdemKey } from "../fuel.constants";

export default function FuelSettingsPage() {
  const dispatch = useDispatch();
  const { can, isCompanyAdmin, user } = useAccess();
  const canManage =
    (isCompanyAdmin || Boolean(user?.isCompanyScoped)) &&
    can({ permissions: [PERMISSIONS.MACHINERY.FUEL_MANAGE] });

  const { settings, isLoadingSettings, settingsError } = useSelector((s) => s.machineryFuel);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState(null);

  const form = draft ?? {
    directIssueEnabled: Boolean(settings?.directIssueEnabled),
    totalizerToleranceLitres:
      settings?.totalizerToleranceLitres != null ? String(settings.totalizerToleranceLitres) : "",
    adjustmentAutoApproveBelowLitres:
      settings?.adjustmentAutoApproveBelowLitres != null
        ? String(settings.adjustmentAutoApproveBelowLitres)
        : "",
    lowStockEmailEnabled: Boolean(settings?.lowStockEmailEnabled),
    consumptionHourFallbackEnabled: Boolean(settings?.consumptionHourFallbackEnabled),
    ackWaiverEnabled: Boolean(settings?.ackWaiverEnabled),
  };

  const setForm = (updater) =>
    setDraft((prev) => updater(prev ?? form));

  const loadSettings = useCallback(() => {
    setDraft(null);
    dispatch(fetchFuelSettings());
  }, [dispatch]);

  useEffect(() => {
    dispatch(fetchFuelSettings());
  }, [dispatch]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      await machineryFuelApi.updateSettingsApi({
        directIssueEnabled: form.directIssueEnabled,
        totalizerToleranceLitres:
          form.totalizerToleranceLitres === "" ? null : Number(form.totalizerToleranceLitres),
        adjustmentAutoApproveBelowLitres:
          form.adjustmentAutoApproveBelowLitres === ""
            ? null
            : Number(form.adjustmentAutoApproveBelowLitres),
        lowStockEmailEnabled: form.lowStockEmailEnabled,
        consumptionHourFallbackEnabled: form.consumptionHourFallbackEnabled,
        ackWaiverEnabled: form.ackWaiverEnabled,
        expectedVersion: settings.version ?? 0,
        idempotencyKey: newIdemKey("fuel-settings"),
      });
      toast.success("Fuel settings updated.");
      loadSettings();
    } catch (err) {
      const code = err?.response?.data?.error?.code;
      toast.error(FUEL_ERROR_HINTS[code] || extractApiError(err, "Failed to update fuel settings"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeaderBanner
        title="Fuel & Diesel Settings"
        description="Company-wide diesel policies. Changes require the non-inheritable RULES_CONFIGURE department operation."
      />

      {settingsError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {settingsError}
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="max-w-2xl space-y-5 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-700/60 dark:bg-[#1C2536]"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-white">
            Policy Controls
          </h3>
          <RefreshButton onClick={loadSettings} loading={isLoadingSettings} />
        </div>

        <div className="space-y-3 text-sm">
          {[
            {
              key: "directIssueEnabled",
              title: "Allow Direct Issues (Without Fuel Request)",
              desc: "When off, all site storage dispensing must reference an approved fuel request.",
            },
            {
              key: "ackWaiverEnabled",
              title: "Allow Witnessed Acknowledgement Waivers",
              desc: "Permits machinery staff holding RECEIPT_CONFIRM to record WAIVED with a substantive note.",
            },
            {
              key: "lowStockEmailEnabled",
              title: "Send Low-Stock Email Alerts",
              desc: "Delivers email reminders for open low-stock episodes alongside in-app alerts.",
            },
            {
              key: "consumptionHourFallbackEnabled",
              title: "Allow Consumption Hour Fallback",
              desc: "Permits fallback hour calculation when primary meter evidence is unavailable.",
            },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-start justify-between gap-4 rounded-lg border border-slate-100 p-3 dark:border-slate-700/60"
            >
              <div>
                <span className="block font-medium text-slate-800 dark:text-slate-100">
                  {item.title}
                </span>
                <span className="block text-xs text-slate-500 dark:text-slate-400">
                  {item.desc}
                </span>
              </div>
              <input
                type="checkbox"
                checked={form[item.key]}
                disabled={!canManage}
                onChange={(e) => setForm((f) => ({ ...f, [item.key]: e.target.checked }))}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
            </label>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InputField
            id="set-tol"
            label="Totalizer Tolerance (L)"
            type="number"
            min="0"
            step="0.001"
            placeholder="Blank = exact match"
            value={form.totalizerToleranceLitres}
            disabled={!canManage}
            onChange={(e) =>
              setForm((f) => ({ ...f, totalizerToleranceLitres: e.target.value }))
            }
          />
          <InputField
            id="set-auto"
            label="Adjustment Auto-Approve Below (L)"
            type="number"
            min="0"
            step="0.001"
            placeholder="Blank = disabled"
            value={form.adjustmentAutoApproveBelowLitres}
            disabled={!canManage}
            onChange={(e) =>
              setForm((f) => ({ ...f, adjustmentAutoApproveBelowLitres: e.target.value }))
            }
          />
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-700/60">
          <PermissionLock
            allowed={canManage}
            permission={PERMISSIONS.MACHINERY.FUEL_MANAGE}
            reason="Company-wide Fuel Settings can only be modified by Company Admin / Owner."
          >
            <button type="submit" disabled={saving || !settings} className="btn btn-primary btn-sm">
              {saving ? "Saving..." : "Save Settings"}
            </button>
          </PermissionLock>
        </div>
      </form>
    </div>
  );
}
