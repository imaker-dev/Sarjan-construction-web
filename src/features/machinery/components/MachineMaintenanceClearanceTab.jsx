import { useCallback, useEffect, useState } from "react";
import {
  IconCertificate,
  IconCheck,
  IconPlus,
  IconRefresh,
  IconShieldCheck,
  IconTool,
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
import machineryComplianceApi from "@store/api/machineryCompliance.api";
import { extractApiError } from "@utils/error.handlers";
import { extractList } from "@utils/api.utils";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";

const makeIdempotencyKey = (prefix) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export default function MachineMaintenanceClearanceTab({ machineId }) {
  const { can } = useAccess();
  const canManage = can({ permissions: [PERMISSIONS.MACHINERY.MACHINE_MANAGE] });
  const canReview = can({ permissions: [PERMISSIONS.MACHINERY.MACHINE_REVIEW] });
  const [loading, setLoading] = useState(true);
  const [loadErrors, setLoadErrors] = useState([]);
  const [readiness, setReadiness] = useState(null);
  const [exams, setExams] = useState([]);
  const [episodes, setEpisodes] = useState([]);
  const [rtsRequests, setRtsRequests] = useState([]);
  const [history, setHistory] = useState([]);
  // { type: "verifyExam" | "closeEpisode" | "acceptRts" | "rejectRts", target }
  const [confirmAction, setConfirmAction] = useState(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const [examModal, setExamModal] = useState(false);
  const [examForm, setExamForm] = useState({
    examinationType: "",
    agencyName: "",
    examinerName: "",
    reportNumber: "",
    examinationAt: "",
    expiryAt: "",
    result: "PASS",
  });

  const [epModal, setEpModal] = useState(false);
  const [epForm, setEpForm] = useState({ reason: "" });

  const [rtsModal, setRtsModal] = useState(false);
  const [rtsReason, setRtsReason] = useState("");

  const loadAll = useCallback(async () => {
    if (!machineId) return;
    setLoading(true);
    setLoadErrors([]);
    try {
      const [rd, ex, ep, rts, hist] = await Promise.allSettled([
        machineryComplianceApi.getMachineReadinessApi(machineId),
        machineryComplianceApi.listExternalExamsApi(machineId, { limit: 25 }),
        machineryComplianceApi.listMaintenanceEpisodesApi(machineId, { limit: 25 }),
        machineryComplianceApi.listRtsRequestsApi(machineId, { limit: 25 }),
        machineryComplianceApi.getCombinedHealthHistoryApi(machineId, { limit: 30 }),
      ]);
      const errs = [];
      if (rd.status === "fulfilled") setReadiness(rd.value.data);
      else errs.push("readiness");
      if (ex.status === "fulfilled") setExams(extractList(ex.value.data, "examinations"));
      else errs.push("external examinations");
      if (ep.status === "fulfilled") setEpisodes(extractList(ep.value.data, "episodes"));
      else errs.push("maintenance episodes");
      if (rts.status === "fulfilled") setRtsRequests(extractList(rts.value.data, "requests"));
      else errs.push("return-to-service requests");
      if (hist.status === "fulfilled") setHistory(extractList(hist.value.data, "events"));
      else errs.push("health history");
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

  const handleRecordExam = async (e) => {
    e.preventDefault();
    try {
      await machineryComplianceApi.createExternalExamApi({
        machineId,
        values: {
          idempotencyKey: makeIdempotencyKey("ext-exam"),
          examinationType: examForm.examinationType.trim(),
          agencyName: examForm.agencyName.trim(),
          examinerName: examForm.examinerName.trim(),
          reportNumber: examForm.reportNumber.trim(),
          examinationAt: new Date(examForm.examinationAt).toISOString(),
          ...(examForm.expiryAt ? { expiryAt: new Date(examForm.expiryAt).toISOString() } : {}),
          result: examForm.result,
        },
      });
      toast.success("External examination recorded");
      setExamModal(false);
      setExamForm({
        examinationType: "",
        agencyName: "",
        examinerName: "",
        reportNumber: "",
        examinationAt: "",
        expiryAt: "",
        result: "PASS",
      });
      loadAll();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to record external examination"));
    }
  };

  const handleOpenEpisode = async (e) => {
    e.preventDefault();
    if (epForm.reason.trim().length < 10) {
      toast.error("Reason must be at least 10 characters");
      return;
    }
    try {
      await machineryComplianceApi.createMaintenanceEpisodeApi({
        machineId,
        values: {
          idempotencyKey: makeIdempotencyKey("maint-ep"),
          reason: epForm.reason.trim(),
        },
      });
      toast.success("Maintenance episode opened");
      setEpModal(false);
      setEpForm({ reason: "" });
      loadAll();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to open maintenance episode"));
    }
  };

  const handleCreateRts = async (e) => {
    e.preventDefault();
    if (rtsReason.trim().length < 10) {
      toast.error("Justification must be at least 10 characters");
      return;
    }
    try {
      await machineryComplianceApi.createRtsRequestApi({
        machineId,
        values: {
          idempotencyKey: makeIdempotencyKey("rts-req"),
          reason: rtsReason.trim(),
        },
      });
      toast.success("Return-to-service request created");
      setRtsModal(false);
      setRtsReason("");
      loadAll();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to create return-to-service request"));
    }
  };

  const executeConfirmedAction = async (notes) => {
    if (!confirmAction) return;
    setConfirmLoading(true);
    try {
      const { type, target } = confirmAction;
      if (type === "verifyExam") {
        await machineryComplianceApi.verifyExternalExamApi({
          machineId,
          examinationId: target.id,
          values: { decision: "VERIFIED", notes },
        });
        toast.success("External examination verified");
      } else if (type === "closeEpisode") {
        await machineryComplianceApi.closeMaintenanceEpisodeApi({
          machineId,
          episodeId: target.id,
          values: { expectedVersion: target.version ?? 1, closeNotes: notes },
        });
        toast.success("Maintenance episode closed");
      } else if (type === "acceptRts" || type === "rejectRts") {
        const decision = type === "acceptRts" ? "ACCEPTED" : "REJECTED";
        await machineryComplianceApi.decideRtsRequestApi({
          machineId,
          requestId: target.id,
          values: { decision, notes },
        });
        toast.success(`Return-to-service ${decision.toLowerCase()}`);
      }
      setConfirmAction(null);
      loadAll();
    } catch (err) {
      toast.error(extractApiError(err, "Action failed"));
    } finally {
      setConfirmLoading(false);
    }
  };

  const isReady = readiness?.state === "READY" || readiness?.state === "READY_WITH_ADVISORY";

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
      {/* Operational Readiness Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <IconShieldCheck
            size={22}
            className={isReady ? "text-emerald-500" : "text-amber-500"}
          />
          <div>
            <h3 className="text-sm font-semibold">Safety & Maintenance Readiness</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {readiness?.blockers?.length
                ? `${readiness.blockers.length} blocker(s) • ${readiness.activeHoldCount ?? 0} active hold(s)`
                : readiness?.caveat || (loading ? "Evaluating readiness..." : "Live clearance check across exams, holds, and maintenance.")}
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
          <StatusBadge
            label={
              readiness?.state === "READY"
                ? "Ready for Work"
                : readiness?.state === "READY_WITH_ADVISORY"
                ? "Ready (With Warnings)"
                : readiness?.state
                ? formatText(readiness.state)
                : "Check Required"
            }
            tone={isReady ? "emerald" : "amber"}
            size="sm"
          />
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
        {/* External Examinations */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[15px] font-semibold flex items-center gap-2">
              <IconCertificate size={16} className="text-indigo-500" />
              <span>External Examinations ({exams.length})</span>
            </h3>
            <PermissionLock
              allowed={canManage}
              permission={PERMISSIONS.MACHINERY.MACHINE_MANAGE}
              reason="Requires permission to record external examinations."
            >
              <button
                type="button"
                onClick={() => setExamModal(true)}
                className="btn btn-outline btn-xs inline-flex items-center gap-1"
              >
                <IconPlus size={13} />
                <span>Record Safety Exam</span>
              </button>
            </PermissionLock>
          </div>
          {loading && !exams.length ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">Loading examinations...</p>
          ) : !exams.length ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">No external examinations recorded.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {exams.map((ex) => (
                <div
                  key={ex.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-700/60 p-3 flex items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-semibold block">{ex.reportNumber || ex.examinationType || "Exam Record"}</span>
                    <span className="text-[11px] text-slate-400">
                      Valid until {ex.expiryAt ? formatDate(ex.expiryAt) : "—"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge
                      label={formatText(ex.verificationStatus || "UNVERIFIED")}
                      tone={ex.verificationStatus === "VERIFIED" ? "emerald" : "amber"}
                      size="xs"
                    />
                    {ex.verificationStatus !== "VERIFIED" && canReview && (
                      <button
                        type="button"
                        title="Verify external examination"
                        aria-label="Verify external examination"
                        onClick={() => setConfirmAction({ type: "verifyExam", target: ex })}
                        className="btn btn-outline btn-xs text-emerald-600"
                      >
                        <IconCheck size={12} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Maintenance Episodes */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[15px] font-semibold flex items-center gap-2">
              <IconTool size={16} className="text-amber-500" />
              <span>Repair & Maintenance Log ({episodes.length})</span>
            </h3>
            <PermissionLock
              allowed={canManage}
              permission={PERMISSIONS.MACHINERY.MACHINE_MANAGE}
              reason="Requires permission to open maintenance episodes."
            >
              <button
                type="button"
                onClick={() => setEpModal(true)}
                className="btn btn-outline btn-xs inline-flex items-center gap-1"
              >
                <IconPlus size={13} />
                <span>Log Repair</span>
              </button>
            </PermissionLock>
          </div>
          {loading && !episodes.length ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">Loading maintenance episodes...</p>
          ) : !episodes.length ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">No maintenance episodes recorded.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {episodes.map((ep) => (
                <div
                  key={ep.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-700/60 p-3 flex items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-semibold block">{ep.reason || "Maintenance"}</span>
                    <span className="text-[11px] text-slate-400">
                      {ep.repairNotes || ep.closeNotes || "—"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge
                      label={formatText(ep.status || "OPEN")}
                      tone={ep.status === "CLOSED" ? "slate" : "amber"}
                      size="xs"
                    />
                    {ep.status !== "CLOSED" && canManage && (
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ type: "closeEpisode", target: ep })}
                        className="btn btn-outline btn-xs"
                      >
                        Close
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Return-to-Service Requests */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-[15px] font-semibold">Return-to-Service Requests ({rtsRequests.length})</h3>
          <PermissionLock
            allowed={canManage}
            permission={PERMISSIONS.MACHINERY.MACHINE_MANAGE}
            reason="Requires permission to request return-to-service."
          >
            <button
              type="button"
              onClick={() => setRtsModal(true)}
              className="btn btn-outline btn-xs inline-flex items-center gap-1"
            >
              <IconPlus size={13} />
              <span>Request Return to Service</span>
            </button>
          </PermissionLock>
        </div>
        {loading && !rtsRequests.length ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">Loading return-to-service requests...</p>
        ) : !rtsRequests.length ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">No return-to-service requests.</p>
        ) : (
          <div className="space-y-2 text-xs">
            {rtsRequests.map((r) => (
              <div
                key={r.id}
                className="rounded-lg border border-slate-200 dark:border-slate-700/60 p-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <span className="font-semibold block">{r.reason || "Return to Service"}</span>
                  <span className="text-[11px] text-slate-400">
                    {formatDate(r.requestedAt || r.createdAt)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge
                    label={formatText(r.status || "PENDING")}
                    tone={
                      r.status === "ACCEPTED"
                        ? "emerald"
                        : r.status === "REJECTED"
                        ? "rose"
                        : "amber"
                    }
                    size="xs"
                  />
                  {r.status === "PENDING" && canReview && (
                    <>
                      <button
                        type="button"
                        title="Accept return-to-service request"
                        aria-label="Accept return-to-service request"
                        onClick={() => setConfirmAction({ type: "acceptRts", target: r })}
                        className="btn btn-outline btn-xs text-emerald-600"
                      >
                        <IconCheck size={12} />
                      </button>
                      <button
                        type="button"
                        title="Reject return-to-service request"
                        aria-label="Reject return-to-service request"
                        onClick={() => setConfirmAction({ type: "rejectRts", target: r })}
                        className="btn btn-outline btn-xs text-rose-500"
                      >
                        <IconX size={12} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Combined Health History */}
      {history.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-3">
          <h3 className="text-[15px] font-semibold">Combined Clearance & Health History</h3>
          <div className="space-y-2 text-xs">
            {history.map((h, i) => (
              <div
                key={h.entityId || h.id || i}
                className="flex justify-between rounded-lg border border-slate-200 dark:border-slate-700/60 p-2.5"
              >
                <span className="font-medium">
                  {formatText(h.kind || h.eventType || "EVENT")}
                  {h.summary ? ` — ${h.summary}` : ""}
                </span>
                <span className="text-slate-400">{formatDate(h.at || h.occurredAt || h.createdAt)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Modals */}
      <ModalBasic isOpen={examModal} onClose={() => setExamModal(false)} title="Record External Examination" size="sm">
        <form onSubmit={handleRecordExam} className="p-6 space-y-4">
          <InputField
            label="Examination Type"
            required
            placeholder="e.g. Annual Load Test (Form 10)"
            value={examForm.examinationType}
            onChange={(e) => setExamForm((p) => ({ ...p, examinationType: e.target.value }))}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <InputField
              label="Agency Name"
              required
              value={examForm.agencyName}
              onChange={(e) => setExamForm((p) => ({ ...p, agencyName: e.target.value }))}
            />
            <InputField
              label="Examiner Name"
              required
              value={examForm.examinerName}
              onChange={(e) => setExamForm((p) => ({ ...p, examinerName: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <InputField
              label="Report Number"
              required
              value={examForm.reportNumber}
              onChange={(e) => setExamForm((p) => ({ ...p, reportNumber: e.target.value }))}
            />
            <SelectField
              label="Result"
              options={[
                { value: "PASS", label: "Pass" },
                { value: "PASS_WITH_CONDITIONS", label: "Pass with Conditions" },
                { value: "LIMITED", label: "Limited" },
                { value: "FAIL", label: "Fail" },
              ]}
              value={examForm.result}
              onChange={(e) => setExamForm((p) => ({ ...p, result: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <InputField
              type="date"
              label="Examination Date"
              required
              value={examForm.examinationAt}
              onChange={(e) => setExamForm((p) => ({ ...p, examinationAt: e.target.value }))}
            />
            <InputField
              type="date"
              label="Expiry Date (Optional)"
              value={examForm.expiryAt}
              onChange={(e) => setExamForm((p) => ({ ...p, expiryAt: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setExamModal(false)} className="btn btn-outline btn-sm">
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Save
            </button>
          </div>
        </form>
      </ModalBasic>

      <ModalBasic isOpen={epModal} onClose={() => setEpModal(false)} title="Open Maintenance Episode" size="sm">
        <form onSubmit={handleOpenEpisode} className="p-6 space-y-4">
          <TextareaField
            label="Reason (min 10 characters)"
            helperText={`${epForm.reason.trim().length}/10 characters minimum`}
            required
            placeholder="e.g. Hydraulic hose leak observed during inspection"
            rows={3}
            value={epForm.reason}
            onChange={(e) => setEpForm({ reason: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEpModal(false)} className="btn btn-outline btn-sm">
              Cancel
            </button>
            <button
              type="submit"
              disabled={epForm.reason.trim().length < 10}
              className="btn btn-primary btn-sm"
            >
              Open Episode
            </button>
          </div>
        </form>
      </ModalBasic>

      <ModalBasic isOpen={rtsModal} onClose={() => setRtsModal(false)} title="Request Return-to-Service" size="sm">
        <form onSubmit={handleCreateRts} className="p-6 space-y-4">
          <TextareaField
            label="Justification / Verification Notes (min 10 characters)"
            helperText={`${rtsReason.trim().length}/10 characters minimum`}
            required
            rows={3}
            value={rtsReason}
            onChange={(e) => setRtsReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRtsModal(false)} className="btn btn-outline btn-sm">
              Cancel
            </button>
            <button
              type="submit"
              disabled={rtsReason.trim().length < 10}
              className="btn btn-primary btn-sm"
            >
              Submit Request
            </button>
          </div>
        </form>
      </ModalBasic>

      <MachineryActionConfirmModal
        isOpen={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={executeConfirmedAction}
        title={
          confirmAction?.type === "verifyExam"
            ? "Verify External Examination"
            : confirmAction?.type === "closeEpisode"
            ? "Close Maintenance Episode"
            : confirmAction?.type === "acceptRts"
            ? "Accept Return-to-Service Request"
            : "Reject Return-to-Service Request"
        }
        description={
          confirmAction?.type === "verifyExam"
            ? "Record verification notes for this statutory examination."
            : confirmAction?.type === "closeEpisode"
            ? "Add closing notes summarizing the repair or outcome."
            : confirmAction?.type === "acceptRts"
            ? "Confirm this machine is safe and cleared to return to service."
            : "Explain why this return-to-service request is being rejected."
        }
        confirmLabel={
          confirmAction?.type === "verifyExam"
            ? "Verify Exam"
            : confirmAction?.type === "closeEpisode"
            ? "Close Episode"
            : confirmAction?.type === "acceptRts"
            ? "Accept RTS"
            : "Reject RTS"
        }
        tone={confirmAction?.type === "rejectRts" ? "danger" : "primary"}
        requireReason
        reasonLabel={confirmAction?.type === "closeEpisode" ? "Close Notes" : "Review Notes"}
        reasonMinLength={5}
        loading={confirmLoading}
      />
    </div>
  );
}
