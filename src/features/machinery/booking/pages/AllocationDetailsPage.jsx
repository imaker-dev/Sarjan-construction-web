import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import {
  IconArrowBackUp,
  IconCalendarTime,
  IconCheck,
  IconClockPlus,
  IconHistory,
  IconPlayerPlay,
  IconPlayerStop,
  IconTruckDelivery,
  IconUserCog,
  IconX,
} from "@tabler/icons-react";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import RefreshButton from "@components/ui/RefreshButton";
import StatusBadge from "@components/ui/StatusBadge";
import EntityLink from "@components/ui/EntityLink";
import PermissionLock from "@components/ui/PermissionLock";
import AllocationActionModal from "../components/AllocationActionModal";
import AllocationWorkEvidenceSection from "../components/AllocationWorkEvidenceSection";
import { listEmployees } from "@store/slices/employee.slice";
import { fetchProjectTeam } from "@store/slices/project.slice";
import { fetchSiteTeam } from "@store/slices/site.slice";
import machineryBookingApi from "@store/api/machineryBooking.api";
import useAccess from "@hooks/useAccess";
import { ROLES } from "@constants/roles";
import { extractList } from "@utils/api.utils";
import { ROUTES } from "@constants/routes";
import { formatText } from "@utils/text.utils";
import {
  ALLOCATION_STATUS_LABELS,
  ALLOCATION_STATUS_TONES,
  formatBookingDateTime,
  formatBookingErrorMessage,
} from "../booking.constants";

const CUSTODY_STEPS = [
  { key: "RESERVED", label: "Reserved" },
  { key: "HANDED_OVER", label: "Handed Over" },
  { key: "IN_USE", label: "In Use" },
  { key: "WORK_FINISHED", label: "Work Finished" },
  { key: "RETURN_SUBMITTED", label: "Return Submitted" },
  { key: "COMPLETED", label: "Completed" },
];

function currentStepIndex(a) {
  if (!a) return -1;
  if (a.status === "COMPLETED") return 5;
  if (a.returnedAt || a.returnPendingConfirmation) return 4;
  if (a.workFinishedAt || a.workFinishedPendingReturn) return 3;
  if (a.status === "IN_USE") return 2;
  if (a.status === "HANDED_OVER") return 1;
  if (a.status === "RESERVED") return 0;
  return -1;
}

export default function AllocationDetailsPage() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, can, assignments = [] } = useAccess();
  const currentUserId = user?.id || null;
  const isCompanyAdmin =
    can({ roles: [ROLES.PLATFORM_ADMIN, ROLES.COMPANY_OWNER, ROLES.HO_ADMIN] }) ||
    assignments.some((a) => a.scopeType === "COMPANY" && a.roleKey !== "EMPLOYEE");
  const firstProjectId = assignments.find((a) => a.projectId)?.projectId;
  const firstSiteId = assignments.find((a) => a.siteId)?.siteId;

  const { employeesData } = useSelector((state) => state.employee);
  const { projectTeam } = useSelector((state) => state.project);
  const { siteTeam } = useSelector((state) => state.site);
  const employees = useMemo(() => {
    if (isCompanyAdmin) return extractList(employeesData);
    const team = firstProjectId ? projectTeam : siteTeam;
    return extractList(team).map((m) => m.employee || m);
  }, [isCompanyAdmin, employeesData, firstProjectId, projectTeam, siteTeam]);

  const [allocation, setAllocation] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionMode, setActionMode] = useState(null);

  useEffect(() => {
    if (employees.length) return;
    if (isCompanyAdmin) {
      dispatch(listEmployees({ limit: 100 }));
    } else if (firstProjectId) {
      dispatch(fetchProjectTeam({ projectId: firstProjectId }));
    } else if (firstSiteId) {
      dispatch(fetchSiteTeam({ siteId: firstSiteId }));
    }
  }, [dispatch, employees.length, isCompanyAdmin, firstProjectId, firstSiteId]);

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [alRes, histRes] = await Promise.all([
        machineryBookingApi.getAllocationApi(id),
        machineryBookingApi.getAllocationHistoryApi(id, { limit: 50 }),
      ]);
      setAllocation(alRes.data?.allocation || alRes.data);
      setHistory(extractList(histRes.data, "events"));
    } catch (err) {
      setError(formatBookingErrorMessage(err, "Failed to load allocation details"));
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

  const a = allocation;
  const stepIdx = currentStepIndex(a);
  const isReserved = a?.status === "RESERVED";
  const isHandedOver = a?.status === "HANDED_OVER";
  const isInUse = a?.status === "IN_USE";
  const isCustodyOpen = Boolean(a && (a.custodyOpen || isHandedOver || isInUse));
  const isReturnSubmitted = Boolean(a && (a.returnedAt || a.returnPendingConfirmation));
  const isWorkFinished = Boolean(a && (a.workFinishedAt || a.workFinishedPendingReturn));
  const isSelfReturnSubmitter = Boolean(
    currentUserId && a?.returnedByPrincipalId && a.returnedByPrincipalId === currentUserId
  );
  const hasPendingExtension = Boolean(a?.requestedEndAtExtension);
  const isTerminal =
    a && ["COMPLETED", "RELEASED", "NO_SHOW", "CANCELLED"].includes(a.status);

  return (
    <div className="space-y-6 pb-12">
      <PageHeaderBanner
        title={a ? `Booking ${a.code}` : loading ? "Loading Booking..." : "Booking Not Found"}
        breadcrumbs={[
          { label: "Machinery", to: ROUTES.MACHINERY.ROOT },
          { label: "Bookings & Handovers", to: ROUTES.MACHINERY.ALLOCATIONS },
          { label: a?.code || "Details" },
        ]}
        actions={
          a ? (
            <div className="flex flex-wrap items-center gap-2">
              {a.overdue && (
                <StatusBadge label="Overdue Return" tone="rose" size="sm" pop />
              )}
              {a.returnPendingConfirmation && (
                <StatusBadge label="Return Pending Confirmation" tone="amber" size="sm" />
              )}
              {!a.returnPendingConfirmation && a.workFinishedPendingReturn && (
                <StatusBadge label="Work Done — Return Pending" tone="amber" size="sm" />
              )}
              {a.custodyOpen && (
                <StatusBadge label="On Site (Checked Out)" tone="indigo" size="sm" />
              )}
              <StatusBadge
                label={ALLOCATION_STATUS_LABELS[a.status] || formatText(a.status || "RESERVED")}
                tone={ALLOCATION_STATUS_TONES[a.status] || "slate"}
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

      {!loading && !a && !error ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-700/60 dark:bg-[#1C2536]">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            This allocation was not found or is outside your access scope.
          </p>
          <button
            type="button"
            onClick={() => navigate(ROUTES.MACHINERY.ALLOCATIONS)}
            className="btn btn-primary btn-sm mt-4"
          >
            Back to Allocations
          </button>
        </div>
      ) : a ? (
        <>
          {/* Custody Lifecycle Stepper */}
          {stepIdx >= 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536]">
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                {CUSTODY_STEPS.map((s, idx) => {
                  const done = idx < stepIdx;
                  const current = idx === stepIdx;
                  return (
                    <div key={s.key} className="flex items-center gap-2">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                          done || current
                            ? "bg-indigo-600 text-white"
                            : "bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-300"
                        }`}
                      >
                        {done ? <IconCheck size={13} /> : idx + 1}
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          current
                            ? "text-indigo-700 dark:text-indigo-300"
                            : done
                            ? "text-slate-800 dark:text-slate-200"
                            : "text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        {s.label}
                      </span>
                      {idx < CUSTODY_STEPS.length - 1 && (
                        <span className="hidden sm:inline-block h-px w-6 bg-slate-200 dark:bg-slate-700" />
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700/60 dark:bg-[#1C2536]">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isHandedOver
                ? "Click Start Work when operations begin on site."
                : isReserved
                ? "Ready for handover to site."
                : isTerminal
                ? "This booking is closed."
                : "Manage active handover and return below."}
              {a.requestId && (
                <>
                  {" "}•{" "}
                  <button
                    type="button"
                    onClick={() =>
                      navigate(ROUTES.MACHINERY.REQUEST_DETAILS.replace(":id", a.requestId))
                    }
                    className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    View Request
                    {a.requestCode || a.request?.code
                      ? ` (${a.requestCode || a.request?.code})`
                      : ""}
                  </button>
                </>
              )}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              {isReserved && (
                <>
                  <button
                    type="button"
                    onClick={() => setActionMode("handover")}
                    className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
                  >
                    <IconTruckDelivery size={15} />
                    <span>Handover</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActionMode("reschedule")}
                    className="btn btn-outline btn-sm h-9 inline-flex items-center gap-1.5"
                  >
                    <IconCalendarTime size={15} />
                    <span>Reschedule</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActionMode("release")}
                    className="btn btn-outline btn-sm h-9 text-amber-700 dark:text-amber-300"
                  >
                    Release
                  </button>
                  <button
                    type="button"
                    onClick={() => setActionMode("noShow")}
                    className="btn btn-outline btn-sm h-9 text-amber-700 dark:text-amber-300"
                  >
                    No-Show
                  </button>
                  <button
                    type="button"
                    onClick={() => setActionMode("cancel")}
                    className="btn btn-outline btn-sm h-9 text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5"
                  >
                    <IconX size={15} />
                    <span>Cancel</span>
                  </button>
                </>
              )}

              {isHandedOver && (
                <button
                  type="button"
                  onClick={() => setActionMode("start")}
                  className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
                >
                  <IconPlayerPlay size={15} />
                  <span>Start Work</span>
                </button>
              )}

              {isInUse && !isWorkFinished && (
                <button
                  type="button"
                  onClick={() => setActionMode("workFinish")}
                  className="btn btn-outline btn-sm h-9 inline-flex items-center gap-1.5"
                >
                  <IconPlayerStop size={15} />
                  <span>Finish Work</span>
                </button>
              )}

              {isCustodyOpen && !isReturnSubmitted && (
                <>
                  <button
                    type="button"
                    onClick={() => setActionMode("extensionRequest")}
                    className="btn btn-outline btn-sm h-9 inline-flex items-center gap-1.5"
                  >
                    <IconClockPlus size={15} />
                    <span>Request Extension</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActionMode("returnSubmit")}
                    className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
                  >
                    <IconArrowBackUp size={15} />
                    <span>Submit Return</span>
                  </button>
                </>
              )}

              {isReturnSubmitted && a.status !== "COMPLETED" && (
                <PermissionLock
                  allowed={!isSelfReturnSubmitter}
                  reason="Another team member must confirm this return because you submitted it."
                >
                  <button
                    type="button"
                    onClick={() => setActionMode("returnConfirm")}
                    className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
                  >
                    <IconCheck size={15} />
                    <span>Confirm Return</span>
                  </button>
                </PermissionLock>
              )}

              {!isTerminal && (
                <button
                  type="button"
                  onClick={() => setActionMode("operator")}
                  className="btn btn-outline btn-sm h-9 inline-flex items-center gap-1.5"
                >
                  <IconUserCog size={15} />
                  <span>Operator</span>
                </button>
              )}

              <RefreshButton
                onClick={loadData}
                loading={loading}
                className="h-9 w-9 inline-flex items-center justify-center border border-slate-200 dark:border-slate-700/60"
              />
            </div>
          </div>

          {/* Pending Extension Banner */}
          {hasPendingExtension && isCustodyOpen && (
            <section className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-500/30 dark:bg-amber-500/10 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-amber-900 dark:text-amber-200">
                <span className="font-semibold block">Extension Request Pending</span>
                <span>
                  Requested new end time:{" "}
                  <strong className="tabular-nums">
                    {formatBookingDateTime(a.requestedEndAtExtension)}
                  </strong>
                  {" "}(current end:{" "}
                  <strong className="tabular-nums">
                    {formatBookingDateTime(a.reservedEndAt)}
                  </strong>)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActionMode("extensionDecide")}
                className="btn btn-primary btn-sm"
              >
                Decide Extension
              </button>
            </section>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-4">
              <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                Booking Schedule & Handover Details
              </h3>
              <dl className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Machine</dt>
                  <dd className="mt-0.5 font-semibold">
                    {a.machine?.id ? (
                      <EntityLink type="machine" id={a.machine.id}>
                        {a.machine.name} ({a.machine.code})
                      </EntityLink>
                    ) : (
                      "Unknown machine"
                    )}
                  </dd>
                </div>
                {a.site?.id && (
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Site</dt>
                    <dd className="mt-0.5 font-semibold">
                      <EntityLink type="site" id={a.site.id}>
                        {a.site.name}
                        {a.site.code ? ` (${a.site.code})` : ""}
                      </EntityLink>
                    </dd>
                  </div>
                )}
                {a.requestingDepartment?.id && (
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Requesting Department</dt>
                    <dd className="mt-0.5 font-semibold">
                      <EntityLink type="department" id={a.requestingDepartment.id}>
                        {a.requestingDepartment.name}
                      </EntityLink>
                    </dd>
                  </div>
                )}
                {a.machineryDepartment?.id && (
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Machinery Department</dt>
                    <dd className="mt-0.5 font-semibold">
                      <EntityLink type="department" id={a.machineryDepartment.id}>
                        {a.machineryDepartment.name}
                      </EntityLink>
                    </dd>
                  </div>
                )}
                {a.responsibleEmployee?.id && (
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Responsible Employee</dt>
                    <dd className="mt-0.5 font-semibold">
                      <EntityLink type="employee" id={a.responsibleEmployee.id}>
                        {a.responsibleEmployee.displayName}
                        {a.responsibleEmployee.employeeCode
                          ? ` (${a.responsibleEmployee.employeeCode})`
                          : ""}
                      </EntityLink>
                    </dd>
                  </div>
                )}
                {a.handoverToEmployee?.id && (
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Handed Over To</dt>
                    <dd className="mt-0.5 font-semibold">
                      <EntityLink type="employee" id={a.handoverToEmployee.id}>
                        {a.handoverToEmployee.displayName}
                        {a.handoverToEmployee.employeeCode
                          ? ` (${a.handoverToEmployee.employeeCode})`
                          : ""}
                      </EntityLink>
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Operator</dt>
                  <dd className="mt-0.5 font-semibold">
                    {a.operator?.id ? (
                      <EntityLink type="employee" id={a.operator.id}>
                        {a.operator.displayName}
                        {a.operator.employeeCode ? ` (${a.operator.employeeCode})` : ""}
                      </EntityLink>
                    ) : (
                      a.operator?.displayName ||
                      (a.operatorState === "REQUIRED_UNASSIGNED"
                        ? "Required — assign an operator before handover"
                        : a.operatorEmployeeId
                        ? "Assigned"
                        : "Not required")
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Reserved Start</dt>
                  <dd className="mt-0.5 font-medium tabular-nums">
                    {formatBookingDateTime(a.reservedStartAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Reserved End</dt>
                  <dd className="mt-0.5 font-medium tabular-nums">
                    {formatBookingDateTime(a.reservedEndAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Prep & Cleanup Buffer (Before / After)</dt>
                  <dd className="mt-0.5 font-medium tabular-nums">
                    {a.bufferBeforeMinutes ?? 0} min / {a.bufferAfterMinutes ?? 0} min
                  </dd>
                </div>
                {(a.effectiveStartAt || a.effectiveEndAt) && (
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Blocked Window (Incl. Buffer)</dt>
                    <dd className="mt-0.5 font-medium tabular-nums">
                      {formatBookingDateTime(a.effectiveStartAt)} →{" "}
                      {formatBookingDateTime(a.effectiveEndAt)}
                    </dd>
                  </div>
                )}
                {a.workReportRequired && (
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Work Completion Review</dt>
                    <dd className="mt-0.5 flex flex-wrap items-center gap-2">
                      <StatusBadge
                        label={formatText(a.completionReviewStatus || "PENDING_REVIEW")}
                        tone={
                          a.completionReviewStatus === "ACCEPTED"
                            ? "emerald"
                            : a.completionReviewStatus === "RETURNED" ||
                              a.completionReviewStatus === "DISPUTED"
                            ? "rose"
                            : "amber"
                        }
                        size="xs"
                      />
                      {a.workAcceptedAt && (
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          Accepted {formatBookingDateTime(a.workAcceptedAt)}
                        </span>
                      )}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Handed Over At</dt>
                  <dd className="mt-0.5 font-medium tabular-nums">
                    {formatBookingDateTime(a.handoverAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Work Started At</dt>
                  <dd className="mt-0.5 font-medium tabular-nums">
                    {formatBookingDateTime(a.workStartedAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Work Finished At</dt>
                  <dd className="mt-0.5 font-medium tabular-nums">
                    {formatBookingDateTime(a.workFinishedAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Return Submitted At</dt>
                  <dd className="mt-0.5 font-medium tabular-nums">
                    {formatBookingDateTime(a.returnedAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Return Confirmed</dt>
                  <dd className="mt-0.5 font-medium tabular-nums">
                    {formatBookingDateTime(a.returnConfirmedAt || a.actualReleaseAt)}
                  </dd>
                </div>
              </dl>
            </section>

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
                      className="rounded-lg border border-slate-200 p-3 dark:border-slate-700/60"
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
                      {(ev.reason || ev.remarks || ev.notes) && (
                        <p className="mt-1 text-slate-600 dark:text-slate-300">
                          {ev.reason || ev.remarks || ev.notes}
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

      {a && (
        <AllocationWorkEvidenceSection
          allocation={a}
          employees={employees}
          onUpdated={loadData}
        />
      )}

      <AllocationActionModal
        mode={actionMode}
        allocation={a}
        employees={employees}
        onClose={() => setActionMode(null)}
        onDone={loadData}
      />
    </div>
  );
}
