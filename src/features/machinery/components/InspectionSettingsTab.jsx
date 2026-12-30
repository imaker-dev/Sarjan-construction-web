import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";

export default function InspectionSettingsTab({
  departments = [],
  settingsLoading,
  settingsSaving,
  settingsForm,
  setSettingsForm,
  settingsVersion,
  onSubmit,
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-700/60 dark:bg-slate-900">
      <div className="mb-5">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          Initial Receipt Inspection Routing
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Configure which department automatically receives auto-created Initial Receipt
          inspection tasks when a machine registration is accepted. Setting this resolves{" "}
          <span className="font-mono text-[11px]">INITIAL_RECEIPT_ROUTING_UNCONFIGURED</span>{" "}
          config gaps on future tasks.
        </p>
      </div>

      {settingsLoading ? (
        <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
          Loading settings...
        </div>
      ) : (
        <form onSubmit={onSubmit} className="max-w-xl space-y-4">
          <SelectField
            label="Initial Receipt Routing Mode"
            placeholder="Not configured (flags Config Gap)"
            options={[
              {
                value: "MACHINE_DEPARTMENT",
                label: "Machine's backing department",
              },
              {
                value: "CONFIGURED_DEPARTMENT",
                label: "Specific active department",
              },
            ]}
            value={settingsForm.initialReceiptRoutingMode}
            onChange={(e) =>
              setSettingsForm((p) => ({
                ...p,
                initialReceiptRoutingMode: e.target.value,
                ...(e.target.value !== "CONFIGURED_DEPARTMENT"
                  ? { initialReceiptDepartmentId: "" }
                  : {}),
              }))
            }
          />

          {settingsForm.initialReceiptRoutingMode === "CONFIGURED_DEPARTMENT" && (
            <SelectField
              label="Initial Receipt Department"
              required
              placeholder="Select active department"
              options={departments
                .filter((d) => !d.status || d.status === "ACTIVE")
                .map((d) => ({ value: d.id, label: d.name }))}
              value={settingsForm.initialReceiptDepartmentId}
              onChange={(e) =>
                setSettingsForm((p) => ({
                  ...p,
                  initialReceiptDepartmentId: e.target.value,
                }))
              }
            />
          )}

          <InputField
            type="datetime-local"
            label="Backstop Scan Boundary (Optional)"
            helperText="Only machines created at or after this time are recovered by the backstop scan. Leave blank to disable."
            value={settingsForm.initialReceiptScanSince}
            onChange={(e) =>
              setSettingsForm((p) => ({
                ...p,
                initialReceiptScanSince: e.target.value,
              }))
            }
          />

          <div className="flex items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={
                settingsSaving ||
                (settingsForm.initialReceiptRoutingMode === "CONFIGURED_DEPARTMENT" &&
                  !settingsForm.initialReceiptDepartmentId)
              }
              className="btn btn-primary btn-sm"
            >
              {settingsSaving ? "Saving..." : "Save Routing Settings"}
            </button>
            {settingsVersion !== undefined && (
              <span className="text-[11px] text-slate-400">Version {settingsVersion}</span>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
