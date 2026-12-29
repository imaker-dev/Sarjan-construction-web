import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import {
  IconArrowsExchange,
  IconCheck,
  IconEdit,
  IconExternalLink,
  IconHistory,
  IconMessageQuestion,
  IconPlayerPause,
  IconPlayerPlay,
  IconSend,
  IconTractor,
  IconX,
} from "@tabler/icons-react";
import { toast } from "sonner";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import RefreshButton from "@components/ui/RefreshButton";
import StatusBadge from "@components/ui/StatusBadge";
import EntityLink from "@components/ui/EntityLink";
import PermissionLock from "@components/ui/PermissionLock";
import { TextareaField } from "@components/fields/TextareaField";
import MachineryActionConfirmModal from "../../components/MachineryActionConfirmModal";
import RequestFormModal from "../components/RequestFormModal";
import RequestDecisionModal from "../components/RequestDecisionModal";
import { listMachines, listMachineryCategories } from "@store/slices/machinery.slice";
import { listEmployees } from "@store/slices/employee.slice";
import { fetchProjectTeam } from "@store/slices/project.slice";
import { fetchSiteTeam, listSites } from "@store/slices/site.slice";
import { listDepartments } from "@store/slices/department.slice";
import machineryBookingApi from "@store/api/machineryBooking.api";
import useAccess from "@hooks/useAccess";
import { ROLES } from "@constants/roles";
import { extractList } from "@utils/api.utils";
import { ROUTES } from "@constants/routes";
import { formatText } from "@utils/text.utils";
import {
  ALLOCATION_STATUS_LABELS,
  ALLOCATION_STATUS_TONES,
  REQUEST_PRIORITY_TONES,
  REQUEST_PURPOSE_LABELS,
  REQUEST_STATUS_LABELS,
  REQUEST_STATUS_TONES,
  formatBookingDateTime,
  formatBookingErrorMessage,
  makeBookingIdempotencyKey,
} from "../booking.constants";

export default function MachineRequestDetailsPage() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, can, assignments = [] } = useAccess();
  const currentUserId = user?.id || null;
  const currentEmployeeId = user?.employeeId || null;
  const isCompanyAdmin =
    can({ roles: [ROLES.PLATFORM_ADMIN, ROLES.COMPANY_OWNER, ROLES.HO_ADMIN] }) ||
    assignments.some((a) => a.scopeType === "COMPANY" && a.roleKey !== "EMPLOYEE");
  const firstProjectId = assignments.find((a) => a.projectId)?.projectId;
  const firstSiteId = assignments.find((a) => a.siteId)?.siteId;

  const { machines, categories } = useSelector((state) => state.machinery);
  const { sitesData, siteTeam } = useSelector((state) => state.site);
  const { projectTeam } = useSelector((state) => state.project);
  const { departmentsData } = useSelector((state) => state.department);
  const { employeesData } = useSelector((state) => state.employee);
  const sites = useMemo(() => extractList(sitesData), [sitesData]);
  const departments = useMemo(() => extractList(departmentsData), [departmentsData]);
  const employees = useMemo(() => {
    if (isCompanyAdmin) return extractList(employeesData);
    const team = firstProjectId ? projectTeam : siteTeam;
    return extractList(team).map((m) => m.employee || m);
  }, [isCompanyAdmin, employeesData, firstProjectId, projectTeam, siteTeam]);

  const [request, setRequest] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [decisionMode, setDecisionMode] = useState(null);
  const [busy, setBusy] = useState(false);
  const [clarificationAnswer, setClarificationAnswer] = useState("");
  const [altDecisionNote, setAltDecisionNote] = useState("");

  useEffect(() => {
    if (!sites.length) dispatch(listSites());
    if (!departments.length) dispatch(listDepartments());
    if (!machines.length) dispatch(listMachines({ limit: 100 }));
    if (!categories.length) dispatch(listMachineryCategories());
    if (!employees.length) {
      if (isCompanyAdmin) {
        dispatch(listEmployees({ limit: 100 }));
      } else if (firstProjectId) {
        dispatch(fetchProjectTeam({ projectId: firstProjectId }));
      } else if (firstSiteId) {
        dispatch(fetchSiteTeam({ siteId: firstSiteId }));
      }
    }
  }, [dispatch, sites.length, departments.length, machines.length, categories.length, employees.length, isCompanyAdmin, firstProjectId, firstSiteId]);

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [reqRes, histRes] = await Promise.all([
        machineryBookingApi.getRequestApi(id),
        machineryBookingApi.getRequestHistoryApi(id, { limit: 50 }),
      ]);
      setRequest(reqRes.data?.request || reqRes.data);
      setHistory(extractList(histRes.data, "events"));
    } catch (err) {
      setError(formatBookingErrorMessage(err, "Failed to load request details"));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!id) return undefined;
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadData();
    });
    return () => {
      active = false;
    };
  }, [id, loadData]);

  const handleSubmitDraft = async () => {
    if (!request) return;
    setBusy(true);
    try {
      await machineryBookingApi.submitRequestApi({
        id: request.id,
        values: { expectedVersion: request.version ?? 0 },
      });
      toast.success(`Submitted ${request.code} to Machinery queue`);
      loadData();
    } catch (err) {
      toast.error(formatBookingErrorMessage(err, "Failed to submit request"));
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async (reason) => {
    if (!request) return;
    setBusy(true);
    try {
      await machineryBookingApi.cancelRequestApi({
        id: request.id,
        values: {
          expectedVersion: request.version ?? 0,
          ...(reason ? { reason } : {}),
        },
      });
      toast.success(`Cancelled ${request.code}`);
      setCancelOpen(false);
      loadData();
    } catch (err) {
      toast.error(formatBookingErrorMessage(err, "Failed to cancel request"));
    } finally {
      setBusy(false);
    }
  };

  const handleRespondClarification = async (e) => {
    e.preventDefault();
    if (!request || !clarificationAnswer.trim()) return;
    setBusy(true);
    try {
      await machineryBookingApi.respondClarificationApi({
        id: request.id,
        values: {
          expectedVersion: request.version ?? 0,
          answer: clarificationAnswer.trim(),
        },
      });
      toast.success("Clarification response submitted");
      setClarificationAnswer("");
      loadData();
    } catch (err) {
      toast.error(formatBookingErrorMessage(err, "Failed to submit clarification response"));
    } finally {
      setBusy(false);
    }
  };

  const activeAlternative =
    request?.activeAlternative ||
    request?.alternatives?.find((a) => a.status === "PENDING" || a.status === "PROPOSED") ||
    null;

  const handleDecideAlternative = async (decision) => {
    if (!request || !activeAlternative?.id) return;
    setBusy(true);
    try {
      await machineryBookingApi.decideAlternativeApi({
        id: request.id,
        values: {
          alternativeId: activeAlternative.id,
          expectedVersion: request.version ?? 0,
          decision,
          ...(altDecisionNote.trim() ? { note: altDecisionNote.trim() } : {}),
          idempotencyKey: makeBookingIdempotencyKey("alt-dec"),
        },
      });
      toast.success(
        decision === "ACCEPTED" ? "Alternative proposal accepted" : "Alternative declined"
      );
      setAltDecisionNote("");
      loadData();
    } catch (err) {
      toast.error(formatBookingErrorMessage(err, "Failed to record decision"));
    } finally {
      setBusy(false);
    }
  };

  const handleStartReview = async () => {
    if (!request) return;
    setBusy(true);
    try {
      await machineryBookingApi.startReviewApi({
        id: request.id,
        values: {
          expectedVersion: request.version ?? 0,
          idempotencyKey: makeBookingIdempotencyKey("mr-rev"),
        },
      });
      toast.success(`Started review of ${request.code}`);
      loadData();
    } catch (err) {
      toast.error(formatBookingErrorMessage(err, "Failed to start review"));
    } finally {
      setBusy(false);
    }
  };

  const handleResume = async () => {
    if (!request) return;
    setBusy(true);
    try {
      await machineryBookingApi.resumeRequestApi({
        id: request.id,
        values: {
          expectedVersion: request.version ?? 0,
          idempotencyKey: makeBookingIdempotencyKey("mr-resume"),
        },
      });
      toast.success(`Resumed ${request.code}`);
      loadData();
    } catch (err) {
      toast.error(formatBookingErrorMessage(err, "Failed to resume request"));
    } finally {
      setBusy(false);
    }
  };

  const isSelfRequester = Boolean(
    request &&
      ((currentUserId && request.requesterPrincipalId === currentUserId) ||
        (currentEmployeeId &&
          (request.requesterEmployeeId === currentEmployeeId ||
            request.requester?.id === currentEmployeeId)))
  );
  const custodyOpened = Boolean(
    request?.allocation &&
      (request.allocation.custodyOpen || request.allocation.status !== "RESERVED")
  );
  const isDraft = request?.status === "DRAFT";
  const canCancel =
    request &&
    !["CANCELLED", "REJECTED", "EXPIRED"].includes(request.status) &&
    !custodyOpened;
  const canReviewStart = request?.status === "SUBMITTED";
  const canAccept = request && ["SUBMITTED", "UNDER_REVIEW"].includes(request.status);
  const canHold =
    request &&
    ["SUBMITTED", "UNDER_REVIEW", "CLARIFICATION_REQUIRED", "ALTERNATIVE_PROPOSED"].includes(
      request.status
    );
  const canResume = request?.status === "ON_HOLD";
  const canAskClarification =
    request && ["SUBMITTED", "UNDER_REVIEW"].includes(request.status);
  const canProposeAlternative =
    request && ["SUBMITTED", "UNDER_REVIEW"].includes(request.status);
  const canReject =
    request && !["DRAFT", "ACCEPTED", "REJECTED", "CANCELLED", "EXPIRED"].includes(request.status);

  return (
    <div className="space-y-6 pb-12">
      <PageHeaderBanner
        title={request?.workTitle || (loading ? "Loading Request..." : "Request Not Found")}
        breadcrumbs={[
          { label: "Machinery", to: ROUTES.MACHINERY.ROOT },
          { label: "Requests", to: ROUTES.MACHINERY.REQUESTS },
          { label: request?.code || "Details" },
        ]}
        actions={
          request ? (
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                label={formatText(request.priority || "NORMAL")}
                tone={REQUEST_PRIORITY_TONES[request.priority] || "blue"}
                size="sm"
              />
              <StatusBadge
                label={REQUEST_STATUS_LABELS[request.status] || formatText(request.status || "DRAFT")}
                tone={REQUEST_STATUS_TONES[request.status] || "slate"}
                size="md"
                pop
              />
            </div>
          ) : null
        }
      />

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 flex items-center justify-between gap-2">
          <span>{error}</span>
          <button type="button" onClick={loadData} className="underline font-semibold">
            Retry
          </button>
        </div>
      )}

      {!loading && !request && !error ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-700/60 dark:bg-[#1C2536]">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            This machine request was not found or is outside your scope.
          </p>
          <button
            type="button"
            onClick={() => navigate(ROUTES.MACHINERY.REQUESTS)}
            className="btn btn-primary btn-sm mt-4"
          >
            Back to Requests
          </button>
        </div>
      ) : request ? (
        <>
          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700/60 dark:bg-[#1C2536]">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {request.submittedAt
                ? `Submitted ${formatBookingDateTime(request.submittedAt)}`
                : "Draft — submit when ready for review"}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {isDraft && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setEditOpen(true)}
                    className="btn btn-outline btn-sm h-9 inline-flex items-center gap-1.5"
                  >
                    <IconEdit size={15} />
                    <span>Edit Draft</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSubmitDraft}
                    className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
                  >
                    <IconSend size={15} />
                    <span>Submit Request</span>
                  </button>
                </>
              )}
              {canReviewStart && (
                <PermissionLock
                  allowed={!isSelfRequester}
                  reason="You cannot review your own request. Ask another team member to review it."
                >
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleStartReview}
                    className="btn btn-outline btn-sm h-9 inline-flex items-center gap-1.5"
                  >
                    <IconPlayerPlay size={15} />
                    <span>Start Review</span>
                  </button>
                </PermissionLock>
              )}
              {canAccept && (
                <PermissionLock
                  allowed={!isSelfRequester}
                  reason="You cannot approve your own request. Ask another team member to review it."
                >
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setDecisionMode("accept")}
                    className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
                  >
                    <IconCheck size={15} />
                    <span>Accept & Reserve</span>
                  </button>
                </PermissionLock>
              )}
              {canProposeAlternative && (
                <PermissionLock
                  allowed={!isSelfRequester}
                  reason="You cannot propose alternatives on your own request."
                >
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setDecisionMode("alternative")}
                    className="btn btn-outline btn-sm h-9 inline-flex items-center gap-1.5"
                  >
                    <IconArrowsExchange size={15} />
                    <span>Propose Alternative</span>
                  </button>
                </PermissionLock>
              )}
              {canAskClarification && (
                <PermissionLock
                  allowed={!isSelfRequester}
                  reason="You cannot request clarification on your own request."
                >
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setDecisionMode("clarification")}
                    className="btn btn-outline btn-sm h-9 inline-flex items-center gap-1.5"
                  >
                    <IconMessageQuestion size={15} />
                    <span>Ask Clarification</span>
                  </button>
                </PermissionLock>
              )}
              {canHold && (
                <PermissionLock
                  allowed={!isSelfRequester}
                  reason="You cannot place your own request on hold."
                >
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setDecisionMode("hold")}
                    className="btn btn-outline btn-sm h-9 text-amber-700 dark:text-amber-300 inline-flex items-center gap-1.5"
                  >
                    <IconPlayerPause size={15} />
                    <span>Hold</span>
                  </button>
                </PermissionLock>
              )}
              {canResume && (
                <PermissionLock
                  allowed={!isSelfRequester}
                  reason="You cannot resume your own request."
                >
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleResume}
                    className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
                  >
                    <IconPlayerPlay size={15} />
                    <span>Resume</span>
                  </button>
                </PermissionLock>
              )}
              {canReject && (
                <PermissionLock
                  allowed={!isSelfRequester}
                  reason="You cannot reject your own request."
                >
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setDecisionMode("reject")}
                    className="btn btn-outline btn-sm h-9 text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5"
                  >
                    <IconX size={15} />
                    <span>Reject</span>
                  </button>
                </PermissionLock>
              )}
              {canCancel && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setCancelOpen(true)}
                  className="btn btn-outline btn-sm h-9 text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5"
                >
                  <IconX size={15} />
                  <span>Cancel</span>
                </button>
              )}
              <RefreshButton
                onClick={loadData}
                loading={loading}
                className="h-9 w-9 inline-flex items-center justify-center border border-slate-200 dark:border-slate-700/60"
              />
            </div>
          </div>

          {/* Clarification Response Banner */}
          {request.status === "CLARIFICATION_REQUIRED" && (
            <form
              onSubmit={handleRespondClarification}
              className="rounded-xl border border-amber-200 bg-amber-50/70 p-5 space-y-3 dark:border-amber-500/30 dark:bg-amber-500/10"
            >
              <h3 className="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
                <IconMessageQuestion size={17} />
                <span>Clarification Requested by Machinery Team</span>
              </h3>
              {request.clarificationQuestion && (
                <p className="text-xs text-amber-800 dark:text-amber-200">
                  {request.clarificationQuestion}
                </p>
              )}
              <TextareaField
                label="Your Response"
                required
                rows={3}
                value={clarificationAnswer}
                onChange={(e) => setClarificationAnswer(e.target.value)}
                placeholder="Provide the requested details..."
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busy || !clarificationAnswer.trim()}
                  className="btn btn-primary btn-sm"
                >
                  Send Response
                </button>
              </div>
            </form>
          )}

          {/* Alternative Proposal Consent Banner */}
          {request.status === "ALTERNATIVE_PROPOSED" && activeAlternative && (
            <section className="rounded-xl border border-purple-200 bg-purple-50/70 p-5 space-y-3 dark:border-purple-500/30 dark:bg-purple-500/10">
              <h3 className="text-sm font-semibold text-purple-900 dark:text-purple-200">
                Alternative Schedule / Machine Proposed
              </h3>
              <p className="text-xs text-purple-800 dark:text-purple-200">
                {activeAlternative.machine?.name ? (
                  <>
                    Proposed machine:{" "}
                    {activeAlternative.machine.id ? (
                      <EntityLink
                        type="machine"
                        id={activeAlternative.machine.id}
                        className="font-semibold"
                      >
                        {activeAlternative.machine.name}
                        {activeAlternative.machine.code ? ` (${activeAlternative.machine.code})` : ""}
                      </EntityLink>
                    ) : (
                      <strong>
                        {activeAlternative.machine.name}
                        {activeAlternative.machine.code ? ` (${activeAlternative.machine.code})` : ""}
                      </strong>
                    )}
                    {" • "}
                  </>
                ) : null}
                Proposed time:{" "}
                <strong>
                  {formatBookingDateTime(activeAlternative.proposedStartAt)} →{" "}
                  {formatBookingDateTime(activeAlternative.proposedEndAt)}
                </strong>
                {activeAlternative.note ? ` — ${activeAlternative.note}` : ""}
              </p>
              <TextareaField
                label="Note (Optional)"
                rows={2}
                value={altDecisionNote}
                onChange={(e) => setAltDecisionNote(e.target.value)}
              />
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDecideAlternative("DECLINED")}
                  className="btn btn-outline btn-sm text-rose-600 inline-flex items-center gap-1"
                >
                  <IconX size={14} />
                  <span>Decline</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDecideAlternative("ACCEPTED")}
                  className="btn btn-primary btn-sm inline-flex items-center gap-1"
                >
                  <IconCheck size={14} />
                  <span>Accept Alternative</span>
                </button>
              </div>
            </section>
          )}

          {/* Main Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="lg:col-span-2 space-y-6">
              {/* Enriched Machine Preview Card(s) */}
              {[
                request.machine?.id
                  ? { label: "Requested Machine", data: request.machine }
                  : null,
                request.decidedMachine?.id &&
                request.decidedMachine.id !== request.machine?.id
                  ? { label: "Assigned Machine", data: request.decidedMachine }
                  : null,
              ]
                .filter(Boolean)
                .map(({ label, data: m }) => {
                  const makeModel = [m.manufacturer, m.model].filter(Boolean).join(" ");
                  const cond = m.initialCondition;
                  const condTone =
                    cond === "NEW" || cond === "GOOD"
                      ? "emerald"
                      : cond === "FAIR"
                      ? "amber"
                      : "rose";
                  return (
                    <div
                      key={`${label}-${m.id}`}
                      className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536]"
                    >
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                          {label}
                        </h3>
                        <EntityLink
                          type="machine"
                          id={m.id}
                          className="inline-flex items-center gap-1 text-xs font-medium"
                        >
                          <span>Open Machine</span>
                          <IconExternalLink size={13} />
                        </EntityLink>
                      </div>

                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                        {m.primaryPhotoUrl ? (
                          <a
                            href={m.primaryPhotoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block h-28 w-full shrink-0 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 sm:w-40"
                            title="Open full-size photo"
                          >
                            <img
                              src={m.primaryPhotoUrl}
                              alt={m.name || "Machine"}
                              className="h-full w-full object-cover"
                            />
                          </a>
                        ) : (
                          <div className="flex h-28 w-full shrink-0 items-center justify-center rounded-xl bg-slate-50/70 text-slate-400 dark:bg-slate-800/35 sm:w-40">
                            <IconTractor size={28} />
                          </div>
                        )}

                        <div className="min-w-0 flex-1 space-y-2.5">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                                {m.name}
                              </span>
                              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                {m.code}
                              </code>
                              {m.energyType && (
                                <StatusBadge label={formatText(m.energyType)} tone="slate" size="xs" />
                              )}
                              {cond && (
                                <StatusBadge label={formatText(cond)} tone={condTone} size="xs" />
                              )}
                              {m.registerState === "ACTIVE_ENTRY" && (
                                <StatusBadge label="Active in Fleet" tone="emerald" size="xs" />
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {[m.categoryName || m.category?.name, makeModel, m.manufacturingYear]
                                .filter(Boolean)
                                .join(" • ") || "—"}
                            </p>
                          </div>

                          <dl className="grid grid-cols-1 gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2 lg:grid-cols-3">
                            <div>
                              <dt className="text-[11px] text-slate-400">Serial Number</dt>
                              <dd className="font-mono font-medium text-slate-700 dark:text-slate-200">
                                {m.serialNumber || "—"}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[11px] text-slate-400">Ownership</dt>
                              <dd className="font-medium text-slate-700 dark:text-slate-200">
                                {m.ownershipType ? formatText(m.ownershipType) : "—"}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[11px] text-slate-400">Meter</dt>
                              <dd className="font-medium text-slate-700 dark:text-slate-200 tabular-nums">
                                {m.hasHourMeter && m.initialHourMeterReading != null
                                  ? `${Number(m.initialHourMeterReading).toLocaleString()} hrs`
                                  : m.hasOdometer && m.initialOdometerReading != null
                                  ? `${Number(m.initialOdometerReading).toLocaleString()} km`
                                  : "—"}
                              </dd>
                            </div>
                          </dl>
                        </div>
                      </div>
                    </div>
                  );
                })}

              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-4">
                <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                  Request Details
                </h3>
                <dl className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Site</dt>
                    <dd className="mt-0.5 font-semibold">
                      {request.site?.id ? (
                        <EntityLink type="site" id={request.site.id}>
                          {request.site.name} ({request.site.code})
                        </EntityLink>
                      ) : (
                        "—"
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Requesting Department</dt>
                    <dd className="mt-0.5 font-semibold">
                      {request.requestingDepartment?.id ? (
                        <EntityLink type="department" id={request.requestingDepartment.id}>
                          {request.requestingDepartment.name}
                        </EntityLink>
                      ) : (
                        "—"
                      )}
                    </dd>
                  </div>
                  {request.machineryDepartment?.id && (
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Machinery Department</dt>
                      <dd className="mt-0.5 font-semibold">
                        <EntityLink type="department" id={request.machineryDepartment.id}>
                          {request.machineryDepartment.name}
                        </EntityLink>
                      </dd>
                    </div>
                  )}
                  {request.requester?.id && (
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Requested By</dt>
                      <dd className="mt-0.5 font-semibold">
                        <EntityLink type="employee" id={request.requester.id}>
                          {request.requester.displayName}
                          {request.requester.employeeCode ? ` (${request.requester.employeeCode})` : ""}
                        </EntityLink>
                      </dd>
                    </div>
                  )}
                  {request.responsibleEmployee?.id && (
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Site In-Charge</dt>
                      <dd className="mt-0.5 font-semibold">
                        <EntityLink type="employee" id={request.responsibleEmployee.id}>
                          {request.responsibleEmployee.displayName}
                          {request.responsibleEmployee.employeeCode
                            ? ` (${request.responsibleEmployee.employeeCode})`
                            : ""}
                        </EntityLink>
                      </dd>
                    </div>
                  )}
                  {request.supervisorEmployee?.id && (
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Work Supervisor</dt>
                      <dd className="mt-0.5 font-semibold">
                        <EntityLink type="employee" id={request.supervisorEmployee.id}>
                          {request.supervisorEmployee.displayName}
                          {request.supervisorEmployee.employeeCode
                            ? ` (${request.supervisorEmployee.employeeCode})`
                            : ""}
                        </EntityLink>
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Target</dt>
                    <dd className="mt-0.5 font-semibold">
                      {request.machine?.id ? (
                        <EntityLink type="machine" id={request.machine.id}>
                          {request.machine.name} ({request.machine.code})
                        </EntityLink>
                      ) : request.category?.id ? (
                        <EntityLink type="machineryCategory" id={request.category.id}>
                          {request.category.name}
                        </EntityLink>
                      ) : (
                        request.category?.name || formatText(request.selectionMode || "CATEGORY")
                      )}
                    </dd>
                  </div>
                  {request.decidedMachine?.id && (
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Assigned Machine</dt>
                      <dd className="mt-0.5 font-semibold">
                        <EntityLink type="machine" id={request.decidedMachine.id}>
                          {request.decidedMachine.name} ({request.decidedMachine.code})
                        </EntityLink>
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Purpose</dt>
                    <dd className="mt-0.5 font-semibold">
                      {REQUEST_PURPOSE_LABELS[request.purpose] || formatText(request.purpose)}
                      {request.purposeDetails ? ` — ${request.purposeDetails}` : ""}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Requested Start</dt>
                    <dd className="mt-0.5 font-medium tabular-nums">
                      {formatBookingDateTime(request.requestedStartAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Requested End</dt>
                    <dd className="mt-0.5 font-medium tabular-nums">
                      {formatBookingDateTime(request.requestedEndAt)}
                    </dd>
                  </div>
                  {request.estimatedProductiveMinutes != null && (
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Estimated Work Time</dt>
                      <dd className="mt-0.5 font-medium tabular-nums">
                        {request.estimatedProductiveMinutes} mins
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Operator Required</dt>
                    <dd className="mt-0.5 font-semibold">
                      {request.operatorRequired ? "Yes" : "No"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Work Location</dt>
                    <dd className="mt-0.5 font-medium">
                      {[
                        request.workLocation?.zone || request.workZone,
                        request.workLocation?.block || request.workBlock,
                        request.workLocation?.floor,
                        request.workLocation?.landmark || request.workLandmark,
                      ]
                        .filter(Boolean)
                        .join(" • ") || "—"}
                      {request.workLocation?.gpsLat != null &&
                        request.workLocation?.gpsLng != null && (
                          <a
                            href={`https://maps.google.com/?q=${request.workLocation.gpsLat},${request.workLocation.gpsLng}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ml-2 text-indigo-600 hover:underline dark:text-indigo-400"
                          >
                            Map ({request.workLocation.gpsLat.toFixed(4)},{" "}
                            {request.workLocation.gpsLng.toFixed(4)})
                          </a>
                        )}
                    </dd>
                  </div>
                  {request.workQuantity != null && (
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Estimated Output</dt>
                      <dd className="mt-0.5 font-semibold tabular-nums">
                        {Number(request.workQuantity).toLocaleString()}{" "}
                        {request.workQuantityUnit || ""}
                      </dd>
                    </div>
                  )}
                  {request.capacityRequirement?.capacityValue != null && (
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Minimum Capacity</dt>
                      <dd className="mt-0.5 font-semibold tabular-nums">
                        {Number(request.capacityRequirement.capacityValue).toLocaleString()}{" "}
                        {request.capacityRequirement.capacityUnit || ""}
                      </dd>
                    </div>
                  )}
                  {Array.isArray(request.attachmentRequirement?.items) &&
                    request.attachmentRequirement.items.length > 0 && (
                      <div className="sm:col-span-2">
                        <dt className="text-slate-500 dark:text-slate-400">
                          Required Attachments / Accessories
                        </dt>
                        <dd className="mt-1 flex flex-wrap gap-1.5">
                          {request.attachmentRequirement.items.map((item) => (
                            <span
                              key={item.attachmentTypeKey}
                              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium dark:border-slate-700 dark:bg-slate-800/60"
                            >
                              {formatText(item.attachmentTypeKey)} × {item.count}
                            </span>
                          ))}
                        </dd>
                      </div>
                    )}
                  {request.workDescription && (
                    <div className="sm:col-span-2">
                      <dt className="text-slate-500 dark:text-slate-400">Description</dt>
                      <dd className="mt-0.5 text-slate-700 dark:text-slate-200">
                        {request.workDescription}
                      </dd>
                    </div>
                  )}
                  {request.justification && (
                    <div className="sm:col-span-2">
                      <dt className="text-slate-500 dark:text-slate-400">Justification</dt>
                      <dd className="mt-0.5 text-slate-700 dark:text-slate-200">
                        {request.justification}
                      </dd>
                    </div>
                  )}
                  {request.remarks && (
                    <div className="sm:col-span-2">
                      <dt className="text-slate-500 dark:text-slate-400">Remarks</dt>
                      <dd className="mt-0.5 text-slate-700 dark:text-slate-200">
                        {request.remarks}
                      </dd>
                    </div>
                  )}
                  {Array.isArray(request.attachmentDocumentIds) &&
                    request.attachmentDocumentIds.length > 0 && (
                      <div className="sm:col-span-2">
                        <dt className="text-slate-500 dark:text-slate-400">
                          Supporting Documents
                        </dt>
                        <dd className="mt-1 flex flex-wrap gap-1.5">
                          {request.attachmentDocumentIds.map((docId, i) => (
                            <span
                              key={docId}
                              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium dark:border-slate-700 dark:bg-slate-800/60"
                            >
                              Attachment #{i + 1}
                            </span>
                          ))}
                        </dd>
                      </div>
                    )}
                </dl>
              </div>

              {request.allocation && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-5 dark:border-emerald-500/30 dark:bg-emerald-500/10 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                      Approved Booking — {request.allocation.code}
                    </h3>
                    <div className="flex items-center gap-2">
                      <StatusBadge
                        label={
                          ALLOCATION_STATUS_LABELS[request.allocation.status] ||
                          formatText(request.allocation.status || "RESERVED")
                        }
                        tone={ALLOCATION_STATUS_TONES[request.allocation.status] || "blue"}
                        size="xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          navigate(
                            ROUTES.MACHINERY.ALLOCATION_DETAILS.replace(
                              ":id",
                              request.allocation.id
                            )
                          )
                        }
                        className="btn btn-outline btn-xs"
                      >
                        Manage Handover & Return
                      </button>
                    </div>
                  </div>
                  <p className="text-emerald-800 dark:text-emerald-200 tabular-nums">
                    {formatBookingDateTime(request.allocation.reservedStartAt)} →{" "}
                    {formatBookingDateTime(request.allocation.reservedEndAt)}
                  </p>
                </div>
              )}
            </section>

            {/* Event History */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-3 h-fit">
              <h3 className="flex items-center gap-2 text-[15px] font-semibold text-slate-800 dark:text-white">
                <IconHistory size={16} className="text-indigo-500" />
                <span>Activity Log ({history.length})</span>
              </h3>
              {!history.length ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">No activity yet.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {history.map((ev, idx) => (
                    <div
                      key={ev.id || idx}
                      className="rounded-lg bg-slate-50/70 p-3 dark:bg-slate-800/35"
                    >
                      <div className="flex items-center justify-between gap-2 font-semibold">
                        <span>{formatText(ev.type || ev.eventType || ev.action || "EVENT")}</span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatBookingDateTime(ev.occurredAt || ev.createdAt)}
                        </span>
                      </div>
                      {ev.actor?.displayName && (
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          by{" "}
                          {ev.actor.employeeId ? (
                            <EntityLink type="employee" id={ev.actor.employeeId}>
                              {ev.actor.displayName}
                            </EntityLink>
                          ) : (
                            <span className="font-medium text-slate-600 dark:text-slate-300">
                              {ev.actor.displayName}
                            </span>
                          )}
                        </p>
                      )}
                      {(ev.reason || ev.note) && (
                        <p className="mt-1 text-slate-600 dark:text-slate-300">
                          {ev.reason || ev.note}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      ) : null}

      <RequestFormModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        editing={request}
        sites={sites}
        departments={departments}
        machines={machines}
        categories={categories}
        onSaved={loadData}
      />

      <MachineryActionConfirmModal
        isOpen={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={handleCancel}
        title="Cancel Machine Request"
        description={`Cancel request ${request?.code || ""}?`}
        confirmLabel="Cancel Request"
        tone="danger"
        requireReason={!isDraft}
        showReason
        reasonMinLength={isDraft ? 0 : 10}
        loading={busy}
      />

      <RequestDecisionModal
        mode={decisionMode}
        request={request}
        machines={machines}
        employees={employees}
        onClose={() => setDecisionMode(null)}
        onDone={loadData}
      />
    </div>
  );
}
