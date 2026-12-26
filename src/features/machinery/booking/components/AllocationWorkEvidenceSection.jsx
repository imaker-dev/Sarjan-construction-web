import { useCallback, useEffect, useState } from "react";
import { IconCheck, IconFileText, IconScale, IconUserPlus } from "@tabler/icons-react";
import { toast } from "sonner";
import StatusBadge from "@components/ui/StatusBadge";
import ModalBasic from "@components/ui/ModalBasic";
import PermissionLock from "@components/ui/PermissionLock";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import machineryBookingApi from "@store/api/machineryBooking.api";
import useAccess from "@hooks/useAccess";
import { formatText } from "@utils/text.utils";
import {
  formatBookingDateTime,
  formatBookingErrorMessage,
  formatEmployeeLabel,
  hasMachineryOperation,
  makeBookingIdempotencyKey,
} from "../booking.constants";

function ReportSummaryCard({ title, data }) {
  const revisions = Array.isArray(data?.revisions) ? data.revisions : [];
  const latest =
    revisions.find((r) => r.status === "SUBMITTED") ||
    data?.latestSubmitted ||
    data?.report ||
    revisions[0] ||
    null;

  if (!latest) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-1">
        <h4 className="text-sm font-semibold text-slate-800 dark:text-white">{title}</h4>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          No report submitted yet.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-white">
          <IconFileText size={15} className="text-indigo-500" />
          <span>{title}</span>
        </h4>
        <div className="flex items-center gap-1.5">
          {latest.revision != null && (
            <StatusBadge label={`Rev ${latest.revision}`} tone="indigo" size="xs" />
          )}
          <StatusBadge
            label={formatText(latest.status || "SUBMITTED")}
            tone={latest.status === "SUBMITTED" ? "emerald" : "slate"}
            size="xs"
          />
        </div>
      </div>

      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {latest.observedAt && (
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Observed At</dt>
            <dd className="font-medium tabular-nums">
              {formatBookingDateTime(latest.observedAt)}
            </dd>
          </div>
        )}
        {latest.workLocationText && (
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Recorded Location</dt>
            <dd className="font-medium">{latest.workLocationText}</dd>
          </div>
        )}
        {latest.hourMeterReading != null && (
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Hour Meter</dt>
            <dd className="font-medium tabular-nums">
              {latest.hourMeterReading} {latest.hourMeterUnit || "hrs"}
            </dd>
          </div>
        )}
        {latest.odometerReading != null && (
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Odometer</dt>
            <dd className="font-medium tabular-nums">
              {latest.odometerReading} {latest.odometerUnit || "km"}
            </dd>
          </div>
        )}
        {latest.completionState && (
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Completion State</dt>
            <dd className="font-semibold">{formatText(latest.completionState)}</dd>
          </div>
        )}
        {latest.completedQuantity != null && (
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Completed Output</dt>
            <dd className="font-medium tabular-nums">
              {latest.completedQuantity} {latest.completedQuantityUnit || ""}
            </dd>
          </div>
        )}
        {latest.workDescription && (
          <div className="sm:col-span-2">
            <dt className="text-slate-500 dark:text-slate-400">Work Summary</dt>
            <dd className="text-slate-700 dark:text-slate-200">{latest.workDescription}</dd>
          </div>
        )}
        {latest.remarks && (
          <div className="sm:col-span-2">
            <dt className="text-slate-500 dark:text-slate-400">Remarks</dt>
            <dd className="text-slate-700 dark:text-slate-200">{latest.remarks}</dd>
          </div>
        )}
      </dl>

      {Array.isArray(latest.damageObservations) && latest.damageObservations.length > 0 && (
        <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-2.5 dark:border-rose-500/30 dark:bg-rose-500/10 space-y-1">
          <span className="font-semibold text-rose-800 dark:text-rose-200 block">
            Damage Observations ({latest.damageObservations.length})
          </span>
          {latest.damageObservations.map((d, i) => (
            <p key={i} className="text-[11px] text-rose-700 dark:text-rose-300">
              [{formatText(d.severity)}] {d.description}
            </p>
          ))}
        </div>
      )}

      {latest.contentHash && (
        <p className="text-[10px] font-mono text-slate-400 truncate">
          Hash: {latest.contentHash}
        </p>
      )}
    </div>
  );
}

export default function AllocationWorkEvidenceSection({ allocation, employees = [], onUpdated }) {
  const { user } = useAccess();
  const canViewReports =
    hasMachineryOperation(user, "MACHINERY_WORK_REPORT_VIEW") ||
    hasMachineryOperation(user, "MACHINERY_SCHEDULE_VIEW") ||
    hasMachineryOperation(user, "MACHINERY_COMPLETION_REVIEW");
  const canResolveDispute = hasMachineryOperation(
    user,
    "MACHINERY_COMPLETION_DISPUTE_RESOLVE"
  );
  const canAppointReplacement = hasMachineryOperation(
    user,
    "MACHINERY_COMPLETION_REVIEW_DELEGATE"
  );

  const [preWork, setPreWork] = useState(null);
  const [completion, setCompletion] = useState(null);
  const [review, setReview] = useState(null);
  const [loading, setLoading] = useState(false);

  const [disputeOpen, setDisputeOpen] = useState(false);
  const [disputeDecision, setDisputeDecision] = useState("DISPUTE_ACCEPT");
  const [disputeRemarks, setDisputeRemarks] = useState("");
  const [disputeKey, setDisputeKey] = useState("");

  const [replaceOpen, setReplaceOpen] = useState(false);
  const [delegateEmployeeId, setDelegateEmployeeId] = useState("");
  const [replaceNote, setReplaceNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadReports = useCallback(async () => {
    if (!allocation?.id || !canViewReports) return;
    setLoading(true);
    try {
      const [preRes, compRes, revRes] = await Promise.allSettled([
        machineryBookingApi.getPreWorkReportApi(allocation.id),
        machineryBookingApi.getCompletionReportApi(allocation.id),
        machineryBookingApi.getCompletionReviewApi(allocation.id),
      ]);
      if (preRes.status === "fulfilled") setPreWork(preRes.value.data);
      if (compRes.status === "fulfilled") setCompletion(compRes.value.data);
      if (revRes.status === "fulfilled") setReview(revRes.value.data);
    } finally {
      setLoading(false);
    }
  }, [allocation?.id, canViewReports]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadReports();
    });
    return () => {
      active = false;
    };
  }, [loadReports]);

  if (!allocation || !canViewReports) return null;

  const isDisputed = allocation.completionReviewStatus === "DISPUTED";
  const needsReplacementOption =
    allocation.workReportRequired && allocation.completionReviewStatus !== "ACCEPTED";

  const handleResolveDispute = async (e) => {
    e.preventDefault();
    if (disputeRemarks.trim().length < 10) {
      toast.error("Remarks must be at least 10 characters");
      return;
    }
    setSubmitting(true);
    try {
      await machineryBookingApi.resolveCompletionDisputeApi({
        allocationId: allocation.id,
        values: {
          decision: disputeDecision,
          remarks: disputeRemarks.trim(),
          idempotencyKey: disputeKey || makeBookingIdempotencyKey("disp"),
        },
      });
      toast.success("Dispute resolution recorded");
      setDisputeOpen(false);
      setDisputeRemarks("");
      loadReports();
      onUpdated?.();
    } catch (err) {
      toast.error(formatBookingErrorMessage(err, "Failed to resolve dispute"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAppointReplacement = async (e) => {
    e.preventDefault();
    if (!delegateEmployeeId || replaceNote.trim().length < 10) {
      toast.error("Select an employee and enter a note (at least 10 characters)");
      return;
    }
    setSubmitting(true);
    try {
      await machineryBookingApi.appointReplacementReviewerApi({
        allocationId: allocation.id,
        values: {
          delegateEmployeeId,
          note: replaceNote.trim(),
        },
      });
      toast.success("Replacement reviewer appointed");
      setReplaceOpen(false);
      setDelegateEmployeeId("");
      setReplaceNote("");
      loadReports();
      onUpdated?.();
    } catch (err) {
      toast.error(formatBookingErrorMessage(err, "Failed to appoint replacement reviewer"));
    } finally {
      setSubmitting(false);
    }
  };

  const reviewRows = Array.isArray(review?.reviews)
    ? review.reviews
    : Array.isArray(review?.items)
    ? review.items
    : [];

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
            Work Evidence & Completion Review (Read-Only Oversight)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Submitted pre-work & completion reports plus independent dispute resolution.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isDisputed && (
            <PermissionLock
              allowed={canResolveDispute}
              reason="Requires MACHINERY_COMPLETION_DISPUTE_RESOLVE operation."
            >
              <button
                type="button"
                onClick={() => {
                  setDisputeKey(makeBookingIdempotencyKey("disp"));
                  setDisputeOpen(true);
                }}
                className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
              >
                <IconScale size={15} />
                <span>Resolve Dispute</span>
              </button>
            </PermissionLock>
          )}
          {needsReplacementOption && (
            <PermissionLock
              allowed={canAppointReplacement}
              reason="Requires MACHINERY_COMPLETION_REVIEW_DELEGATE operation at requesting department."
            >
              <button
                type="button"
                onClick={() => setReplaceOpen(true)}
                className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
              >
                <IconUserPlus size={15} />
                <span>Appoint Replacement Reviewer</span>
              </button>
            </PermissionLock>
          )}
        </div>
      </div>

      {loading && !preWork && !completion ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">Loading work reports...</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ReportSummaryCard title="Pre-Work Report" data={preWork} />
          <ReportSummaryCard title="Completion Report" data={completion} />
        </div>
      )}

      {reviewRows.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-2 text-xs">
          <h4 className="font-semibold text-slate-800 dark:text-white">
            Review Decisions ({reviewRows.length})
          </h4>
          {reviewRows.map((rv, idx) => (
            <div
              key={rv.id || idx}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-2.5 dark:border-slate-700/60"
            >
              <div>
                <span className="font-semibold">{formatText(rv.decision)}</span>
                {rv.remarks && (
                  <p className="text-slate-600 dark:text-slate-300">{rv.remarks}</p>
                )}
              </div>
              <span className="text-[11px] text-slate-500 tabular-nums">
                {formatBookingDateTime(rv.decidedAt || rv.createdAt)}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Dispute Resolution Modal */}
      <ModalBasic
        isOpen={disputeOpen}
        onClose={() => setDisputeOpen(false)}
        title="Resolve Completion Dispute"
        size="sm"
      >
        <form onSubmit={handleResolveDispute} className="p-5 space-y-4">
          <SelectField
            label="Resolution Decision"
            value={disputeDecision}
            onChange={(e) => setDisputeDecision(e.target.value)}
            options={[
              { value: "DISPUTE_ACCEPT", label: "Accept Work & Close Booking" },
              {
                value: "DISPUTE_REQUIRE_CORRECTION",
                label: "Require Correction from Machinery Team",
              },
            ]}
          />
          <TextareaField
            label="Resolution Remarks"
            required
            rows={3}
            value={disputeRemarks}
            onChange={(e) => setDisputeRemarks(e.target.value)}
            placeholder="Explain the evidence verified (min 10 characters)..."
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDisputeOpen(false)}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || disputeRemarks.trim().length < 10}
              className="btn btn-primary btn-sm inline-flex items-center gap-1"
            >
              <IconCheck size={14} />
              <span>Submit Resolution</span>
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Replacement Reviewer Modal */}
      <ModalBasic
        isOpen={replaceOpen}
        onClose={() => setReplaceOpen(false)}
        title="Appoint Replacement Reviewer"
        size="sm"
      >
        <form onSubmit={handleAppointReplacement} className="p-5 space-y-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Used when the original requester and site in-charge are no longer available in the requesting department.
          </p>
          <SelectField
            label="Replacement Reviewer"
            required
            value={delegateEmployeeId}
            onChange={(e) => setDelegateEmployeeId(e.target.value)}
            placeholder="Select Employee"
            options={employees.map((emp) => ({
              value: emp.id,
              label: formatEmployeeLabel(emp),
            }))}
          />
          <TextareaField
            label="Reason / Note"
            required
            rows={3}
            value={replaceNote}
            onChange={(e) => setReplaceNote(e.target.value)}
            placeholder="Why replacement is needed (min 10 characters)..."
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReplaceOpen(false)}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !delegateEmployeeId || replaceNote.trim().length < 10}
              className="btn btn-primary btn-sm"
            >
              Appoint Reviewer
            </button>
          </div>
        </form>
      </ModalBasic>
    </section>
  );
}
