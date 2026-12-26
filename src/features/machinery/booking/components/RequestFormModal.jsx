import { useState } from "react";
import { IconPaperclip, IconTrash } from "@tabler/icons-react";
import { toast } from "sonner";
import ModalBasic from "@components/ui/ModalBasic";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import machineryBookingApi from "@store/api/machineryBooking.api";
import siteApi from "@store/api/site.api";
import {
  REQUEST_PRIORITY_OPTIONS,
  REQUEST_PURPOSE_OPTIONS,
  formatBookingErrorMessage,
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

function defaultWindow() {
  const start = new Date(Date.now() + 24 * 60 * 60 * 1000);
  start.setMinutes(0, 0, 0);
  const end = new Date(start.getTime() + 8 * 60 * 60 * 1000);
  return { start: toDateTimeLocal(start.toISOString()), end: toDateTimeLocal(end.toISOString()) };
}

function RequestFormInner({
  editing,
  initialMachineId,
  defaultDepartmentId,
  sites,
  departments,
  machines,
  categories,
  onClose,
  onSaved,
}) {
  const isEdit = Boolean(editing?.id);
  const defaults = defaultWindow();
  const [idempotencyKey] = useState(() => makeBookingIdempotencyKey("mr"));
  const initialMachine = machines.find((m) => m.id === (editing?.machineId || initialMachineId));
  const selectableMachines = machines.filter(
    (m) => m.status === "REGISTERED" || !m.status || m.id === (editing?.machineId || initialMachineId)
  );

  const [siteId, setSiteId] = useState(editing?.siteId || initialMachine?.siteId || sites[0]?.id || "");
  const [requestingDepartmentId, setRequestingDepartmentId] = useState(
    editing?.requestingDepartmentId || defaultDepartmentId || departments[0]?.id || ""
  );
  const [selectionMode, setSelectionMode] = useState(
    editing?.selectionMode || "MACHINE"
  );
  const [machineId, setMachineId] = useState(editing?.machineId || initialMachineId || "");
  const [categoryId, setCategoryId] = useState(editing?.categoryId || "");
  const [workTitle, setWorkTitle] = useState(editing?.workTitle || "");
  const [workDescription, setWorkDescription] = useState(editing?.workDescription || "");
  const [purpose, setPurpose] = useState(editing?.purpose || "EARTHWORK");
  const [priority, setPriority] = useState(editing?.priority || "NORMAL");
  const [requestedStartAt, setRequestedStartAt] = useState(
    editing?.requestedStartAt ? toDateTimeLocal(editing.requestedStartAt) : defaults.start
  );
  const [requestedEndAt, setRequestedEndAt] = useState(
    editing?.requestedEndAt ? toDateTimeLocal(editing.requestedEndAt) : defaults.end
  );
  const [workZone, setWorkZone] = useState(editing?.workZone || "");
  const [workBlock, setWorkBlock] = useState(editing?.workBlock || "");
  const [workLandmark, setWorkLandmark] = useState(editing?.workLandmark || "");
  const [capacityValue, setCapacityValue] = useState(
    editing?.capacityRequirement?.capacityValue != null
      ? String(editing.capacityRequirement.capacityValue)
      : ""
  );
  const [capacityUnit, setCapacityUnit] = useState(
    editing?.capacityRequirement?.capacityUnit || "TON"
  );
  const [operatorRequired, setOperatorRequired] = useState(
    editing?.operatorRequired ?? false
  );
  const [justification, setJustification] = useState(editing?.justification || "");
  const [remarks, setRemarks] = useState(editing?.remarks || "");
  const [attachments, setAttachments] = useState(
    Array.isArray(editing?.attachmentDocumentIds)
      ? editing.attachmentDocumentIds.map((id, i) => ({ id, name: `Attachment #${i + 1}` }))
      : []
  );
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleUploadAttachment = async (file) => {
    if (!file) return;
    if (!siteId) {
      toast.error("Please select a Site before uploading attachments.");
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("documentType", "OTHER");
      formData.append("title", `Booking attachment - ${file.name}`);
      const res = await siteApi.uploadSiteDocumentApi({ id: siteId, formData });
      const docId = res.data?.documentId || res.data?.id;
      if (docId) {
        setAttachments((prev) =>
          prev.length >= 10 ? prev : [...prev, { id: docId, name: file.name }]
        );
        toast.success("Attachment uploaded");
      }
    } catch (err) {
      toast.error(formatBookingErrorMessage(err, "Failed to upload attachment"));
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (isEdit && editing.status && editing.status !== "DRAFT") {
      setError("Only draft requests can be edited directly.");
      return;
    }
    if (!siteId || !requestingDepartmentId) {
      setError("Site and Requesting Department are required.");
      return;
    }
    if (selectionMode === "MACHINE" && !machineId) {
      setError("Select a specific machine or switch to Category mode.");
      return;
    }
    if (selectionMode === "CATEGORY" && !categoryId) {
      setError("Select a category or switch to Machine mode.");
      return;
    }
    if (!workTitle.trim()) {
      setError("Work title is required.");
      return;
    }
    const startDate = new Date(requestedStartAt);
    const endDate = new Date(requestedEndAt);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      setError("Please enter valid start and end dates and times.");
      return;
    }
    if (endDate <= startDate) {
      setError("Requested end time must be after start time.");
      return;
    }

    const capNum = Number(capacityValue);
    const capacityRequirement =
      capacityValue.trim() && Number.isFinite(capNum) && capNum > 0
        ? { capacityValue: capNum, capacityUnit: capacityUnit.trim() || "TON" }
        : isEdit
        ? null
        : undefined;

    const payload = {
      siteId,
      requestingDepartmentId,
      selectionMode,
      ...(selectionMode === "MACHINE"
        ? { machineId, ...(isEdit ? { categoryId: null } : {}) }
        : { categoryId, ...(isEdit ? { machineId: null } : {}) }),
      workTitle: workTitle.trim(),
      ...(workDescription.trim()
        ? { workDescription: workDescription.trim() }
        : isEdit
        ? { workDescription: null }
        : {}),
      purpose,
      priority,
      requestedStartAt: startDate.toISOString(),
      requestedEndAt: endDate.toISOString(),
      ...(workZone.trim() ? { workZone: workZone.trim() } : isEdit ? { workZone: null } : {}),
      ...(workBlock.trim() ? { workBlock: workBlock.trim() } : isEdit ? { workBlock: null } : {}),
      ...(workLandmark.trim()
        ? { workLandmark: workLandmark.trim() }
        : isEdit
        ? { workLandmark: null }
        : {}),
      ...(capacityRequirement !== undefined ? { capacityRequirement } : {}),
      operatorRequired: Boolean(operatorRequired),
      ...(justification.trim()
        ? { justification: justification.trim() }
        : isEdit
        ? { justification: null }
        : {}),
      ...(remarks.trim() ? { remarks: remarks.trim() } : isEdit ? { remarks: null } : {}),
      ...(attachments.length > 0 || isEdit
        ? { attachmentDocumentIds: attachments.map((a) => a.id) }
        : {}),
    };

    setSubmitting(true);
    try {
      if (isEdit) {
        const res = await machineryBookingApi.updateRequestApi({
          id: editing.id,
          values: { ...payload, expectedVersion: editing.version ?? 0 },
        });
        toast.success("Request draft updated");
        onSaved?.(res.data);
      } else {
        const res = await machineryBookingApi.createRequestApi({
          ...payload,
          idempotencyKey,
        });
        toast.success("Draft saved — submit it on the next screen for approval.");
        onSaved?.(res.data);
      }
      onClose();
    } catch (err) {
      const msg = formatBookingErrorMessage(err, "Failed to save machine request");
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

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

      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        1. Site & Equipment
      </p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <SelectField
          label="Site"
          required
          options={sites.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
          value={siteId}
          onChange={(e) => setSiteId(e.target.value)}
        />
        <SelectField
          label="Requesting Department"
          required
          options={departments.map((d) => ({ value: d.id, label: `${d.name} (${d.code})` }))}
          value={requestingDepartmentId}
          onChange={(e) => setRequestingDepartmentId(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SelectField
          label="Selection Mode"
          required
          options={[
            { value: "MACHINE", label: "Specific Machine" },
            { value: "CATEGORY", label: "Any in Category" },
          ]}
          value={selectionMode}
          onChange={(e) => setSelectionMode(e.target.value)}
        />
        <div className="sm:col-span-2">
          {selectionMode === "MACHINE" ? (
            <SelectField
              label="Machine"
              required
              placeholder="Select machine"
              options={selectableMachines.map((m) => ({
                value: m.id,
                label: `${m.name} (${m.code})`,
              }))}
              value={machineId}
              onChange={(e) => {
                const nextId = e.target.value;
                setMachineId(nextId);
                const chosen = machines.find((m) => m.id === nextId);
                if (chosen?.siteId && chosen.siteId !== siteId) {
                  setSiteId(chosen.siteId);
                }
              }}
            />
          ) : (
            <SelectField
              label="Equipment Category"
              required
              placeholder="Select category"
              options={categories.map((c) => ({ value: c.id, label: c.name }))}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            />
          )}
        </div>
      </div>

      <InputField
        label="Work Title"
        required
        maxLength={200}
        placeholder="e.g. Lift precast panels — Block C"
        value={workTitle}
        onChange={(e) => setWorkTitle(e.target.value)}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <SelectField
          label="Purpose"
          required
          options={REQUEST_PURPOSE_OPTIONS}
          value={purpose}
          onChange={(e) => setPurpose(e.target.value)}
        />
        <SelectField
          label="Priority"
          options={REQUEST_PRIORITY_OPTIONS}
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
        />
      </div>

      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 pt-1">
        2. Schedule & Location
      </p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <InputField
          type="datetime-local"
          label="Requested Start"
          required
          value={requestedStartAt}
          onChange={(e) => setRequestedStartAt(e.target.value)}
        />
        <InputField
          type="datetime-local"
          label="Requested End"
          required
          value={requestedEndAt}
          onChange={(e) => setRequestedEndAt(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <InputField
          label="Work Zone"
          placeholder="e.g. Zone C"
          value={workZone}
          onChange={(e) => setWorkZone(e.target.value)}
        />
        <InputField
          label="Block"
          placeholder="e.g. Block C2"
          value={workBlock}
          onChange={(e) => setWorkBlock(e.target.value)}
        />
        <InputField
          label="Landmark"
          placeholder="e.g. Near TC-1"
          value={workLandmark}
          onChange={(e) => setWorkLandmark(e.target.value)}
        />
      </div>

      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 pt-1">
        3. Requirements & Notes
      </p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 items-end">
        <InputField
          type="number"
          step="any"
          min="0"
          label="Min Capacity (Optional)"
          placeholder="e.g. 20"
          value={capacityValue}
          onChange={(e) => setCapacityValue(e.target.value)}
        />
        <InputField
          label="Capacity Unit"
          placeholder="TON"
          value={capacityUnit}
          onChange={(e) => setCapacityUnit(e.target.value)}
        />
        <label className="mb-2 inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
          <input
            type="checkbox"
            checked={operatorRequired}
            onChange={(e) => setOperatorRequired(e.target.checked)}
          />
          <span>Certified Operator Required</span>
        </label>
      </div>

      <TextareaField
        label="Work Description (Optional)"
        rows={2}
        maxLength={2000}
        value={workDescription}
        onChange={(e) => setWorkDescription(e.target.value)}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextareaField
          label="Justification (Optional)"
          rows={2}
          maxLength={1000}
          value={justification}
          onChange={(e) => setJustification(e.target.value)}
        />
        <TextareaField
          label="Remarks (Optional)"
          rows={2}
          maxLength={2000}
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
        />
      </div>

      {/* Inline Attachments */}
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 pt-1">
        4. Supporting Documents
      </p>
      <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700/60 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-semibold text-slate-700 dark:text-slate-200 block">
              Attachments ({attachments.length}/10)
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Accepted: PDF, JPG, PNG, WebP (up to 10 files).
            </span>
          </div>
          <label className="btn btn-outline btn-xs cursor-pointer inline-flex items-center gap-1 focus-within:ring-2 focus-within:ring-indigo-500">
            <IconPaperclip size={13} />
            <span>{uploading ? "Uploading..." : "Upload Document"}</span>
            <input
              type="file"
              className="sr-only"
              disabled={uploading || attachments.length >= 10}
              accept="application/pdf,image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleUploadAttachment(file);
                e.target.value = "";
              }}
            />
          </label>
        </div>
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {attachments.map((att) => (
              <span
                key={att.id}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-800/50"
              >
                <span className="max-w-[180px] truncate">{att.name}</span>
                <button
                  type="button"
                  aria-label={`Remove ${att.name}`}
                  onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                  className="text-rose-500 hover:text-rose-700"
                >
                  <IconTrash size={12} />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-700/60">
        {!isEdit ? (
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Saves a draft — submit it for approval on the next page.
          </span>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-2">
          <button type="button" onClick={onClose} disabled={submitting} className="btn btn-outline btn-sm">
            Cancel
          </button>
          <button type="submit" disabled={submitting || uploading} className="btn btn-primary btn-sm">
            {submitting ? "Saving..." : isEdit ? "Save Draft Changes" : "Save Draft"}
          </button>
        </div>
      </div>
    </form>
  );
}

export default function RequestFormModal({
  isOpen,
  onClose,
  editing = null,
  initialMachineId = "",
  defaultDepartmentId = "",
  sites = [],
  departments = [],
  machines = [],
  categories = [],
  onSaved,
}) {
  return (
    <ModalBasic
      isOpen={isOpen}
      onClose={onClose}
      title={editing ? `Edit Request Draft — ${editing.code}` : "New Machine Booking Request"}
      size="xl"
    >
      {isOpen && (
        <RequestFormInner
          key={editing?.id ? `${editing.id}-${editing.version ?? 0}` : `new-${initialMachineId}`}
          editing={editing}
          initialMachineId={initialMachineId}
          defaultDepartmentId={defaultDepartmentId}
          sites={sites}
          departments={departments}
          machines={machines}
          categories={categories}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </ModalBasic>
  );
}
