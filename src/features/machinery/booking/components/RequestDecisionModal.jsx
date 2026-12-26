import { useState } from "react";
import { toast } from "sonner";
import ModalBasic from "@components/ui/ModalBasic";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import machineryBookingApi from "@store/api/machineryBooking.api";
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
  accept: "Accept Request & Create Reservation",
  reject: "Reject Machine Request",
  hold: "Put Request On Hold",
  clarification: "Ask for Clarification",
  alternative: "Propose Alternative Time or Machine",
};

const SUBMIT_LABELS = {
  accept: "Accept & Reserve",
  reject: "Reject Request",
  hold: "Place On Hold",
  clarification: "Send Question",
  alternative: "Send Proposal",
};

function DecisionFormInner({
  mode,
  request,
  machines,
  employees,
  onClose,
  onDone,
}) {
  const [idempotencyKey] = useState(() => makeBookingIdempotencyKey(`mr-${mode}`));
  const [machineId, setMachineId] = useState(
    request.decidedMachineId || request.machineId || ""
  );
  const selectableMachines = machines.filter(
    (m) =>
      m.status === "REGISTERED" ||
      !m.status ||
      m.id === (request.decidedMachineId || request.machineId)
  );
  const [startAt, setStartAt] = useState(toDateTimeLocal(request.requestedStartAt));
  const [endAt, setEndAt] = useState(toDateTimeLocal(request.requestedEndAt));
  const [operatorEmployeeId, setOperatorEmployeeId] = useState("");
  const [bufferBefore, setBufferBefore] = useState("");
  const [bufferAfter, setBufferAfter] = useState("");
  const [reviewAt, setReviewAt] = useState(() => {
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return toDateTimeLocal(d.toISOString());
  });
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const minTextLen = mode === "accept" ? 0 : 10;
  const trimmedLen = text.trim().length;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (minTextLen > 0 && trimmedLen < minTextLen) {
      setError(`Please enter at least ${minTextLen} characters (${trimmedLen}/${minTextLen}).`);
      return;
    }

    const base = {
      expectedVersion: request.version ?? 0,
      idempotencyKey,
    };

    setSubmitting(true);
    try {
      let res;
      if (mode === "accept") {
        if (request.selectionMode === "CATEGORY" && !machineId) {
          setError("Please select a specific machine to assign to this request.");
          setSubmitting(false);
          return;
        }
        const bufBefore = bufferBefore !== "" ? Number(bufferBefore) : undefined;
        const bufAfter = bufferAfter !== "" ? Number(bufferAfter) : undefined;
        if (
          (bufBefore !== undefined && (!Number.isInteger(bufBefore) || bufBefore < 0 || bufBefore > 480)) ||
          (bufAfter !== undefined && (!Number.isInteger(bufAfter) || bufAfter < 0 || bufAfter > 480))
        ) {
          setError("Buffers must be whole numbers between 0 and 480 minutes.");
          setSubmitting(false);
          return;
        }
        const s = startAt ? new Date(startAt) : null;
        const en = endAt ? new Date(endAt) : null;
        if (s && en && en <= s) {
          setError("Approved end time must be after start time.");
          setSubmitting(false);
          return;
        }
        const values = {
          ...base,
          ...(machineId ? { machineId } : {}),
          ...(s ? { approvedStartAt: s.toISOString() } : {}),
          ...(en ? { approvedEndAt: en.toISOString() } : {}),
          ...(operatorEmployeeId ? { operatorEmployeeId } : {}),
          ...(bufBefore !== undefined ? { bufferBeforeMinutes: bufBefore } : {}),
          ...(bufAfter !== undefined ? { bufferAfterMinutes: bufAfter } : {}),
          ...(trimmedLen > 0 ? { note: text.trim() } : {}),
        };
        res = await machineryBookingApi.acceptRequestApi({ id: request.id, values });
        toast.success(`Accepted ${request.code} — reservation created`);
      } else if (mode === "reject") {
        res = await machineryBookingApi.rejectRequestApi({
          id: request.id,
          values: { ...base, reason: text.trim() },
        });
        toast.success(`Rejected ${request.code}`);
      } else if (mode === "hold") {
        if (!reviewAt) {
          setError("Please choose a date and time to review this request again.");
          setSubmitting(false);
          return;
        }
        res = await machineryBookingApi.holdRequestApi({
          id: request.id,
          values: {
            ...base,
            reason: text.trim(),
            reviewAt: new Date(reviewAt).toISOString(),
          },
        });
        toast.success(`Placed ${request.code} on hold`);
      } else if (mode === "clarification") {
        res = await machineryBookingApi.askClarificationApi({
          id: request.id,
          values: { ...base, question: text.trim() },
        });
        toast.success("Clarification request sent");
      } else if (mode === "alternative") {
        const s = new Date(startAt);
        const en = new Date(endAt);
        if (Number.isNaN(s.getTime()) || Number.isNaN(en.getTime()) || en <= s) {
          setError("Proposed end time must be after start time.");
          setSubmitting(false);
          return;
        }
        res = await machineryBookingApi.proposeAlternativeApi({
          id: request.id,
          values: {
            ...base,
            ...(machineId ? { machineId } : {}),
            proposedStartAt: s.toISOString(),
            proposedEndAt: en.toISOString(),
            note: text.trim(),
          },
        });
        toast.success("Alternative proposal sent to requester");
      }

      onDone?.(res?.data);
      onClose();
    } catch (err) {
      const msg = formatBookingErrorMessage(err, "Failed to submit decision");
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const textLabel =
    mode === "accept"
      ? "Approval Note (Optional)"
      : mode === "clarification"
      ? "Clarification Question"
      : mode === "alternative"
      ? "Proposal Note"
      : "Reason";

  return (
    <form
      onSubmit={handleSubmit}
      className="max-h-[82vh] overflow-y-auto space-y-4 px-6 py-5 text-xs"
    >
      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-slate-600 dark:border-slate-700/60 dark:bg-slate-800/40 dark:text-slate-300">
        <span className="block font-semibold text-slate-800 dark:text-slate-100">
          {request.workTitle || request.code}
        </span>
        <span className="tabular-nums">
          Requested: {formatBookingDateTime(request.requestedStartAt)} →{" "}
          {formatBookingDateTime(request.requestedEndAt)}
        </span>
      </div>
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {(mode === "accept" || mode === "alternative") && (
        <>
          <SelectField
            label={
              mode === "accept"
                ? request.selectionMode === "CATEGORY"
                  ? "Assigned Machine"
                  : "Assigned Machine (Optional Override)"
                : "Proposed Machine (Optional)"
            }
            required={mode === "accept" && request.selectionMode === "CATEGORY"}
            placeholder={
              mode === "accept" && request.selectionMode === "CATEGORY"
                ? "Select a registered machine"
                : request.selectionMode === "CATEGORY"
                ? "No specific machine (keep category)"
                : "Keep requested machine"
            }
            options={selectableMachines.map((m) => ({
              value: m.id,
              label: `${m.name} (${m.code})`,
            }))}
            value={machineId}
            onChange={(e) => setMachineId(e.target.value)}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              type="datetime-local"
              label={mode === "accept" ? "Approved Start" : "Proposed Start"}
              required={mode === "alternative"}
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
            />
            <InputField
              type="datetime-local"
              label={mode === "accept" ? "Approved End" : "Proposed End"}
              required={mode === "alternative"}
              value={endAt}
              onChange={(e) => setEndAt(e.target.value)}
            />
          </div>
        </>
      )}

      {mode === "accept" && (
        <>
          <SelectField
            label={`Operator ${request.operatorRequired ? "(Recommended — required before machine handover)" : "(Optional)"}`}
            placeholder="Assign later"
            options={employees.map((emp) => ({
              value: emp.id,
              label: formatEmployeeLabel(emp),
            }))}
            value={operatorEmployeeId}
            onChange={(e) => setOperatorEmployeeId(e.target.value)}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              type="number"
              min={0}
              max={480}
              label="Prep Buffer Before (min)"
              placeholder="System default"
              helperText="Extra blocked time before booking starts"
              value={bufferBefore}
              onChange={(e) => setBufferBefore(e.target.value)}
            />
            <InputField
              type="number"
              min={0}
              max={480}
              label="Cleanup Buffer After (min)"
              placeholder="System default"
              helperText="Extra blocked time after booking ends"
              value={bufferAfter}
              onChange={(e) => setBufferAfter(e.target.value)}
            />
          </div>
        </>
      )}

      {mode === "hold" && (
        <InputField
          type="datetime-local"
          label="Review Again At"
          helperText="The request stays paused until this date and time."
          required
          value={reviewAt}
          onChange={(e) => setReviewAt(e.target.value)}
        />
      )}

      <TextareaField
        label={textLabel}
        helperText={
          minTextLen > 0 ? `${trimmedLen}/${minTextLen} characters minimum` : undefined
        }
        required={minTextLen > 0}
        rows={3}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-700/60">
        <button type="button" onClick={onClose} disabled={submitting} className="btn btn-outline btn-sm">
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting || (minTextLen > 0 && trimmedLen < minTextLen)}
          className={
            mode === "reject"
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

export default function RequestDecisionModal({
  mode,
  request,
  onClose,
  onDone,
  machines = [],
  employees = [],
}) {
  return (
    <ModalBasic
      isOpen={Boolean(mode && request)}
      onClose={onClose}
      title={mode ? `${TITLES[mode] || "Decision"} — ${request?.code || ""}` : "Decision"}
      size="lg"
    >
      {mode && request && (
        <DecisionFormInner
          key={`${mode}-${request.id}-${request.version ?? 0}`}
          mode={mode}
          request={request}
          machines={machines}
          employees={employees}
          onClose={onClose}
          onDone={onDone}
        />
      )}
    </ModalBasic>
  );
}
