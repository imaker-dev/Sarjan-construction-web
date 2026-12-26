import { useState } from "react";
import { IconPhoto, IconTrash } from "@tabler/icons-react";
import { toast } from "sonner";
import ModalBasic from "@components/ui/ModalBasic";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import machineryBookingApi from "@store/api/machineryBooking.api";
import siteApi from "@store/api/site.api";
import {
  formatBookingDateTime,
  formatBookingErrorMessage,
  formatEmployeeLabel,
  makeBookingIdempotencyKey,
} from "../booking.constants";

function toDateTimeLocal(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

const TITLES = {
  handover: "Hand Over Machine to Site",
  start: "Start Work",
  workFinish: "Finish Work",
  returnSubmit: "Submit Machine Return",
  returnConfirm: "Confirm Machine Return",
  extensionRequest: "Request Time Extension",
  extensionDecide: "Review Extension Request",
  operator: "Manage Assigned Operator",
  reschedule: "Reschedule Reservation",
  release: "Release Reservation",
  noShow: "Mark as No-Show",
  cancel: "Cancel Reservation",
};

const SUBMIT_LABELS = {
  handover: "Confirm Handover",
  start: "Start Work",
  workFinish: "Mark Work Finished",
  returnSubmit: "Submit Return",
  returnConfirm: "Confirm Return",
  extensionRequest: "Request Extension",
  extensionDecide: "Submit Decision",
  operator: "Save Operator Change",
  reschedule: "Reschedule",
  release: "Release Reservation",
  noShow: "Mark No-Show",
  cancel: "Cancel Reservation",
};

const PHOTO_MODES = new Set([
  "handover",
  "start",
  "workFinish",
  "returnSubmit",
  "returnConfirm",
]);

function ActionFormInner({ mode, allocation, employees, onClose, onDone }) {
  const [idempotencyKey] = useState(() => makeBookingIdempotencyKey(`al-${mode}`));
  const [employeeId, setEmployeeId] = useState(
    mode === "operator" ? allocation.operatorEmployeeId || "" : ""
  );
  const [operatorAction, setOperatorAction] = useState(
    allocation.operatorEmployeeId ? "REASSIGN" : "ASSIGN"
  );
  const [effectiveAt, setEffectiveAt] = useState(() =>
    toDateTimeLocal(new Date().toISOString())
  );
  const [zone, setZone] = useState("");
  const [landmark, setLandmark] = useState("");
  const [conditionObservations, setConditionObservations] = useState("");
  const [description, setDescription] = useState("");
  const [workQuantity, setWorkQuantity] = useState("");
  const [workQuantityUnit, setWorkQuantityUnit] = useState("");
  const [notes, setNotes] = useState("");
  const [startAt, setStartAt] = useState(() =>
    toDateTimeLocal(allocation.reservedStartAt)
  );
  const [endAt, setEndAt] = useState(() =>
    toDateTimeLocal(allocation.requestedEndAtExtension || allocation.reservedEndAt)
  );
  const [extDecision, setExtDecision] = useState("APPROVED");
  const [includeDamage, setIncludeDamage] = useState(false);
  const [damageSeverity, setDamageSeverity] = useState("LOW");
  const [damageDesc, setDamageDesc] = useState("");
  const [damageItemKey, setDamageItemKey] = useState("");
  const [photos, setPhotos] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const minNotesLen = ["reschedule", "release", "noShow", "cancel"].includes(mode)
    ? 10
    : mode === "extensionRequest"
    ? 5
    : 0;
  const trimmedNotesLen = notes.trim().length;
  const inCustody = Boolean(allocation.custodyOpen || ["HANDED_OVER", "IN_USE"].includes(allocation.status));

  const handleUploadPhoto = async (file) => {
    if (!file) return;
    const siteId = allocation.siteId || allocation.machine?.siteId;
    if (!siteId) {
      toast.error("Unable to upload photo because no site is linked to this booking. Contact an administrator.");
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("documentType", "OTHER");
      formData.append("title", `${allocation.code} ${TITLES[mode] || "Booking"} - ${file.name}`);
      const res = await siteApi.uploadSiteDocumentApi({ id: siteId, formData });
      const docId = res.data?.documentId || res.data?.id;
      if (docId) {
        setPhotos((prev) =>
          prev.length >= 10 ? prev : [...prev, { id: docId, name: file.name }]
        );
        toast.success("Photo uploaded");
      }
    } catch (err) {
      toast.error(formatBookingErrorMessage(err, "Failed to upload photo"));
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (minNotesLen > 0 && trimmedNotesLen < minNotesLen) {
      setError(`Reason must be at least ${minNotesLen} characters (${trimmedNotesLen}/${minNotesLen}).`);
      return;
    }
    if (includeDamage && damageDesc.trim().length < 5) {
      setError("Damage description must be at least 5 characters.");
      return;
    }

    const base = {
      expectedVersion: allocation.version ?? 0,
      idempotencyKey,
    };
    const photoIds = photos.map((p) => p.id);
    const locationObj =
      zone.trim() || landmark.trim()
        ? {
            ...(zone.trim() ? { zone: zone.trim() } : {}),
            ...(landmark.trim() ? { landmark: landmark.trim() } : {}),
          }
        : undefined;
    const damageObj = includeDamage
      ? {
          severity: damageSeverity,
          description: damageDesc.trim(),
          ...(damageItemKey.trim() ? { itemKey: damageItemKey.trim() } : {}),
        }
      : undefined;

    setSubmitting(true);
    try {
      if (mode === "handover") {
        await machineryBookingApi.handoverAllocationApi({
          id: allocation.id,
          values: {
            ...base,
            ...(employeeId ? { handoverToEmployeeId: employeeId } : {}),
            ...(locationObj ? { location: locationObj } : {}),
            ...(conditionObservations.trim()
              ? { conditionObservations: conditionObservations.trim() }
              : {}),
            ...(trimmedNotesLen ? { notes: notes.trim() } : {}),
            ...(photoIds.length ? { photoDocumentIds: photoIds } : {}),
          },
        });
        toast.success(`Machine handed over (${allocation.code}). It is now checked out to the site team.`);
      } else if (mode === "start") {
        await machineryBookingApi.startWorkApi({
          id: allocation.id,
          values: {
            ...base,
            ...(trimmedNotesLen ? { remarks: notes.trim() } : {}),
            ...(photoIds.length ? { photoDocumentIds: photoIds } : {}),
          },
        });
        toast.success("Work started");
      } else if (mode === "workFinish") {
        const qty = workQuantity.trim() ? Number(workQuantity) : undefined;
        if (qty !== undefined && (!Number.isFinite(qty) || qty <= 0)) {
          setError("Work quantity must be a positive number.");
          setSubmitting(false);
          return;
        }
        await machineryBookingApi.finishWorkApi({
          id: allocation.id,
          values: {
            ...base,
            ...(description.trim() ? { description: description.trim() } : {}),
            ...(qty !== undefined ? { workQuantity: qty } : {}),
            ...(workQuantityUnit.trim()
              ? { workQuantityUnit: workQuantityUnit.trim() }
              : {}),
            ...(trimmedNotesLen ? { remarks: notes.trim() } : {}),
            ...(photoIds.length ? { photoDocumentIds: photoIds } : {}),
          },
        });
        toast.success("Work marked finished. Submit the machine return once it is ready to leave the site.");
      } else if (mode === "returnSubmit") {
        await machineryBookingApi.submitReturnApi({
          id: allocation.id,
          values: {
            ...base,
            ...(locationObj ? { returnLocation: locationObj } : {}),
            ...(conditionObservations.trim()
              ? { conditionObservations: conditionObservations.trim() }
              : {}),
            ...(damageObj ? { damage: damageObj } : {}),
            ...(trimmedNotesLen ? { remarks: notes.trim() } : {}),
            ...(photoIds.length ? { photoDocumentIds: photoIds } : {}),
          },
        });
        toast.success("Return submitted. Another team member must now confirm the machine is back.");
      } else if (mode === "returnConfirm") {
        await machineryBookingApi.confirmReturnApi({
          id: allocation.id,
          values: {
            ...base,
            ...(conditionObservations.trim()
              ? { conditionObservations: conditionObservations.trim() }
              : {}),
            ...(damageObj ? { damage: damageObj } : {}),
            ...(trimmedNotesLen ? { remarks: notes.trim() } : {}),
            ...(photoIds.length ? { photoDocumentIds: photoIds } : {}),
          },
        });
        toast.success("Return confirmed. The machine is now marked returned.");
      } else if (mode === "extensionRequest") {
        const en = new Date(endAt);
        if (Number.isNaN(en.getTime())) {
          setError("Please choose a valid new end date and time.");
          setSubmitting(false);
          return;
        }
        await machineryBookingApi.requestExtensionApi({
          id: allocation.id,
          values: { ...base, requestedEndAt: en.toISOString(), reason: notes.trim() },
        });
        toast.success("Extension request submitted");
      } else if (mode === "extensionDecide") {
        const approvedEnd = extDecision === "APPROVED" && endAt ? new Date(endAt) : null;
        await machineryBookingApi.decideExtensionApi({
          id: allocation.id,
          values: {
            ...base,
            decision: extDecision,
            ...(approvedEnd && !Number.isNaN(approvedEnd.getTime())
              ? { approvedEndAt: approvedEnd.toISOString() }
              : {}),
            ...(trimmedNotesLen ? { reason: notes.trim() } : {}),
          },
        });
        toast.success(`Extension ${extDecision.toLowerCase()}`);
      } else if (mode === "operator") {
        if (operatorAction !== "END" && !employeeId) {
          setError("Select an operator employee.");
          setSubmitting(false);
          return;
        }
        if (inCustody && operatorAction !== "ASSIGN" && !trimmedNotesLen) {
          setError("Reason is required when changing or ending an operator while the machine is checked out on site.");
          setSubmitting(false);
          return;
        }
        await machineryBookingApi.manageOperatorApi({
          id: allocation.id,
          values: {
            ...base,
            action: operatorAction,
            ...(operatorAction !== "END" ? { operatorEmployeeId: employeeId } : {}),
            ...(effectiveAt && inCustody
              ? { effectiveAt: new Date(effectiveAt).toISOString() }
              : {}),
            ...(trimmedNotesLen ? { reason: notes.trim() } : {}),
          },
        });
        const opMsg =
          operatorAction === "ASSIGN"
            ? "Operator assigned"
            : operatorAction === "REASSIGN"
            ? "Operator reassigned"
            : "Operator assignment ended";
        toast.success(opMsg);
      } else if (mode === "reschedule") {
        const s = new Date(startAt);
        const en = new Date(endAt);
        if (Number.isNaN(s.getTime()) || Number.isNaN(en.getTime()) || en <= s) {
          setError("New end time must be after new start time.");
          setSubmitting(false);
          return;
        }
        await machineryBookingApi.rescheduleAllocationApi({
          id: allocation.id,
          values: {
            ...base,
            newStartAt: s.toISOString(),
            newEndAt: en.toISOString(),
            reason: notes.trim(),
          },
        });
        toast.success("Reservation rescheduled");
      } else if (mode === "release") {
        await machineryBookingApi.releaseAllocationApi({
          id: allocation.id,
          values: { ...base, reason: notes.trim() },
        });
        toast.success("Reservation released");
      } else if (mode === "noShow") {
        await machineryBookingApi.markNoShowApi({
          id: allocation.id,
          values: { ...base, reason: notes.trim() },
        });
        toast.success("Allocation marked as No-Show");
      } else if (mode === "cancel") {
        await machineryBookingApi.cancelAllocationApi({
          id: allocation.id,
          values: { ...base, reason: notes.trim() },
        });
        toast.success("Allocation cancelled");
      }

      onDone?.();
      onClose();
    } catch (err) {
      const msg = formatBookingErrorMessage(err, "Could not complete this action. Please check your entries and try again.");
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const isDanger = ["release", "noShow", "cancel"].includes(mode);

  return (
    <form
      onSubmit={handleSubmit}
      className="max-h-[82vh] overflow-y-auto space-y-4 px-6 py-5 text-xs"
    >
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {mode === "handover" && (
        <SelectField
          label="Handover Recipient (Optional)"
          placeholder="Select employee receiving machine"
          options={employees.map((e) => ({
            value: e.id,
            label: formatEmployeeLabel(e),
          }))}
          value={employeeId}
          onChange={(e) => setEmployeeId(e.target.value)}
        />
      )}

      {mode === "operator" && (
        <>
          <SelectField
            label="Action"
            options={[
              { value: "ASSIGN", label: "Assign Operator" },
              { value: "REASSIGN", label: "Reassign Operator" },
              { value: "END", label: "End Operator Assignment" },
            ]}
            value={operatorAction}
            onChange={(e) => setOperatorAction(e.target.value)}
          />
          {operatorAction !== "END" && (
            <SelectField
              label="Operator Employee"
              required
              placeholder="Select certified operator"
              options={employees.map((e) => ({
                value: e.id,
                label: formatEmployeeLabel(e),
              }))}
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
            />
          )}
          {inCustody && (
            <InputField
              type="datetime-local"
              label="Effective At"
              helperText="When this operator change takes effect on site."
              required
              value={effectiveAt}
              onChange={(e) => setEffectiveAt(e.target.value)}
            />
          )}
        </>
      )}

      {(mode === "handover" || mode === "returnSubmit") && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InputField
            label="Zone (Optional)"
            placeholder="e.g. Yard A"
            value={zone}
            onChange={(e) => setZone(e.target.value)}
          />
          <InputField
            label="Landmark (Optional)"
            placeholder="e.g. Gate 2"
            value={landmark}
            onChange={(e) => setLandmark(e.target.value)}
          />
        </div>
      )}

      {["handover", "returnSubmit", "returnConfirm"].includes(mode) && (
        <TextareaField
          label="Condition Observations (Optional)"
          rows={2}
          value={conditionObservations}
          onChange={(e) => setConditionObservations(e.target.value)}
        />
      )}

      {mode === "workFinish" && (
        <>
          <TextareaField
            label="Work Completed Summary (Optional)"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              type="number"
              step="any"
              min="0"
              label="Quantity Completed (Optional)"
              value={workQuantity}
              onChange={(e) => setWorkQuantity(e.target.value)}
            />
            <InputField
              label="Unit (Optional)"
              placeholder="e.g. panels, m3"
              value={workQuantityUnit}
              onChange={(e) => setWorkQuantityUnit(e.target.value)}
            />
          </div>
        </>
      )}

      {(mode === "extensionDecide" || mode === "reschedule") && (
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-slate-600 dark:border-slate-700/60 dark:bg-slate-800/40 dark:text-slate-300 tabular-nums">
          Current booking:{" "}
          <strong>
            {formatBookingDateTime(allocation.reservedStartAt)} →{" "}
            {formatBookingDateTime(allocation.reservedEndAt)}
          </strong>
        </div>
      )}

      {mode === "extensionDecide" && (
        <SelectField
          label="Decision"
          options={[
            { value: "APPROVED", label: "Approve Extension" },
            { value: "REJECTED", label: "Reject Extension" },
          ]}
          value={extDecision}
          onChange={(e) => setExtDecision(e.target.value)}
        />
      )}

      {mode === "reschedule" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InputField
            type="datetime-local"
            label="New Start"
            required
            value={startAt}
            onChange={(e) => setStartAt(e.target.value)}
          />
          <InputField
            type="datetime-local"
            label="New End"
            required
            value={endAt}
            onChange={(e) => setEndAt(e.target.value)}
          />
        </div>
      )}

      {(mode === "extensionRequest" || (mode === "extensionDecide" && extDecision === "APPROVED")) && (
        <InputField
          type="datetime-local"
          label={mode === "extensionRequest" ? "Requested End Time" : "Approved End Time"}
          required
          value={endAt}
          onChange={(e) => setEndAt(e.target.value)}
        />
      )}

      {(mode === "returnSubmit" || mode === "returnConfirm") && (
        <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700/60 space-y-3">
          <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={includeDamage}
              onChange={(e) => setIncludeDamage(e.target.checked)}
            />
            <span>Report damage observed during return</span>
          </label>
          {includeDamage && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <SelectField
                  label="Severity"
                  options={[
                    { value: "LOW", label: "Low" },
                    { value: "MEDIUM", label: "Medium" },
                    { value: "HIGH", label: "High" },
                    { value: "CRITICAL", label: "Critical (places machine on immediate safety hold)" },
                  ]}
                  value={damageSeverity}
                  onChange={(e) => setDamageSeverity(e.target.value)}
                />
                <InputField
                  label="Affected Part or Component (Optional)"
                  placeholder="e.g. counterweight"
                  value={damageItemKey}
                  onChange={(e) => setDamageItemKey(e.target.value)}
                />
              </div>
              <TextareaField
                label="Damage Description"
                helperText={`${damageDesc.trim().length}/5 characters minimum`}
                required
                rows={2}
                value={damageDesc}
                onChange={(e) => setDamageDesc(e.target.value)}
              />
            </div>
          )}
        </div>
      )}

      {PHOTO_MODES.has(mode) && (
        <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700/60 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Photos ({photos.length}/10)
            </span>
            <label className="btn btn-outline btn-xs cursor-pointer inline-flex items-center gap-1 focus-within:ring-2 focus-within:ring-indigo-500">
              <IconPhoto size={13} />
              <span>{uploading ? "Uploading..." : "Add Photo"}</span>
              <input
                type="file"
                className="sr-only"
                disabled={uploading || photos.length >= 10}
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleUploadPhoto(file);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
          {photos.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {photos.map((p) => (
                <span
                  key={p.id}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-800/50"
                >
                  <span className="max-w-[160px] truncate">{p.name}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${p.name}`}
                    onClick={() => setPhotos((prev) => prev.filter((x) => x.id !== p.id))}
                    className="text-rose-500 hover:text-rose-700"
                  >
                    <IconTrash size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <TextareaField
        label={
          ["handover"].includes(mode)
            ? "Notes (Optional)"
            : minNotesLen > 0
            ? "Reason"
            : "Remarks / Reason (Optional)"
        }
        helperText={
          minNotesLen > 0 ? `${trimmedNotesLen}/${minNotesLen} characters minimum` : undefined
        }
        required={minNotesLen > 0 || (mode === "operator" && inCustody && operatorAction !== "ASSIGN")}
        rows={3}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-700/60">
        <button type="button" onClick={onClose} disabled={submitting} className="btn btn-outline btn-sm">
          Cancel
        </button>
        <button
          type="submit"
          disabled={
            submitting ||
            uploading ||
            (minNotesLen > 0 && trimmedNotesLen < minNotesLen)
          }
          className={
            isDanger
              ? "btn bg-rose-600 text-white hover:bg-rose-700 btn-sm disabled:opacity-60 border-transparent"
              : "btn btn-primary btn-sm"
          }
        >
          {submitting ? "Processing..." : SUBMIT_LABELS[mode] || "Confirm"}
        </button>
      </div>
    </form>
  );
}

export default function AllocationActionModal({
  mode,
  allocation,
  employees = [],
  onClose,
  onDone,
}) {
  return (
    <ModalBasic
      isOpen={Boolean(mode && allocation)}
      onClose={onClose}
      title={mode ? `${TITLES[mode] || "Manage Booking"} — ${allocation?.code || ""}` : "Manage Booking"}
      size="lg"
    >
      {mode && allocation && (
        <ActionFormInner
          key={`${mode}-${allocation.id}-${allocation.version ?? 0}`}
          mode={mode}
          allocation={allocation}
          employees={employees}
          onClose={onClose}
          onDone={onDone}
        />
      )}
    </ModalBasic>
  );
}
