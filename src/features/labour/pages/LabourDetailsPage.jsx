import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  CreditCard,
  Files,
  KeyRound,
  Plus,
  Printer,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import SlidingTabs from "@components/ui/SlidingTabs";
import EditableAvatar from "@components/ui/EditableAvatar";
import DataTable from "@components/ui/DataTable";
import StatusBadge, { getStatusTone } from "@components/ui/StatusBadge";
import PendingOnboardingCard from "../components/PendingOnboardingCard";
import EntityDocumentsPanel from "../components/EntityDocumentsPanel";
import SiteAccessComplianceCard from "../components/SiteAccessComplianceCard";
import AttendanceCalendarCard from "@features/attendance/components/AttendanceCalendarCard";
import LeaveAllocationsModal from "@features/leave/components/LeaveAllocationsModal";
import { useQueryParams } from "@hooks/useQueryParams";
import { ROUTES } from "@constants/routes";
import labourApi from "@store/api/labour.api";
import employeeApi from "@store/api/employee.api";
import {
  clearLabourDetails,
  downloadLabourDocument,
  getLabourCardState,
  getLabourDetails,
  listLabourDocuments,
  listLabourEngagements,
  sendLabourOnboardingReminder,
  uploadLabourDocument,
} from "@store/slices/labour.slice";
import { getAttendanceSessions } from "@store/slices/attendance.slice";
import { getLeaveBalance, listLeaveRequests } from "@store/slices/leave.slice";
import { listSites } from "@store/slices/site.slice";
import { extractList } from "@utils/api.utils";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";
import { handleResponse } from "@utils/async.utils";
import { downloadFile } from "@utils/download.utils";
import { openPdfPreview } from "@utils/mediaPreview.utils";
import { extractApiError } from "@utils/error.handlers";
import { toast } from "sonner";
import { useLabourAccess } from "../labourAccess";

const TABS = [
  { key: "overview", label: "Overview & Engagements" },
  { key: "documents", label: "Documents" },
  { key: "attendance", label: "Attendance Report" },
  { key: "leave", label: "Leave Balance & Allocation" },
  { key: "operations", label: "Operations & Records" },
];

const InfoRow = ({ label, value }) => (
  <div className="flex items-center justify-between gap-4 border-b border-slate-100 py-2.5 text-xs last:border-b-0 dark:border-slate-700/50">
    <span className="text-slate-400 dark:text-slate-500">{label}</span>
    <span className="text-right font-medium text-slate-800 dark:text-slate-100">
      {value === 0 ? "0" : value || "—"}
    </span>
  </div>
);

export default function LabourDetailsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { get } = useQueryParams();
  const employeeId = get("employeeId");

  const {
    isReadOnlyViewer,
    canAllocateLeave,
    canManageEmployeeOps,
    canVerifyDocuments,
    canUpdateCompliance,
    canViewSensitive,
  } = useLabourAccess();

  const {
    labourDetails,
    engagements,
    cardState,
    labourDocuments,
    isFetchingLabourDetails,
    isListingEngagements,
    isSendingOnboardingReminder,
    isListingLabourDocuments,
    isUploadingLabourDocument,
  } = useSelector((state) => state.labour);
  const { sitesData } = useSelector((state) => state.site);
  const { attendanceSessions, isFetchingSessions } = useSelector(
    (state) => state.attendance,
  );
  const {
    balance,
    isLoadingBalance,
    requests: leaveRequests,
    isLoadingRequests,
  } = useSelector((state) => state.leave);

  const [activeTab, setActiveTab] = useState("overview");
  const [isPrintingPdf, setIsPrintingPdf] = useState(false);
  const [isAllocateOpen, setIsAllocateOpen] = useState(false);

  const currentYear = new Date().getFullYear();

  const sites = useMemo(() => extractList(sitesData), [sitesData]);
  const siteById = useMemo(() => {
    const map = new Map();
    for (const s of sites) {
      if (s?.id) map.set(s.id, s);
    }
    return map;
  }, [sites]);

  const worker = labourDetails?.employee || labourDetails || {};
  const sensitive = labourDetails?.sensitive || null;

  // Prefer enriched engagements from GET /labours/:id (includes site & contractor objects)
  const effectiveEngagements = useMemo(() => {
    const detailEngagements = Array.isArray(labourDetails?.engagements)
      ? labourDetails.engagements
      : [];
    const listEngagements = Array.isArray(engagements) ? engagements : [];
    if (detailEngagements.length === 0) return listEngagements;
    if (listEngagements.length === 0) return detailEngagements;
    const detailById = new Map(detailEngagements.map((e) => [e.id, e]));
    return listEngagements.map((e) => ({
      ...e,
      ...(detailById.get(e.id) || {}),
    }));
  }, [labourDetails, engagements]);

  const activeEngagement = useMemo(
    () =>
      effectiveEngagements.find((e) => e.status === "ACTIVE") ||
      effectiveEngagements[0] ||
      labourDetails?.activeEngagement ||
      null,
    [effectiveEngagements, labourDetails?.activeEngagement],
  );

  const workerSiteId = useMemo(
    () =>
      activeEngagement?.siteId ||
      activeEngagement?.site?.id ||
      worker.siteId ||
      worker.site?.id ||
      null,
    [activeEngagement, worker.siteId, worker.site?.id],
  );

  const loadOverview = useCallback(() => {
    if (!employeeId) return;
    dispatch(getLabourDetails(employeeId));
    dispatch(listLabourEngagements({ id: employeeId, params: { limit: 50 } }));
    dispatch(getLabourCardState(employeeId));
    if (sites.length === 0) dispatch(listSites());
  }, [dispatch, employeeId, sites.length]);

  const loadAttendance = useCallback(() => {
    if (!employeeId) return;
    if (isListingEngagements && !workerSiteId) return;
    dispatch(
      getAttendanceSessions({
        employeeId,
        ...(workerSiteId ? { siteId: workerSiteId } : {}),
        limit: 30,
      }),
    );
  }, [dispatch, employeeId, workerSiteId, isListingEngagements]);

  const loadLeave = useCallback(() => {
    if (!employeeId) return;
    dispatch(getLeaveBalance({ employeeId, year: currentYear }));
    dispatch(listLeaveRequests({ employeeId, limit: 50 }));
  }, [dispatch, employeeId, currentYear]);

  const loadDocuments = useCallback(() => {
    if (!employeeId) return;
    dispatch(listLabourDocuments(employeeId));
  }, [dispatch, employeeId]);

  useEffect(() => {
    loadOverview();
    return () => {
      dispatch(clearLabourDetails());
    };
  }, [dispatch, loadOverview]);

  useEffect(() => {
    if (activeTab === "documents") loadDocuments();
    if (activeTab === "attendance") loadAttendance();
    if (activeTab === "leave") loadLeave();
  }, [activeTab, loadDocuments, loadAttendance, loadLeave]);

  const sessionsList = useMemo(
    () => extractList(attendanceSessions, "sessions"),
    [attendanceSessions],
  );

  const balanceItems = useMemo(() => {
    if (Array.isArray(balance?.balances)) return balance.balances;
    if (Array.isArray(balance)) return balance;
    if (Array.isArray(balance?.data)) return balance.data;
    return [];
  }, [balance]);

  const handlePrintPdf = async () => {
    if (!employeeId) return;
    setIsPrintingPdf(true);
    try {
      const res = await labourApi.getCardPdfApi(
        employeeId,
        canViewSensitive
          ? { includeContact: true, includeAddress: true, includeBloodGroup: true }
          : {},
      );
      openPdfPreview(res.data, `labour-id-${employeeId}.pdf`);
    } catch {
      toast.error("Failed to generate Labour ID card PDF.");
    } finally {
      setIsPrintingPdf(false);
    }
  };

  const engagementColumns = useMemo(
    () => [
      {
        key: "site",
        header: "Site",
        render: (e) => {
          const siteObj = e.site || siteById.get(e.siteId);
          return siteObj?.name
            ? siteObj.code
              ? `${siteObj.name} (${siteObj.code})`
              : siteObj.name
            : e.siteId || "—";
        },
      },
      {
        key: "source",
        header: "Source / Contractor",
        render: (e) => (
          <div className="text-xs">
            <div>{formatText(e.source || "—")}</div>
            {e.contractor?.name && (
              <div className="text-slate-400">{e.contractor.name}</div>
            )}
          </div>
        ),
      },
      {
        key: "joiningDate",
        header: "Joined",
        render: (e) => formatDate(e.joiningDate),
      },
      {
        key: "endedAt",
        header: "Ended",
        render: (e) => (e.endedAt ? formatDate(e.endedAt) : "—"),
      },
      {
        key: "status",
        header: "Status",
        render: (e) => (
          <StatusBadge
            label={formatText(e.status)}
            tone={e.status === "ACTIVE" ? "emerald" : "slate"}
            size="xs"
          />
        ),
      },
    ],
    [siteById],
  );

  const sessionColumns = useMemo(
    () => [
      {
        key: "businessDate",
        header: "Date",
        render: (s) => (
          <span className="text-xs tabular-nums">
            {formatDate(s.businessDate || s.punchInAt)}
          </span>
        ),
      },
      {
        key: "punchInAt",
        header: "Punch In",
        render: (s) => (
          <span className="text-xs tabular-nums">
            {s.punchInAt ? formatDate(s.punchInAt, "shortTime") : "—"}
          </span>
        ),
      },
      {
        key: "punchOutAt",
        header: "Punch Out",
        render: (s) => (
          <span className="text-xs tabular-nums">
            {s.punchOutAt ? formatDate(s.punchOutAt, "shortTime") : "—"}
          </span>
        ),
      },
      {
        key: "presentUnits",
        header: "Hazri Units",
        render: (s) => (
          <span className="text-xs font-semibold tabular-nums">
            {s.presentUnits != null ? Number(s.presentUnits).toFixed(1) : "—"}
          </span>
        ),
      },
      {
        key: "overtimeHours",
        header: "OT Hours",
        render: (s) => (
          <span className="text-xs tabular-nums">
            {s.overtimeHours != null ? Number(s.overtimeHours).toFixed(1) : "0.0"}
          </span>
        ),
      },
      {
        key: "status",
        header: "Status",
        render: (s) => (
          <StatusBadge
            label={formatText(s.status || "ACTIVE")}
            tone={getStatusTone(s.status)}
            size="xs"
          />
        ),
      },
    ],
    [],
  );

  const leaveBalanceColumns = useMemo(
    () => [
      {
        key: "leaveType",
        header: "Leave Type",
        render: (b) => b.leaveType?.name || formatText(b.leaveType || "—"),
      },
      {
        key: "allocatedDays",
        header: "Allocated",
        render: (b) => (
          <span className="tabular-nums font-medium">
            {b.allocatedDays ?? 0}
          </span>
        ),
      },
      {
        key: "carriedOverDays",
        header: "Carried Over",
        render: (b) => (
          <span className="tabular-nums">{b.carriedOverDays ?? 0}</span>
        ),
      },
      {
        key: "usedDays",
        header: "Used",
        render: (b) => (
          <span className="tabular-nums">{b.usedDays ?? 0}</span>
        ),
      },
      {
        key: "remainingDays",
        header: "Available",
        render: (b) => (
          <span className="tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
            {b.remainingDays ??
              Math.max(
                0,
                Number(b.allocatedDays ?? 0) +
                  Number(b.carriedOverDays ?? 0) -
                  Number(b.usedDays ?? 0),
              )}
          </span>
        ),
      },
    ],
    [],
  );

  const leaveRequestColumns = useMemo(
    () => [
      {
        key: "leaveType",
        header: "Type",
        render: (r) => r.leaveType?.name || formatText(r.leaveType || "—"),
      },
      {
        key: "dates",
        header: "Period",
        render: (r) =>
          `${formatDate(r.startDate || r.fromDate)} — ${formatDate(r.endDate || r.toDate)}`,
      },
      {
        key: "days",
        header: "Days",
        render: (r) => (
          <span className="tabular-nums">{r.daysCount ?? r.days ?? "—"}</span>
        ),
      },
      {
        key: "status",
        header: "Status",
        render: (r) => (
          <StatusBadge
            label={formatText(r.status)}
            tone={getStatusTone(r.status)}
            size="xs"
          />
        ),
      },
    ],
    [],
  );

  const handleDownloadDocument = useCallback(
    async (doc) => {
      await handleResponse(
        dispatch(downloadLabourDocument({ id: employeeId, docId: doc.id })),
        (res) => {
          downloadFile({
            data: res.payload,
            fileName: doc.fileName || doc.title || "document",
          });
        },
      );
    },
    [dispatch, employeeId],
  );

  const handleUploadDocument = useCallback(
    async (formData) => {
      let ok = false;
      await handleResponse(
        dispatch(uploadLabourDocument({ id: employeeId, formData })),
        () => {
          ok = true;
          loadDocuments();
          dispatch(getLabourDetails(employeeId));
        },
      );
      return ok;
    },
    [dispatch, employeeId, loadDocuments],
  );

  const handleVerifyDocument = useCallback(
    async (doc, status, rejectionReason) => {
      if (!employeeId || !doc?.id) return false;
      try {
        await employeeApi.verifyEmployeeDocumentApi({
          id: employeeId,
          docId: doc.id,
          values: {
            status,
            ...(rejectionReason ? { rejectionReason } : {}),
            ...(doc.version != null ? { expectedVersion: doc.version } : {}),
          },
        });
        toast.success(
          status === "VERIFIED"
            ? "Document verified."
            : "Document rejected.",
        );
        loadDocuments();
        loadOverview();
        return true;
      } catch (err) {
        toast.error(extractApiError(err, "Failed to update document status"));
        return false;
      }
    },
    [employeeId, loadDocuments, loadOverview],
  );

  const operationLinks = [
    {
      title: "Employee Operations",
      description: "Inspect or assign allowed operational actions for this worker.",
      icon: KeyRound,
      route: `${ROUTES.EMPLOYEES.OPERATIONS}?employeeId=${employeeId}`,
    },
    {
      title: "Documents & Compliance",
      description: "View linked identity, safety, and onboarding documents.",
      icon: Files,
      route: `${ROUTES.EMPLOYEES.DOCUMENTS}?employeeId=${employeeId}`,
    },
    {
      title: "Department Memberships",
      description: "Review active and historical site department memberships.",
      icon: Users,
      route: `${ROUTES.EMPLOYEES.MEMBERSHIPS}?employeeId=${employeeId}`,
    },
    {
      title: "Role Assignments",
      description: "Review assigned system roles and scope boundaries.",
      icon: ShieldCheck,
      route: `${ROUTES.EMPLOYEES.ROLES}?employeeId=${employeeId}`,
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <button
          type="button"
          onClick={() => navigate(ROUTES.LABOUR.ROOT)}
          className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
        >
          <ArrowLeft size={15} />
          <span>Back to Labour Records</span>
        </button>
      </div>

      <PageHeaderBanner
        title={worker.displayName || "Worker Report"}
        description={`Labour ID: ${cardState?.cardSerialNo || worker.employeeCode || "—"}`}
      />

      {/* Navigation Tabs */}
      <SlidingTabs
        variant="pill"
        size="sm"
        ariaLabel="Worker profile sections"
        value={activeTab}
        onChange={setActiveTab}
        tabs={TABS.map((t) => ({
          value: t.key,
          label: t.label,
        }))}
      />

      {/* TAB 1: OVERVIEW & ENGAGEMENTS */}
      {activeTab === "overview" && (
        <div className="space-y-5">
          <PendingOnboardingCard
            pendingCount={labourDetails?.onboardingPendingCount ?? 0}
            missingItems={labourDetails?.onboardingMissing || []}
            loading={isSendingOnboardingReminder}
            onSendReminder={async (values) => {
              const res = await dispatch(
                sendLabourOnboardingReminder({ id: employeeId, values }),
              );
              return !res.error;
            }}
          />

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
              <div className="mb-3 flex items-center gap-2">
                <UserCheck size={18} className="text-indigo-500" />
                <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                  Worker Profile
                </h3>
              </div>

              <div className="mb-3 flex items-center gap-3.5 rounded-xl border border-slate-100 bg-slate-50/60 p-3 dark:border-slate-700/60 dark:bg-slate-800/30">
                <EditableAvatar
                  employeeId={employeeId}
                  src={
                    worker.photoUrl ||
                    labourDetails?.photoUrl ||
                    activeEngagement?.photoUrl ||
                    undefined
                  }
                  name={worker.displayName || "Worker"}
                  size={56}
                  canEdit={canManageEmployeeOps && !isReadOnlyViewer}
                  onUploaded={() => {
                    dispatch(getLabourDetails(employeeId));
                    dispatch(listLabourDocuments(employeeId));
                  }}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-800 dark:text-white">
                    {worker.displayName || "—"}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-indigo-600 dark:text-indigo-400">
                    {cardState?.cardSerialNo || worker.employeeCode || "—"}
                  </p>
                  {(worker.photoUrl || labourDetails?.photoUrl) && (
                    <a
                      href={worker.photoUrl || labourDetails?.photoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-block text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      View full photo
                    </a>
                  )}
                </div>
              </div>

              <InfoRow label="Full Name" value={worker.displayName} />
              <InfoRow
                label="Labour ID"
                value={cardState?.cardSerialNo || worker.employeeCode}
              />
              <InfoRow
                label="Current Site"
                value={
                  activeEngagement?.site?.name ||
                  siteById.get(workerSiteId)?.name
                }
              />
              <InfoRow
                label="Source / Contractor"
                value={
                  activeEngagement?.contractor?.name ||
                  (activeEngagement?.source
                    ? formatText(activeEngagement.source)
                    : null)
                }
              />
              <InfoRow
                label="Skill"
                value={
                  [
                    worker.skillCategory || activeEngagement?.skillCategory
                      ? formatText(
                          worker.skillCategory ||
                            activeEngagement?.skillCategory,
                        )
                      : null,
                    worker.skillLevel || activeEngagement?.skillLevel,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "—"
                }
              />
              <InfoRow
                label="Trade"
                value={worker.tradeCategory || activeEngagement?.tradeCategory}
              />
              <InfoRow
                label="Job Role"
                value={
                  worker.jobRole ||
                  activeEngagement?.jobRole ||
                  worker.designation
                }
              />
              <InfoRow
                label="Phone"
                value={
                  worker.contactPhone ||
                  worker.maskedPhone ||
                  labourDetails?.contactPhone
                }
              />
              {(worker.fitnessStatus ||
                activeEngagement?.fitnessStatus ||
                labourDetails?.fitnessStatus) && (
                <InfoRow
                  label="Fitness Eligibility"
                  value={[
                    formatText(
                      worker.fitnessStatus ||
                        activeEngagement?.fitnessStatus ||
                        labourDetails?.fitnessStatus,
                    ),
                    worker.fitnessUntil ||
                    activeEngagement?.fitnessUntil ||
                    labourDetails?.fitnessUntil
                      ? `Valid until ${formatDate(
                          worker.fitnessUntil ||
                            activeEngagement?.fitnessUntil ||
                            labourDetails?.fitnessUntil,
                        )}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                />
              )}

              {sensitive && (
                <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-700/60">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Restricted Profile
                  </p>
                  <InfoRow label="Email" value={worker.contactEmail || sensitive.contactEmail} />
                  <InfoRow
                    label="Date of Birth"
                    value={
                      sensitive.profile?.dateOfBirth
                        ? formatDate(sensitive.profile.dateOfBirth)
                        : "—"
                    }
                  />
                  <InfoRow
                    label="Gender"
                    value={
                      sensitive.profile?.gender
                        ? formatText(sensitive.profile.gender)
                        : "—"
                    }
                  />
                  <InfoRow
                    label="Emergency Contact"
                    value={
                      [
                        sensitive.emergencyContactName,
                        sensitive.emergencyContactPhone,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "—"
                    }
                  />
                  <InfoRow
                    label="Blood Group"
                    value={sensitive.profile?.bloodGroup}
                  />
                  <InfoRow
                    label="Current Address"
                    value={sensitive.profile?.currentAddress}
                  />
                  <InfoRow
                    label="Permanent Address"
                    value={sensitive.profile?.permanentAddress}
                  />
                </div>
              )}
            </section>

            <div className="space-y-5">
              <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CreditCard size={18} className="text-indigo-500" />
                    <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                      Labour ID Card
                    </h3>
                  </div>
                  {cardState?.status && (
                    <StatusBadge
                      label={formatText(cardState.status)}
                      tone={cardState.status === "ACTIVE" ? "emerald" : "rose"}
                      size="xs"
                    />
                  )}
                </div>

                <InfoRow label="Card Serial No" value={cardState?.cardSerialNo} />
                <InfoRow
                  label="Issued At"
                  value={
                    cardState?.issuedAt ? formatDate(cardState.issuedAt) : "—"
                  }
                />
                <InfoRow label="Card Version" value={cardState?.version ?? "—"} />

                <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-700/60">
                  <button
                    type="button"
                    onClick={handlePrintPdf}
                    disabled={isPrintingPdf || !cardState}
                    className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
                  >
                    <Printer size={14} />
                    <span>
                      {isPrintingPdf ? "Generating..." : "Download / Print Card PDF"}
                    </span>
                  </button>
                </div>
              </section>

              <SiteAccessComplianceCard
                employeeId={employeeId}
                engagement={activeEngagement}
                cardState={cardState}
                canEdit={canUpdateCompliance}
                onUpdated={loadOverview}
              />
            </div>
          </div>

          <DataTable
            title="Engagement History"
            columns={engagementColumns}
            data={effectiveEngagements}
            loading={isFetchingLabourDetails && isListingEngagements}
            empty={{
              title: "No engagements recorded",
              description: "Site engagements for this worker will appear here.",
            }}
          />
        </div>
      )}

      {/* TAB 2: DOCUMENTS */}
      {activeTab === "documents" && (
        <EntityDocumentsPanel
          entityType="labour"
          title="Worker Documents"
          items={labourDocuments?.items || []}
          history={labourDocuments?.history || []}
          loading={isListingLabourDocuments}
          uploading={isUploadingLabourDocument}
          canUpload={canManageEmployeeOps && !isReadOnlyViewer}
          canVerify={canVerifyDocuments}
          onUpload={handleUploadDocument}
          onVerify={handleVerifyDocument}
          onFallbackDownload={handleDownloadDocument}
        />
      )}

      {/* TAB 3: ATTENDANCE REPORT */}
      {activeTab === "attendance" && (
        <div className="space-y-5">
          {employeeId && (
            <AttendanceCalendarCard
              employeeId={employeeId}
              siteId={workerSiteId}
            />
          )}

          <DataTable
            title="Recent Attendance Sessions"
            columns={sessionColumns}
            data={sessionsList}
            loading={isFetchingSessions}
            empty={{
              icon: CalendarDays,
              title: "No attendance sessions found",
              description:
                "Clock-in and clock-out sessions for this worker will appear here.",
            }}
          />
        </div>
      )}

      {/* TAB 3: LEAVE BALANCE & ALLOCATION */}
      {activeTab === "leave" && (
        <div className="space-y-5">
          <DataTable
            title={`Leave Balances (${currentYear})`}
            columns={leaveBalanceColumns}
            data={balanceItems}
            loading={isLoadingBalance}
            headerActions={
              canAllocateLeave
                ? [
                    {
                      label: "Allocate Leave",
                      icon: Plus,
                      variant: "primary",
                      onClick: () => setIsAllocateOpen(true),
                    },
                  ]
                : []
            }
            empty={{
              title: "No leave balances allocated",
              description: canAllocateLeave
                ? "Allocate annual leave balances for this worker."
                : "No leave balances have been allocated for this year.",
            }}
          />

          <DataTable
            title="Leave Requests History"
            columns={leaveRequestColumns}
            data={leaveRequests || []}
            loading={isLoadingRequests}
            empty={{
              title: "No leave requests",
              description: "Submitted leave requests will appear here.",
            }}
          />

          {canAllocateLeave && (
            <LeaveAllocationsModal
              isOpen={isAllocateOpen}
              onClose={() => setIsAllocateOpen(false)}
              onSuccess={loadLeave}
              defaultEmployeeId={employeeId || ""}
            />
          )}
        </div>
      )}

      {/* TAB 4: OPERATIONS & RECORDS */}
      {activeTab === "operations" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {operationLinks.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                      <Icon size={18} />
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-slate-800 dark:text-white">
                        {item.title}
                      </h4>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  {canManageEmployeeOps && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => navigate(item.route)}
                        className="btn btn-outline btn-xs"
                      >
                        Open
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
