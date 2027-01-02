import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  IconArrowLeft,
  IconBuilding,
  IconCalendarEvent,
  IconCalendarStats,
  IconCheck,
  IconDownload,
  IconEdit,
  IconExternalLink,
  IconFileText,
  IconHistory,
  IconKey,
  IconMail,
  IconPhone,
  IconShieldCheck,
  IconUser,
  IconUsers,
} from "@tabler/icons-react";
import { toast } from "sonner";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import SlidingTabs from "@components/ui/SlidingTabs";
import EditableAvatar from "@components/ui/EditableAvatar";
import StatusBadge, { getStatusTone } from "@components/ui/StatusBadge";
import RefreshButton from "@components/ui/RefreshButton";
import ModalBasic from "@components/ui/ModalBasic";
import EntityLink from "@components/ui/EntityLink";
import EmployeeMonthlyCalendar from "@features/attendance/components/EmployeeMonthlyCalendar";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import employeeApi from "@store/api/employee.api";
import leaveApi from "@store/api/leave.api";
import useAccess from "@hooks/useAccess";
import { PERMISSIONS } from "@constants/permissions";
import { ROUTES } from "@constants/routes";
import { extractList } from "@utils/api.utils";
import { extractApiError } from "@utils/error.handlers";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";

const ENGAGEMENT_OPTIONS = [
  { value: "DIRECT_EMPLOYEE", label: "Direct Employee" },
  { value: "CONTRACTOR_WORKER", label: "Contractor Worker" },
  { value: "DAILY_WAGE", label: "Daily Wage" },
  { value: "APPRENTICE", label: "Apprentice" },
  { value: "CONSULTANT", label: "Consultant" },
  { value: "OTHER", label: "Other" },
];

const toDateInput = (val) => {
  if (!val) return "";
  return String(val).slice(0, 10);
};

export default function EmployeeDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { can } = useAccess();

  const canManageEmployee = can({ permissions: [PERMISSIONS.EMPLOYEE.MANAGE] });
  const canReadAttendance = can({ permissions: [PERMISSIONS.ATTENDANCE.READ] });
  const canReadLeave = can({ permissions: [PERMISSIONS.LEAVE.READ] });

  const rawTab = searchParams.get("tab") || "overview";
  const validTabs = ["overview", "attendance", "leave", "documents", "placements", "activity"];
  const activeTab = validTabs.includes(rawTab) ? rawTab : "overview";

  const setActiveTab = (nextTab) => {
    setSearchParams({ tab: nextTab });
  };

  const [employee, setEmployee] = useState(null);
  const [memberships, setMemberships] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [operations, setOperations] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [auditEvents, setAuditEvents] = useState([]);
  const [leaveBalance, setLeaveBalance] = useState(null);
  const [leaveRequests, setLeaveRequests] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Edit profile modal state
  const [editOpen, setEditOpen] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    displayName: "",
    engagementType: "DIRECT_EMPLOYEE",
    designation: "",
    tradeCategory: "",
    joiningDate: "",
    contactPhone: "",
    contactEmail: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
  });

  const loadEmployeeCore = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError("");
    try {
      const [empRes, memRes, asgRes, opRes, docRes, auditRes] = await Promise.allSettled([
        employeeApi.getEmployeeDetailsApi(id),
        employeeApi.getEmployeeMembershipsApi(id),
        employeeApi.getEmployeeAssignmentsApi(id),
        employeeApi.getEmployeeOperationsApi(id),
        employeeApi.getEmployeeDocumentsApi(id),
        employeeApi.getEmployeeOperationsAuditApi({ id, params: { limit: 50 } }),
      ]);

      if (empRes.status === "fulfilled") {
        setEmployee(empRes.value.data?.data ?? empRes.value.data);
      } else {
        setError(extractApiError(empRes.reason, "Failed to load employee profile."));
        setEmployee(null);
      }

      if (memRes.status === "fulfilled") setMemberships(extractList(memRes.value.data, "items"));
      if (asgRes.status === "fulfilled") setAssignments(extractList(asgRes.value.data, "items"));
      if (opRes.status === "fulfilled") setOperations(extractList(opRes.value.data, "items"));
      if (docRes.status === "fulfilled") setDocuments(extractList(docRes.value.data, "items"));
      if (auditRes.status === "fulfilled") {
        setAuditEvents(extractList(auditRes.value.data, "items"));
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  const loadLeaveData = useCallback(async () => {
    if (!id || !canReadLeave) return;
    const [balRes, reqRes] = await Promise.allSettled([
      leaveApi.getLeaveBalanceApi(id),
      leaveApi.listLeaveRequestsApi({ employeeId: id, limit: 50 }),
    ]);
    if (balRes.status === "fulfilled") {
      setLeaveBalance(balRes.value.data?.data ?? balRes.value.data);
    }
    if (reqRes.status === "fulfilled") {
      setLeaveRequests(extractList(reqRes.value.data, "items"));
    }
  }, [id, canReadLeave]);

  useEffect(() => {
    Promise.resolve().then(() => {
      loadEmployeeCore();
      loadLeaveData();
    });
  }, [loadEmployeeCore, loadLeaveData]);

  const openEditModal = () => {
    if (!employee) return;
    setEditForm({
      displayName: employee.displayName || "",
      engagementType: employee.engagementType || "DIRECT_EMPLOYEE",
      designation: employee.designation || "",
      tradeCategory: employee.tradeCategory || "",
      joiningDate: toDateInput(employee.joiningDate),
      contactPhone: employee.contactPhone || "",
      contactEmail: employee.contactEmail || "",
      emergencyContactName: employee.emergencyContactName || "",
      emergencyContactPhone: employee.emergencyContactPhone || "",
    });
    setEditOpen(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!employee) return;
    if (!editForm.displayName.trim()) {
      toast.error("Display name is required.");
      return;
    }
    const hasEmName = Boolean(editForm.emergencyContactName.trim());
    const hasEmPhone = Boolean(editForm.emergencyContactPhone.trim());
    if (hasEmName !== hasEmPhone) {
      toast.error("Emergency contact name and phone must both be provided or both empty.");
      return;
    }

    setSavingEdit(true);
    try {
      const payload = {
        displayName: editForm.displayName.trim(),
        engagementType: editForm.engagementType,
        designation: editForm.designation.trim() || null,
        tradeCategory: editForm.tradeCategory.trim() || null,
        joiningDate: editForm.joiningDate || null,
        contactPhone: editForm.contactPhone.trim() || null,
        contactEmail: editForm.contactEmail.trim() || null,
        emergencyContactName: editForm.emergencyContactName.trim() || null,
        emergencyContactPhone: editForm.emergencyContactPhone.trim() || null,
        expectedVersion: employee.version ?? 0,
      };
      const res = await employeeApi.updateEmployeeApi({ id: employee.id, values: payload });
      setEmployee(res.data?.data ?? res.data);
      setEditOpen(false);
      toast.success("Employee profile updated.");
    } catch (err) {
      toast.error(extractApiError(err, "Failed to update employee profile."));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDownloadDoc = async (doc) => {
    try {
      const res = await employeeApi.downloadEmployeeDocumentApi({
        employeeId: id,
        docId: doc.id,
      });
      const blob = new Blob([res.data], {
        type: doc.document?.contentType || "application/octet-stream",
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = doc.document?.originalFileName || `${doc.title || "document"}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to download document."));
    }
  };

  const activeMemberships = useMemo(
    () => memberships.filter((m) => !m.endedAt),
    [memberships]
  );
  const primaryPlacement = activeMemberships.find((m) => m.isPrimary) || activeMemberships[0];

  // Unified real-data timeline (Operations Audit + Documents + Memberships + Leave Requests)
  const timelineEvents = useMemo(() => {
    const events = [];
    for (const ev of auditEvents) {
      events.push({
        id: `op-${ev.id}`,
        date: ev.occurredAt || ev.createdAt,
        category: "Operation",
        title: `${formatText(ev.action || ev.eventType || "OPERATION_EVENT")}${
          ev.operationKey ? ` — ${formatText(ev.operationKey)}` : ""
        }`,
        detail: ev.reason || ev.note || null,
        tone: "primary",
      });
    }
    for (const doc of documents) {
      events.push({
        id: `doc-${doc.id}`,
        date: doc.verifiedAt || doc.createdAt,
        category: "Document",
        title: `${doc.title || formatText(doc.documentType)} (${formatText(
          doc.verificationStatus || "PENDING"
        )})`,
        detail: doc.rejectionReason || doc.issuingAuthority || null,
        tone:
          doc.verificationStatus === "VERIFIED"
            ? "emerald"
            : doc.verificationStatus === "REJECTED"
            ? "rose"
            : "amber",
      });
    }
    for (const mem of memberships) {
      events.push({
        id: `mem-${mem.id}`,
        date: mem.endedAt || mem.startedAt || mem.createdAt,
        category: "Placement",
        title: `${mem.endedAt ? "Ended" : "Placed in"} ${
          mem.department?.name || mem.departmentName || "Department"
        }${mem.isPrimary ? " (Primary)" : ""}`,
        detail: mem.endReason ? formatText(mem.endReason) : null,
        tone: mem.endedAt ? "slate" : "indigo",
      });
    }
    for (const lr of leaveRequests) {
      events.push({
        id: `leave-${lr.id}`,
        date: lr.reviewedAt || lr.createdAt,
        category: "Leave",
        title: `${formatText(lr.leaveType)} Leave — ${formatText(lr.status)}`,
        detail: `${formatDate(lr.startDate)} → ${formatDate(lr.endDate)}${
          lr.reason ? ` • ${lr.reason}` : ""
        }`,
        tone:
          lr.status === "APPROVED"
            ? "emerald"
            : lr.status === "REJECTED"
            ? "rose"
            : "amber",
      });
    }
    return events
      .filter((e) => e.date)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [auditEvents, documents, memberships, leaveRequests]);

  const tabs = useMemo(
    () => [
      { value: "overview", label: "Overview", icon: IconUser },
      ...(canReadAttendance
        ? [{ value: "attendance", label: "Attendance", icon: IconCalendarStats }]
        : []),
      ...(canReadLeave
        ? [{ value: "leave", label: "Leave", badge: leaveRequests.length || null, icon: IconCalendarEvent }]
        : []),
      {
        value: "documents",
        label: "Documents",
        badge: documents.length || null,
        icon: IconFileText,
      },
      {
        value: "placements",
        label: "Placements & Roles",
        badge: activeMemberships.length + assignments.length || null,
        icon: IconShieldCheck,
      },
      {
        value: "activity",
        label: "Activity",
        badge: timelineEvents.length || null,
        icon: IconHistory,
      },
    ],
    [
      canReadAttendance,
      canReadLeave,
      leaveRequests.length,
      documents.length,
      activeMemberships.length,
      assignments.length,
      timelineEvents.length,
    ]
  );

  const isManagedWorker = employee?.workerClass === "MANAGED_WORKER";

  if (loading && !employee) {
    return (
      <div className="space-y-4">
        <div className="h-28 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800/60" />
        <div className="h-10 w-96 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60" />
        <div className="h-64 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800/60" />
      </div>
    );
  }

  if (error || !employee) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate(ROUTES.EMPLOYEES.ROOT)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-600 hover:underline"
        >
          <IconArrowLeft size={15} />
          Back to Employees
        </button>
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error || "Employee not found."}
        </div>
      </div>
    );
  }

  const infoRows = [
    ["Employee Code", employee.employeeCode],
    ["Engagement Type", employee.engagementType ? formatText(employee.engagementType) : null],
    ["Worker Class", isManagedWorker ? "Managed Worker (No Login)" : "Standard Employee"],
    ["Designation", employee.designation],
    ["Trade Category", employee.tradeCategory ? formatText(employee.tradeCategory) : null],
    ["Joining Date", employee.joiningDate ? formatDate(employee.joiningDate) : null],
    ["Account Status", employee.accountStatus ? formatText(employee.accountStatus) : null],
    ["Login ID", employee.loginId],
  ];

  const contactRows = [
    ["Phone", employee.contactPhone, IconPhone],
    ["Email", employee.contactEmail, IconMail],
    ["Emergency Contact", employee.emergencyContactName, IconUser],
    ["Emergency Phone", employee.emergencyContactPhone, IconPhone],
  ];

  const balanceEntries = Array.isArray(leaveBalance)
    ? leaveBalance
    : Array.isArray(leaveBalance?.balances)
      ? leaveBalance.balances
      : Array.isArray(leaveBalance?.items)
        ? leaveBalance.items
        : [];

  return (
    <div className="space-y-5 pb-8">
      <PageHeaderBanner
        title={employee.displayName}
        breadcrumbs={[
          { label: "Employees", to: ROUTES.EMPLOYEES.ROOT },
          { label: employee.employeeCode || employee.displayName },
        ]}
      />

      {/* Profile Hero Header */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <EditableAvatar
              employeeId={employee.id}
              name={employee.displayName}
              src={employee.photoUrl || undefined}
              size={64}
              canEdit={canManageEmployee}
              onUploaded={loadEmployeeCore}
            />
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900 dark:text-white truncate">
                  {employee.displayName}
                </h1>
                <code className="rounded-md bg-primary-50 px-2 py-0.5 font-mono text-xs font-semibold text-primary-700 dark:bg-primary-500/15 dark:text-primary-300">
                  {employee.employeeCode}
                </code>
                <StatusBadge
                  label={formatText(employee.status || "ACTIVE")}
                  tone={getStatusTone(employee.status || "ACTIVE")}
                  size="sm"
                />
                {isManagedWorker && (
                  <StatusBadge label="No Login" tone="slate" size="sm" />
                )}
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400">
                {[
                  employee.designation,
                  employee.tradeCategory ? formatText(employee.tradeCategory) : null,
                  primaryPlacement?.department?.name || primaryPlacement?.departmentName,
                  primaryPlacement?.department?.site?.name,
                ]
                  .filter(Boolean)
                  .join(" • ") || "No active department placement"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <RefreshButton onClick={() => { loadEmployeeCore(); loadLeaveData(); }} loading={loading} />
            {canManageEmployee && (
              <button
                type="button"
                onClick={openEditModal}
                className="btn btn-primary btn-sm inline-flex h-9 items-center gap-1.5"
              >
                <IconEdit size={15} />
                <span>Edit Profile</span>
              </button>
            )}
          </div>
        </div>

        {/* Summary Strip */}
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 dark:border-slate-700/60 lg:grid-cols-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-500/15 dark:text-primary-300">
              <IconBuilding size={17} />
            </span>
            <div className="min-w-0">
              <span className="block text-[11px] text-slate-400">Primary Department</span>
              <span className="block truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                {primaryPlacement?.department?.id ? (
                  <EntityLink type="department" id={primaryPlacement.department.id}>
                    {primaryPlacement.department.name}
                  </EntityLink>
                ) : (
                  primaryPlacement?.departmentName || "—"
                )}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
              <IconUsers size={17} />
            </span>
            <div className="min-w-0">
              <span className="block text-[11px] text-slate-400">Active Roles</span>
              <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100 tabular-nums">
                {assignments.length} {assignments.length === 1 ? "role" : "roles"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
              <IconFileText size={17} />
            </span>
            <div className="min-w-0">
              <span className="block text-[11px] text-slate-400">Documents</span>
              <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100 tabular-nums">
                {documents.length} uploaded
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
              <IconKey size={17} />
            </span>
            <div className="min-w-0">
              <span className="block text-[11px] text-slate-400">Operations</span>
              <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100 tabular-nums">
                {operations.length} assigned
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Sliding Tab Navigation */}
      <SlidingTabs
        variant="underline"
        ariaLabel="Employee profile sections"
        value={activeTab}
        onChange={setActiveTab}
        tabs={tabs}
      />

      {/* TAB 1: OVERVIEW */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-3">
            <h2 className="text-sm font-semibold text-slate-800 dark:text-white">
              Employment Details
            </h2>
            <dl className="divide-y divide-slate-100 dark:divide-slate-700/60 text-xs">
              {infoRows.map(([label, val]) => (
                <div key={label} className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
                  <dd className="font-semibold text-right text-slate-800 dark:text-slate-100 break-words">
                    {val || "—"}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-3">
            <h2 className="text-sm font-semibold text-slate-800 dark:text-white">
              Contact & Emergency Information
            </h2>
            <dl className="divide-y divide-slate-100 dark:divide-slate-700/60 text-xs">
              {contactRows.map(([label, val, Icon]) => (
                <div key={label} className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                    <Icon size={14} className="text-slate-400" />
                    <span>{label}</span>
                  </dt>
                  <dd className="font-semibold text-right text-slate-800 dark:text-slate-100 break-words">
                    {val || "—"}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-700/60 flex flex-wrap gap-2">
              {canManageEmployee && (
                <>
                  <button
                    type="button"
                    onClick={() => navigate(`${ROUTES.EMPLOYEES.MEMBERSHIPS}?employeeId=${id}`)}
                    className="btn btn-outline btn-xs inline-flex items-center gap-1"
                  >
                    <span>Manage Placements</span>
                    <IconExternalLink size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`${ROUTES.EMPLOYEES.ROLES}?employeeId=${id}`)}
                    className="btn btn-outline btn-xs inline-flex items-center gap-1"
                  >
                    <span>Manage Roles</span>
                    <IconExternalLink size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`${ROUTES.EMPLOYEES.OPERATIONS}?employeeId=${id}`)}
                    className="btn btn-outline btn-xs inline-flex items-center gap-1"
                  >
                    <span>Manage Operations</span>
                    <IconExternalLink size={12} />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => navigate(`${ROUTES.EMPLOYEES.DOCUMENTS}?employeeId=${id}`)}
                className="btn btn-outline btn-xs inline-flex items-center gap-1"
              >
                <span>Manage Documents</span>
                <IconExternalLink size={12} />
              </button>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: ATTENDANCE (Monthly Calendar) */}
      {activeTab === "attendance" && canReadAttendance && (
        <section className="rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536]">
          <EmployeeMonthlyCalendar
            employeeId={id}
            employee={employee}
            active={activeTab === "attendance"}
            showPrintTitle
          />
        </section>
      )}

      {/* TAB 3: LEAVE */}
      {activeTab === "leave" && canReadLeave && (
        <div className="space-y-4">
          {balanceEntries.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {balanceEntries.map((b, i) => (
                <div
                  key={b.leaveType || i}
                  className="rounded-xl border border-slate-200/80 bg-white p-4 dark:border-slate-700/60 dark:bg-[#1C2536]"
                >
                  <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {formatText(b.leaveType || "LEAVE")}
                  </span>
                  <span className="mt-1 block text-2xl font-bold text-primary-600 dark:text-primary-400 tabular-nums">
                    {b.available ?? b.remaining ?? b.balance ?? 0}
                  </span>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    Used: {b.used ?? 0} / Allocated: {b.allocated ?? 0}
                  </span>
                </div>
              ))}
            </div>
          )}

          <section className="rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-800 dark:text-white">
                Leave History ({leaveRequests.length})
              </h2>
              <button
                type="button"
                onClick={() => navigate(ROUTES.LEAVE.ROOT)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:underline dark:text-primary-300"
              >
                <span>Open Leave Module</span>
                <IconExternalLink size={13} />
              </button>
            </div>
            {leaveRequests.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">No leave requests found.</p>
            ) : (
              <div className="space-y-2">
                {leaveRequests.map((lr) => (
                  <div
                    key={lr.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50/70 p-3 text-xs dark:bg-slate-800/35"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100">
                        <span>{formatText(lr.leaveType)}</span>
                        <StatusBadge
                          label={formatText(lr.status)}
                          tone={getStatusTone(lr.status)}
                          size="xs"
                        />
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {formatDate(lr.startDate)} → {formatDate(lr.endDate)} ({lr.totalDays} day
                        {Number(lr.totalDays) === 1 ? "" : "s"})
                      </p>
                      {lr.reason && (
                        <p className="text-[11px] text-slate-600 dark:text-slate-300">{lr.reason}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: DOCUMENTS */}
      {activeTab === "documents" && (
        <section className="rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-800 dark:text-white">
              Employee Documents ({documents.length})
            </h2>
            <button
              type="button"
              onClick={() => navigate(`${ROUTES.EMPLOYEES.DOCUMENTS}?employeeId=${id}`)}
              className="btn btn-primary btn-xs inline-flex items-center gap-1"
            >
              <span>Upload / Verify Documents</span>
              <IconExternalLink size={12} />
            </button>
          </div>

          {documents.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              No documents uploaded for this employee yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex flex-col justify-between gap-3 rounded-lg bg-slate-50/70 p-4 text-xs dark:bg-slate-800/35"
                >
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {doc.title || formatText(doc.documentType)}
                      </span>
                      <StatusBadge
                        label={formatText(doc.verificationStatus || "PENDING")}
                        tone={
                          doc.verificationStatus === "VERIFIED"
                            ? "emerald"
                            : doc.verificationStatus === "REJECTED"
                            ? "rose"
                            : "amber"
                        }
                        size="xs"
                      />
                    </div>
                    <p className="font-mono text-[10.5px] text-slate-500 dark:text-slate-400">
                      {formatText(doc.documentType)}
                      {doc.documentNumber ? ` • ${doc.documentNumber}` : ""}
                    </p>
                    {doc.issuingAuthority && (
                      <p className="text-[11px] text-slate-500">Issued by: {doc.issuingAuthority}</p>
                    )}
                    {doc.expiryDate && (
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        Expires: {formatDate(doc.expiryDate)}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownloadDoc(doc)}
                    className="btn btn-outline btn-xs inline-flex w-fit items-center gap-1"
                  >
                    <IconDownload size={13} />
                    <span>Download</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 5: PLACEMENTS, ROLES & OPERATIONS */}
      {activeTab === "placements" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-800 dark:text-white">
                Department Placements ({memberships.length})
              </h2>
              {canManageEmployee && (
                <button
                  type="button"
                  onClick={() => navigate(`${ROUTES.EMPLOYEES.MEMBERSHIPS}?employeeId=${id}`)}
                  className="text-xs font-semibold text-primary-600 hover:underline dark:text-primary-300"
                >
                  Manage →
                </button>
              )}
            </div>
            {memberships.length === 0 ? (
              <p className="py-4 text-xs text-slate-400">No department placements.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {memberships.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-50/70 p-3 dark:bg-slate-800/35"
                  >
                    <div>
                      <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100">
                        <span>{m.department?.name || m.departmentName || "Department"}</span>
                        {m.isPrimary && <StatusBadge label="Primary" tone="indigo" size="xs" />}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                        {formatDate(m.startedAt)} → {m.endedAt ? formatDate(m.endedAt) : "Present"}
                      </p>
                    </div>
                    <StatusBadge
                      label={m.endedAt ? "Ended" : "Active"}
                      tone={m.endedAt ? "slate" : "emerald"}
                      size="xs"
                    />
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-800 dark:text-white">
                Role Assignments ({assignments.length})
              </h2>
              {canManageEmployee && (
                <button
                  type="button"
                  onClick={() => navigate(`${ROUTES.EMPLOYEES.ROLES}?employeeId=${id}`)}
                  className="text-xs font-semibold text-primary-600 hover:underline dark:text-primary-300"
                >
                  Manage →
                </button>
              )}
            </div>
            {assignments.length === 0 ? (
              <p className="py-4 text-xs text-slate-400">
                {isManagedWorker
                  ? "Managed workers do not have login role assignments."
                  : "No active role assignments."}
              </p>
            ) : (
              <div className="space-y-2 text-xs">
                {assignments.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-50/70 p-3 dark:bg-slate-800/35"
                  >
                    <div>
                      <div className="font-semibold text-slate-800 dark:text-slate-100">
                        {formatText(a.roleKey || a.role?.key || "ROLE")}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Scope: {formatText(a.scopeType || "COMPANY")}
                        {a.scopeName ? ` — ${a.scopeName}` : ""}
                      </p>
                    </div>
                    <IconCheck size={15} className="text-emerald-500" />
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="lg:col-span-2 rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-800 dark:text-white">
                Assigned Operations ({operations.length})
              </h2>
              {canManageEmployee && (
                <button
                  type="button"
                  onClick={() => navigate(`${ROUTES.EMPLOYEES.OPERATIONS}?employeeId=${id}`)}
                  className="text-xs font-semibold text-primary-600 hover:underline dark:text-primary-300"
                >
                  Manage →
                </button>
              )}
            </div>
            {operations.length === 0 ? (
              <p className="py-4 text-xs text-slate-400">No direct operations assigned.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {operations.map((op) => (
                  <span
                    key={op.operationKey || op.id}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50/80 px-3 py-1.5 font-mono text-[11px] text-slate-700 dark:bg-slate-800/50 dark:text-slate-200"
                  >
                    <span>{op.operationKey || op.key}</span>
                    {op.status && (
                      <StatusBadge
                        label={formatText(op.status)}
                        tone={op.status === "ACTIVE" ? "emerald" : "slate"}
                        size="xs"
                      />
                    )}
                  </span>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 6: ACTIVITY / AUDIT */}
      {activeTab === "activity" && (
        <section className="rounded-xl border border-slate-200/80 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-3">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-white">
            Activity & Audit Timeline ({timelineEvents.length})
          </h2>
          {timelineEvents.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">No activity recorded yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {timelineEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-lg bg-slate-50/70 p-3 dark:bg-slate-800/35"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge label={ev.category} tone={ev.tone} size="xs" />
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {ev.title}
                      </span>
                    </div>
                    {ev.detail && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{ev.detail}</p>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {formatDate(ev.date)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Edit Profile Modal */}
      <ModalBasic
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Employee Profile"
        size="2xl"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4 p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              label="Full Name"
              required
              value={editForm.displayName}
              onChange={(e) => setEditForm((f) => ({ ...f, displayName: e.target.value }))}
            />
            <SelectField
              label="Engagement Type"
              required
              value={editForm.engagementType}
              options={ENGAGEMENT_OPTIONS}
              onChange={(e) => setEditForm((f) => ({ ...f, engagementType: e.target.value }))}
            />
            <InputField
              label="Designation"
              value={editForm.designation}
              onChange={(e) => setEditForm((f) => ({ ...f, designation: e.target.value }))}
            />
            <InputField
              label="Trade Category"
              value={editForm.tradeCategory}
              onChange={(e) => setEditForm((f) => ({ ...f, tradeCategory: e.target.value }))}
            />
            <InputField
              label="Joining Date"
              type="date"
              value={editForm.joiningDate}
              onChange={(e) => setEditForm((f) => ({ ...f, joiningDate: e.target.value }))}
            />
            <InputField
              label="Phone Number"
              value={editForm.contactPhone}
              onChange={(e) => setEditForm((f) => ({ ...f, contactPhone: e.target.value }))}
            />
            <InputField
              label="Email"
              type="email"
              value={editForm.contactEmail}
              onChange={(e) => setEditForm((f) => ({ ...f, contactEmail: e.target.value }))}
            />
            <InputField
              label="Emergency Contact Name"
              value={editForm.emergencyContactName}
              onChange={(e) =>
                setEditForm((f) => ({ ...f, emergencyContactName: e.target.value }))
              }
            />
            <InputField
              label="Emergency Contact Phone"
              value={editForm.emergencyContactPhone}
              onChange={(e) =>
                setEditForm((f) => ({ ...f, emergencyContactPhone: e.target.value }))
              }
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-700/60">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button type="submit" disabled={savingEdit} className="btn btn-primary btn-sm">
              {savingEdit ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </ModalBasic>
    </div>
  );
}
