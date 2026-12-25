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
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import machineryInspectionApi from "@store/api/machineryInspection.api";
import { extractApiError } from "@utils/error.handlers";
import { extractList } from "@utils/api.utils";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";

const makeIdempotencyKey = (prefix) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export default function MachineInspectionsHoldsTab({ machineId }) {
  const [loading, setLoading] = useState(false);
  const [readiness, setReadiness] = useState(null);
  const [damageReports, setDamageReports] = useState([]);
  const [holds, setHolds] = useState([]);
  const [placements, setPlacements] = useState([]);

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
    try {
      const [rd, dmg, hld, plc] = await Promise.allSettled([
        machineryInspectionApi.getReadinessPreviewApi(machineId),
        machineryInspectionApi.listDamageReportsApi(machineId, { limit: 25 }),
        machineryInspectionApi.listHoldsApi(machineId, { limit: 25 }),
        machineryInspectionApi.listPlacementsApi(machineId, { limit: 25 }),
      ]);
      if (rd.status === "fulfilled") setReadiness(rd.value.data);
      if (dmg.status === "fulfilled") setDamageReports(extractList(dmg.value.data, "damageReports"));
      if (hld.status === "fulfilled") setHolds(extractList(hld.value.data, "items"));
      if (plc.status === "fulfilled") setPlacements(extractList(plc.value.data, "items"));
    } finally {
      setLoading(false);
    }
  }, [machineId]);

  useEffect(() => {
    if (!machineId) return;
    let active = true;
    Promise.allSettled([
      machineryInspectionApi.getReadinessPreviewApi(machineId),
      machineryInspectionApi.listDamageReportsApi(machineId, { limit: 25 }),
      machineryInspectionApi.listHoldsApi(machineId, { limit: 25 }),
      machineryInspectionApi.listPlacementsApi(machineId, { limit: 25 }),
    ]).then(([rd, dmg, hld, plc]) => {
      if (!active) return;
      if (rd.status === "fulfilled") setReadiness(rd.value.data);
      if (dmg.status === "fulfilled") setDamageReports(extractList(dmg.value.data, "damageReports"));
      if (hld.status === "fulfilled") setHolds(extractList(hld.value.data, "items"));
      if (plc.status === "fulfilled") setPlacements(extractList(plc.value.data, "items"));
    });
    return () => {
      active = false;
    };
  }, [machineId]);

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

  const handleClosePlacement = async (p) => {
    try {
      await machineryInspectionApi.closePlacementApi({
        placementId: p.id,
        values: { expectedVersion: p.version ?? 0 },
      });
      toast.success("Placement closed");
      loadAll();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to close placement"));
    }
  };

  return (
    <div className="space-y-6">
      {/* Readiness Preview Banner */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {readiness?.state === "NO_KNOWN_BLOCKERS" ? (
            <IconCheck size={20} className="text-emerald-500" />
          ) : (
            <IconAlertTriangle size={20} className="text-amber-500" />
          )}
          <div>
            <h3 className="text-sm font-semibold">Readiness Preview</h3>
            <p className="text-xs text-slate-400">
              {readiness?.state
                ? `Current state: ${formatText(readiness.state)}${
                    readiness.blockers?.length ? ` • ${readiness.blockers.length} blocker(s)` : ""
                  }`
                : "Calculated from inspections, holds, and statutory clearance"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {readiness?.state && (
            <StatusBadge
              label={formatText(readiness.state)}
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
            <button
              type="button"
              onClick={() => setHoldModal(true)}
              className="btn btn-outline btn-xs inline-flex items-center gap-1"
            >
              <IconPlus size={13} />
              <span>Place Hold</span>
            </button>
          </div>
          {!holds.length ? (
            <p className="text-xs text-slate-400">No holds recorded.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {holds.map((h) => (
                <div
                  key={h.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-700/60 p-3 flex justify-between gap-2"
                >
                  <div>
                    <span className="font-semibold block">{formatText(h.source || "SAFETY_HOLD")}</span>
                    <span className="text-slate-400">{h.reason}</span>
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
            <button
              type="button"
              onClick={() => setDamageModal(true)}
              className="btn btn-outline btn-xs inline-flex items-center gap-1"
            >
              <IconPlus size={13} />
              <span>Report Damage</span>
            </button>
          </div>
          {!damageReports.length ? (
            <p className="text-xs text-slate-400">No damage reports recorded.</p>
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
            <span>Site Placements ({placements.length})</span>
          </h3>
          <button
            type="button"
            onClick={() => setPlaceModal(true)}
            className="btn btn-outline btn-xs inline-flex items-center gap-1"
          >
            <IconPlus size={13} />
            <span>Record Placement</span>
          </button>
        </div>
        {!placements.length ? (
          <p className="text-xs text-slate-400">No site placements recorded.</p>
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
                  {p.status !== "CLOSED" && (
                    <button
                      type="button"
                      onClick={() => handleClosePlacement(p)}
                      className="btn btn-outline btn-xs text-rose-500 inline-flex items-center gap-1"
                    >
                      <IconX size={12} />
                      <span>Close</span>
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
              Submit
            </button>
          </div>
        </form>
      </ModalBasic>

      <ModalBasic isOpen={placeModal} onClose={() => setPlaceModal(false)} title="Record Placement" size="sm">
        <form onSubmit={handleOpenPlacement} className="p-6 space-y-4">
          <SelectField
            label="Placement Kind"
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
    </div>
  );
}
