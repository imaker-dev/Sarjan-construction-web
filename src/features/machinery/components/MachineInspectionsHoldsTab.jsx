import { useCallback, useEffect, useState } from "react";
import {
  IconAlertTriangle,
  IconCheck,
  IconLock,
  IconMapPin,
  IconPlus,
  IconRefresh,
  IconX,
} from "@tabler/icons-react";
import { toast } from "sonner";
import ModalBasic from "@components/ui/ModalBasic";
import StatusBadge from "@components/ui/StatusBadge";
import PermissionLock from "@components/ui/PermissionLock";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import MachineryActionConfirmModal from "./MachineryActionConfirmModal";
import useAccess from "@hooks/useAccess";
import { PERMISSIONS } from "@constants/permissions";
import machineryInspectionApi from "@store/api/machineryInspection.api";
import { extractApiError } from "@utils/error.handlers";
import { extractList } from "@utils/api.utils";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";

const makeIdempotencyKey = (prefix) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export default function MachineInspectionsHoldsTab({ machineId }) {
  const { can } = useAccess();
  const canManage = can({ permissions: [PERMISSIONS.MACHINERY.MACHINE_MANAGE] });
  const [loading, setLoading] = useState(true);
  const [loadErrors, setLoadErrors] = useState([]);
  const [readiness, setReadiness] = useState(null);
  const [damageReports, setDamageReports] = useState([]);
  const [holds, setHolds] = useState([]);
  const [placements, setPlacements] = useState([]);
  const [closePlacementTarget, setClosePlacementTarget] = useState(null);
  const [closingPlacement, setClosingPlacement] = useState(false);

  const [damageModal, setDamageModal] = useState(false);
  const [damageForm, setDamageForm] = useState({ severity: "MEDIUM", description: "" });

  const [holdModal, setHoldModal] = useState(false);
  const [holdForm, setHoldForm] = useState({ reason: "" });

  const [placeModal, setPlaceModal] = useState(false);
  const [placeForm, setPlaceForm] = useState({
    kind: "WORKSHOP",
    reason: "",
    locationDescription: "",
  });

  const loadAll = useCallback(async () => {
    if (!machineId) return;
    setLoading(true);
    setLoadErrors([]);
    try {
      const [rd, dmg, hld, plc] = await Promise.allSettled([
        machineryInspectionApi.getReadinessPreviewApi(machineId),
        machineryInspectionApi.listDamageReportsApi(machineId, { limit: 25 }),
        machineryInspectionApi.listHoldsApi(machineId, { limit: 25 }),
        machineryInspectionApi.listPlacementsApi(machineId, { limit: 25 }),
      ]);
      const errs = [];
      if (rd.status === "fulfilled") setReadiness(rd.value.data);
      else errs.push("readiness preview");
      if (dmg.status === "fulfilled") setDamageReports(extractList(dmg.value.data, "damageReports"));
      else errs.push("damage reports");
      if (hld.status === "fulfilled") setHolds(extractList(hld.value.data, "items"));
      else errs.push("holds");
      if (plc.status === "fulfilled") setPlacements(extractList(plc.value.data, "items"));
      else errs.push("placements");
      setLoadErrors(errs);
    } finally {
      setLoading(false);
    }
  }, [machineId]);

  useEffect(() => {
    if (!machineId) return undefined;
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadAll();
    });
    return () => {
      active = false;
    };
  }, [machineId, loadAll]);

  const handleReportDamage = async (e) => {
    e.preventDefault();
    const description = damageForm.description.trim();
    if (description.length < 5) {
      toast.error("Description must be at least 5 characters");
      return;
    }
    try {
      await machineryInspectionApi.createDamageReportApi({
        machineId,
        values: {
          severity: damageForm.severity,
          description,
          idempotencyKey: makeIdempotencyKey("dmg"),
        },
      });
      toast.success("Damage report recorded");
      setDamageModal(false);
      setDamageForm({ severity: "MEDIUM", description: "" });
      loadAll();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to record damage report"));
    }
  };

  const handlePlaceHold = async (e) => {
    e.preventDefault();
    const reason = holdForm.reason.trim();
    if (reason.length < 10) {
      toast.error("Reason must be at least 10 characters");
      return;
    }
    try {
      await machineryInspectionApi.createHoldApi({
        machineId,
        values: {
          reason,
          idempotencyKey: makeIdempotencyKey("hold"),
        },
      });
      toast.success("Hold placed on machine");
      setHoldModal(false);
      setHoldForm({ reason: "" });
      loadAll();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to place hold"));
    }
  };

  const handleOpenPlacement = async (e) => {
    e.preventDefault();
    const reason = placeForm.reason.trim();
    if (reason.length < 5) {
      toast.error("Reason must be at least 5 characters");
      return;
    }
    try {
      await machineryInspectionApi.createPlacementApi({
        machineId,
        values: {
          kind: placeForm.kind,
          reason,
          ...(placeForm.locationDescription.trim()
            ? { locationDescription: placeForm.locationDescription.trim() }
            : {}),
          idempotencyKey: makeIdempotencyKey("place"),
        },
      });
      toast.success("Placement recorded");
      setPlaceModal(false);
      setPlaceForm({ kind: "WORKSHOP", reason: "", locationDescription: "" });
      loadAll();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to record placement"));
    }
  };

  const confirmClosePlacement = async () => {
    if (!closePlacementTarget) return;
    setClosingPlacement(true);
    try {
      await machineryInspectionApi.closePlacementApi({
        placementId: closePlacementTarget.id,
        values: { expectedVersion: closePlacementTarget.version ?? 0 },
      });
      toast.success("Placement closed");
      setClosePlacementTarget(null);
      loadAll();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to close placement"));
    } finally {
      setClosingPlacement(false);
    }
  };

  return (
    <div className="space-y-6">
      {loadErrors.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300 flex items-center justify-between gap-2">
          <span>Could not load {loadErrors.join(", ")}. Some data may be missing or restricted.</span>
          <button type="button" onClick={loadAll} className="underline font-semibold shrink-0">
            Retry
          </button>
        </div>
      )}
      {/* Readiness Preview Banner */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {readiness?.state === "NO_KNOWN_BLOCKERS" ? (
            <IconCheck size={20} className="text-emerald-500" />
          ) : (
            <IconAlertTriangle size={20} className="text-amber-500" />
          )}
          <div>
            <h3 className="text-sm font-semibold">Operational Readiness</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {readiness?.state
                ? `${
                    readiness.state === "NO_KNOWN_BLOCKERS"
                      ? "Ready to operate"
                      : "Blocked — action needed"
                  }${
                    readiness.blockers?.length ? ` • ${readiness.blockers.length} blocker(s)` : ""
                  }${
                    readiness.advisories?.length ? ` • ${readiness.advisories.length} advisory(s)` : ""
                  }${
                    readiness.openCriticalDefects ? ` • ${readiness.openCriticalDefects} critical defect(s)` : ""
                  }`
                : loading
                ? "Checking readiness..."
                : "Calculated from inspections, holds, and safety clearance"}
            </p>
            {readiness?.blockers?.length > 0 && (
              <ul className="mt-1.5 space-y-0.5 text-[11px] text-rose-700 dark:text-rose-300">
                {readiness.blockers.map((b, i) => (
                  <li key={b.id || b.code || i}>
                    • {typeof b === "string" ? b : b.message || b.reason || formatText(b.code || b.type || "Blocker")}
                  </li>
                ))}
              </ul>
            )}
            {readiness?.advisories?.length > 0 && (
              <ul className="mt-1 space-y-0.5 text-[11px] text-amber-700 dark:text-amber-300">
                {readiness.advisories.map((a, i) => (
                  <li key={a.id || a.code || i}>
                    • Advisory: {typeof a === "string" ? a : a.message || a.reason || formatText(a.code || a.type || "Advisory")}
                  </li>
                ))}
              </ul>
            )}
            {readiness?.configurationGaps?.length > 0 && (
              <ul className="mt-1 space-y-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                {readiness.configurationGaps.map((g, i) => (
                  <li key={g.id || g.code || i}>
                    • Setup gap: {typeof g === "string" ? g : g.message || formatText(g.code || "Configuration missing")}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {readiness?.state && (
            <StatusBadge
              label={
                readiness.state === "NO_KNOWN_BLOCKERS"
                  ? "Ready for Work"
                  : formatText(readiness.state)
              }
              tone={readiness.state === "NO_KNOWN_BLOCKERS" ? "emerald" : "amber"}
              size="sm"
            />
          )}
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="btn btn-outline btn-xs inline-flex items-center gap-1"
          >
            <IconRefresh size={13} className={loading ? "animate-spin" : ""} />
            <span>Refresh</span>
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Holds */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[15px] font-semibold flex items-center gap-2">
              <IconLock size={16} className="text-rose-500" />
              <span>Holds ({holds.length})</span>
            </h3>
            <PermissionLock
              allowed={canManage}
              permission={PERMISSIONS.MACHINERY.MACHINE_MANAGE}
              reason="Requires permission to place holds on machines."
            >
              <button
                type="button"
                onClick={() => setHoldModal(true)}
                className="btn btn-outline btn-xs inline-flex items-center gap-1"
              >
                <IconPlus size={13} />
                <span>Place Hold</span>
              </button>
            </PermissionLock>
          </div>
          {loading && !holds.length ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">Loading holds...</p>
          ) : !holds.length ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">No holds recorded.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {holds.map((h) => (
                <div
                  key={h.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-700/60 p-3 flex justify-between gap-2"
                >
                  <div>
                    <span className="font-semibold block">{formatText(h.source || "SAFETY_HOLD")}</span>
                    <span className="text-slate-600 dark:text-slate-300">{h.reason}</span>
                    {h.createdAt && (
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        {formatDate(h.createdAt)}
                      </span>
                    )}
                  </div>
                  <StatusBadge
                    label={formatText(h.status || "ACTIVE")}
                    tone={h.status === "RELEASED" ? "emerald" : "rose"}
                    size="xs"
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Damage Reports */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[15px] font-semibold flex items-center gap-2">
              <IconAlertTriangle size={16} className="text-amber-500" />
              <span>Damage Reports ({damageReports.length})</span>
            </h3>
            <PermissionLock
              allowed={canManage}
              permission={PERMISSIONS.MACHINERY.MACHINE_MANAGE}
              reason="Requires permission to report machine damage."
            >
              <button
                type="button"
                onClick={() => setDamageModal(true)}
                className="btn btn-outline btn-xs inline-flex items-center gap-1"
              >
                <IconPlus size={13} />
                <span>Report Damage</span>
              </button>
            </PermissionLock>
          </div>
          {loading && !damageReports.length ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">Loading damage reports...</p>
          ) : !damageReports.length ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">No damage reports recorded.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {damageReports.map((d) => (
                <div
                  key={d.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-700/60 p-3 flex justify-between gap-2"
                >
                  <div>
                    <span className="font-semibold block">
                      {d.description || d.summary || "Damage Reported"}
                    </span>
                    <span className="text-[11px] text-slate-400">{formatDate(d.createdAt)}</span>
                  </div>
                  <StatusBadge
                    label={formatText(d.severity || "MEDIUM")}
                    tone={d.severity === "CRITICAL" ? "rose" : "amber"}
                    size="xs"
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Site Placements */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-[15px] font-semibold flex items-center gap-2">
            <IconMapPin size={16} className="text-indigo-500" />
            <span>Off-Site / Workshop Log ({placements.length})</span>
          </h3>
          <PermissionLock
            allowed={canManage}
            permission={PERMISSIONS.MACHINERY.MACHINE_MANAGE}
            reason="Requires permission to log off-site moves."
          >
            <button
              type="button"
              onClick={() => setPlaceModal(true)}
              className="btn btn-outline btn-xs inline-flex items-center gap-1"
            >
              <IconPlus size={13} />
              <span>Log Off-Site Move</span>
            </button>
          </PermissionLock>
        </div>
        {loading && !placements.length ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">Loading placements...</p>
        ) : !placements.length ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">No site placements recorded.</p>
        ) : (
          <div className="space-y-2 text-xs">
            {placements.map((p) => (
              <div
                key={p.id}
                className="rounded-lg border border-slate-200 dark:border-slate-700/60 p-3 flex items-center justify-between gap-3"
              >
                <div>
                  <span className="font-semibold block">
                    {formatText(p.kind || "PLACEMENT")}
                    {p.locationDescription ? ` — ${p.locationDescription}` : ""}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {p.reason ? `${p.reason} • ` : ""}
                    Started {formatDate(p.placedAt || p.startedAt || p.createdAt)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge
                    label={formatText(p.status || "ACTIVE")}
                    tone={p.status === "CLOSED" ? "slate" : "emerald"}
                    size="xs"
                  />
                  {p.status !== "CLOSED" && canManage && (
                    <button
                      type="button"
                      onClick={() => setClosePlacementTarget(p)}
                      className="btn btn-outline btn-xs text-rose-500 inline-flex items-center gap-1"
                    >
                      <IconX size={12} />
                      <span>Mark Returned to Site</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Modals */}
      <ModalBasic isOpen={holdModal} onClose={() => setHoldModal(false)} title="Place Safety Hold" size="sm">
        <form onSubmit={handlePlaceHold} className="p-6 space-y-4">
          <TextareaField
            label="Reason (min 10 characters)"
            helperText={`${holdForm.reason.trim().length}/10 characters minimum`}
            required
            rows={3}
            value={holdForm.reason}
            onChange={(e) => setHoldForm({ reason: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setHoldModal(false)} className="btn btn-outline btn-sm">
              Cancel
            </button>
            <button
              type="submit"
              disabled={holdForm.reason.trim().length < 10}
              className="btn btn-primary btn-sm"
            >
              Place Hold
            </button>
          </div>
        </form>
      </ModalBasic>

      <ModalBasic isOpen={damageModal} onClose={() => setDamageModal(false)} title="Report Machine Damage" size="sm">
        <form onSubmit={handleReportDamage} className="p-6 space-y-4">
          <SelectField
            label="Severity"
            options={[
              { value: "LOW", label: "Low" },
              { value: "MEDIUM", label: "Medium" },
              { value: "HIGH", label: "High" },
              { value: "CRITICAL", label: "Critical" },
            ]}
            value={damageForm.severity}
            onChange={(e) => setDamageForm((p) => ({ ...p, severity: e.target.value }))}
          />
          <TextareaField
            label="Description (min 5 characters)"
            helperText={`${damageForm.description.trim().length}/5 characters minimum`}
            required
            rows={3}
            value={damageForm.description}
            onChange={(e) => setDamageForm((p) => ({ ...p, description: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDamageModal(false)} className="btn btn-outline btn-sm">
              Cancel
            </button>
            <button
              type="submit"
              disabled={damageForm.description.trim().length < 5}
              className="btn btn-primary btn-sm"
            >
              Submit Damage Report
            </button>
          </div>
        </form>
      </ModalBasic>

      <ModalBasic isOpen={placeModal} onClose={() => setPlaceModal(false)} title="Log Off-Site / Workshop Move" size="sm">
        <form onSubmit={handleOpenPlacement} className="p-6 space-y-4">
          <SelectField
            label="Location Type"
            required
            options={[
              { value: "WORKSHOP", label: "Workshop" },
              { value: "GARAGE", label: "Garage" },
              { value: "OFFSITE", label: "Offsite" },
            ]}
            value={placeForm.kind}
            onChange={(e) => setPlaceForm((p) => ({ ...p, kind: e.target.value }))}
          />
          <TextareaField
            label="Reason (min 5 characters)"
            helperText={`${placeForm.reason.trim().length}/5 characters minimum`}
            required
            rows={2}
            value={placeForm.reason}
            onChange={(e) => setPlaceForm((p) => ({ ...p, reason: e.target.value }))}
          />
          <InputField
            label="Location Description (Optional)"
            value={placeForm.locationDescription}
            onChange={(e) =>
              setPlaceForm((p) => ({ ...p, locationDescription: e.target.value }))
            }
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPlaceModal(false)} className="btn btn-outline btn-sm">
              Cancel
            </button>
            <button
              type="submit"
              disabled={placeForm.reason.trim().length < 5}
              className="btn btn-primary btn-sm"
            >
              Save Placement
            </button>
          </div>
        </form>
      </ModalBasic>

      <MachineryActionConfirmModal
        isOpen={Boolean(closePlacementTarget)}
        onClose={() => setClosePlacementTarget(null)}
        onConfirm={confirmClosePlacement}
        title="Close Placement"
        description={
          closePlacementTarget
            ? `Close the ${formatText(closePlacementTarget.kind || "placement")} placement${
                closePlacementTarget.locationDescription
                  ? ` at ${closePlacementTarget.locationDescription}`
                  : ""
              }?`
            : ""
        }
        confirmLabel="Close Placement"
        tone="danger"
        loading={closingPlacement}
      />
    </div>
  );
}
