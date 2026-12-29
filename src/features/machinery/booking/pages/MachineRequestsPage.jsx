import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  IconBuilding,
  IconCheck,
  IconCircleCheck,
  IconClock,
  IconEye,
  IconFileText,
  IconInbox,
  IconPlayerPlay,
  IconPlus,
  IconSend,
  IconTractor,
  IconUser,
  IconX,
} from "@tabler/icons-react";
import { toast } from "sonner";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import SlidingTabs from "@components/ui/SlidingTabs";
import DataTable from "@components/ui/DataTable";
import ListFilterBar from "@components/ui/ListFilterBar";
import RefreshButton from "@components/ui/RefreshButton";
import StatCard from "@components/ui/StatCard";
import StatusBadge from "@components/ui/StatusBadge";
import EntityLink from "@components/ui/EntityLink";
import { SelectField } from "@components/fields/SelectField";
import MachineryActionConfirmModal from "../../components/MachineryActionConfirmModal";
import RequestFormModal from "../components/RequestFormModal";
import RequestDecisionModal from "../components/RequestDecisionModal";
import {
  listDepartmentMachineRequests,
  listInboxMachineRequests,
  listMyMachineRequests,
} from "@store/slices/machineryBooking.slice";
import { listEmployees } from "@store/slices/employee.slice";
import { listMachines, listMachineryCategories } from "@store/slices/machinery.slice";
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
  REQUEST_PRIORITY_OPTIONS,
  REQUEST_PRIORITY_TONES,
  REQUEST_PURPOSE_LABELS,
  REQUEST_STATUS_LABELS,
  REQUEST_STATUS_OPTIONS,
  REQUEST_STATUS_TONES,
  canCreateMachineRequest,
  formatBookingErrorMessage,
  formatBookingWindow,
  makeBookingIdempotencyKey,
} from "../booking.constants";

export default function MachineRequestsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, can, assignments = [] } = useAccess();
  const canRequest = canCreateMachineRequest(user);
  const isCompanyAdmin =
    can({ roles: [ROLES.PLATFORM_ADMIN, ROLES.COMPANY_OWNER, ROLES.HO_ADMIN] }) ||
    assignments.some((a) => a.scopeType === "COMPANY" && a.roleKey !== "EMPLOYEE");
  const firstProjectId = assignments.find((a) => a.projectId)?.projectId;
  const firstSiteId = assignments.find((a) => a.siteId)?.siteId;
  const [searchParams, setSearchParams] = useSearchParams();
  const prefillMachineId = canRequest ? searchParams.get("machineId") || "" : "";
  const primaryDeptId = user?.primaryDepartment?.departmentId || "";
  const currentUserId = user?.id || null;
  const currentEmployeeId = user?.employeeId || null;

  const {
    myRequests,
    myRequestsNextCursor,
    isLoadingMyRequests,
    departmentRequests,
    departmentRequestsNextCursor,
    isLoadingDepartmentRequests,
    inboxRequests,
    inboxRequestsNextCursor,
    isLoadingInboxRequests,
  } = useSelector((state) => state.machineryBooking);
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

  const [tab, setTab] = useState(canRequest ? "my" : "inbox");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");
  const [siteFilter, setSiteFilter] = useState("ALL");
  const [deptFilter, setDeptFilter] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [formOpen, setFormOpen] = useState(Boolean(prefillMachineId));
  const [cancelTarget, setCancelTarget] = useState(null);
  const [decisionModal, setDecisionModal] = useState({ mode: null, request: null });
  const [busy, setBusy] = useState(false);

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

  const effectiveDeptId = deptFilter || primaryDeptId || departments[0]?.id || "";

  const isSelfRequester = useCallback(
    (r) =>
      Boolean(
        r &&
          ((currentUserId && r.requesterPrincipalId === currentUserId) ||
            (currentEmployeeId &&
              (r.requesterEmployeeId === currentEmployeeId ||
                r.requester?.id === currentEmployeeId)))
      ),
    [currentEmployeeId, currentUserId]
  );

  const loadMy = useCallback(
    (cursor = null) => {
      dispatch(
        listMyMachineRequests({
          append: Boolean(cursor),
          ...(cursor ? { cursor } : {}),
          ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
          ...(siteFilter !== "ALL" ? { siteId: siteFilter } : {}),
          limit: 50,
        })
      );
    },
    [dispatch, statusFilter, siteFilter]
  );

  const loadDept = useCallback(
    (cursor = null) => {
      if (!effectiveDeptId) return;
      dispatch(
        listDepartmentMachineRequests({
          append: Boolean(cursor),
          departmentId: effectiveDeptId,
          ...(cursor ? { cursor } : {}),
          ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
          ...(siteFilter !== "ALL" ? { siteId: siteFilter } : {}),
          limit: 50,
        })
      );
    },
    [dispatch, effectiveDeptId, statusFilter, siteFilter]
  );

  const loadInbox = useCallback(
    (cursor = null) => {
      dispatch(
        listInboxMachineRequests({
          append: Boolean(cursor),
          ...(cursor ? { cursor } : {}),
          ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
          ...(priorityFilter !== "ALL" ? { priority: priorityFilter } : {}),
          ...(siteFilter !== "ALL" ? { siteId: siteFilter } : {}),
          limit: 50,
        })
      );
    },
    [dispatch, statusFilter, priorityFilter, siteFilter]
  );

  useEffect(() => {
    loadMy();
    if (effectiveDeptId) loadDept();
    loadInbox();
  }, [loadMy, loadDept, loadInbox, effectiveDeptId]);

  const activeRows =
    tab === "my" ? myRequests : tab === "department" ? departmentRequests : inboxRequests;
  const activeLoading =
    tab === "my"
      ? isLoadingMyRequests
      : tab === "department"
      ? isLoadingDepartmentRequests
      : isLoadingInboxRequests;
  const activeCursor =
    tab === "my"
      ? myRequestsNextCursor
      : tab === "department"
      ? departmentRequestsNextCursor
      : inboxRequestsNextCursor;

  const reloadActive = useCallback(() => {
    loadMy();
    if (effectiveDeptId) loadDept();
    loadInbox();
  }, [loadMy, loadDept, loadInbox, effectiveDeptId]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return activeRows.filter((r) => {
      if (tab !== "inbox" && priorityFilter !== "ALL" && r.priority !== priorityFilter) {
        return false;
      }
      if (!q) return true;
      return [
        r.code,
        r.workTitle,
        r.machine?.name,
        r.machine?.code,
        r.category?.name,
        r.site?.name,
        r.requester?.displayName,
        r.requestingDepartment?.name,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [activeRows, priorityFilter, searchTerm, tab]);

  const handleSubmitDraft = useCallback(
    async (row) => {
      try {
        await machineryBookingApi.submitRequestApi({
          id: row.id,
          values: { expectedVersion: row.version ?? 0 },
        });
        toast.success(`Submitted ${row.code}`);
        loadMy();
        if (effectiveDeptId) loadDept();
      } catch (err) {
        toast.error(formatBookingErrorMessage(err, "Failed to submit draft"));
      }
    },
    [loadMy, loadDept, effectiveDeptId]
  );

  const confirmCancel = async (reason) => {
    if (!cancelTarget) return;
    setBusy(true);
    try {
      await machineryBookingApi.cancelRequestApi({
        id: cancelTarget.id,
        values: {
          expectedVersion: cancelTarget.version ?? 0,
          ...(reason ? { reason } : {}),
        },
      });
      toast.success(`Cancelled ${cancelTarget.code}`);
      setCancelTarget(null);
      loadMy();
      if (effectiveDeptId) loadDept();
    } catch (err) {
      toast.error(formatBookingErrorMessage(err, "Failed to cancel request"));
    } finally {
      setBusy(false);
    }
  };

  const columns = useMemo(
    () => [
      {
        key: "request",
        header: "Request",
        render: (r) => (
          <div>
            <span className="font-semibold text-xs block text-slate-800 dark:text-slate-100">
              {r.workTitle || "Untitled Request"}
            </span>
            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {r.code} • {REQUEST_PURPOSE_LABELS[r.purpose] || formatText(r.purpose || "OTHER")}
            </span>
          </div>
        ),
      },
      {
        key: "target",
        header: "Machine / Category",
        render: (r) => {
          const m = r.machine;
          if (m?.id) {
            const photoUrls = Array.isArray(m.photoUrls) ? m.photoUrls : [];
            const photoCount = photoUrls.length;
            const makeModel = [m.manufacturer, m.model].filter(Boolean).join(" ");
            const cond = m.initialCondition;
            const condTone =
              cond === "NEW" || cond === "GOOD"
                ? "emerald"
                : cond === "FAIR"
                ? "amber"
                : "rose";
            return (
              <div className="flex items-start gap-2.5 min-w-[210px] max-w-[280px]">
                {m.primaryPhotoUrl ? (
                  <img
                    src={m.primaryPhotoUrl}
                    alt={m.name || "Machine"}
                    className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400 dark:bg-slate-800">
                    <IconTractor size={17} />
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-0.5">
                  <EntityLink
                    type="machine"
                    id={m.id}
                    className="block truncate text-xs font-semibold"
                  >
                    {m.name}
                  </EntityLink>
                  <div className="truncate font-mono text-[10.5px] text-slate-500 dark:text-slate-400">
                    {m.code}
                    {m.serialNumber ? ` • S/N: ${m.serialNumber}` : ""}
                  </div>
                  <div className="truncate text-[10.5px] text-slate-500 dark:text-slate-400">
                    {[m.categoryName || m.category?.name, makeModel]
                      .filter(Boolean)
                      .join(" • ") || "—"}
                  </div>
                  <div className="flex flex-wrap items-center gap-1 pt-0.5">
                    {m.energyType && (
                      <StatusBadge label={formatText(m.energyType)} tone="slate" size="xs" />
                    )}
                    {cond && (
                      <StatusBadge label={formatText(cond)} tone={condTone} size="xs" />
                    )}
                    {photoCount > 1 && (
                      <span className="text-[10px] text-slate-400">
                        +{photoCount - 1} photo{photoCount - 1 === 1 ? "" : "s"}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          }
          if (r.category?.id) {
            return (
              <EntityLink type="machineryCategory" id={r.category.id}>
                <span className="text-xs font-medium">{r.category.name}</span>
              </EntityLink>
            );
          }
          return (
            <span className="text-xs text-slate-600 dark:text-slate-300">
              {r.category?.name || `${formatText(r.selectionMode || "CATEGORY")} request`}
            </span>
          );
        },
      },
      {
        key: "siteDept",
        header: "Site & Dept",
        render: (r) => (
          <div className="text-xs">
            {r.site?.id ? (
              <EntityLink type="site" id={r.site.id} className="font-medium block">
                {r.site.name}
              </EntityLink>
            ) : (
              <span className="text-slate-400 block">—</span>
            )}
            {r.requestingDepartment?.id ? (
              <EntityLink
                type="department"
                id={r.requestingDepartment.id}
                className="text-[11px] text-slate-500 dark:text-slate-400"
              >
                {r.requestingDepartment.name}
              </EntityLink>
            ) : null}
          </div>
        ),
      },
      {
        key: "window",
        header: "Requested Window",
        render: (r) => (
          <span className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            {formatBookingWindow(r.requestedStartAt, r.requestedEndAt)}
          </span>
        ),
      },
      {
        key: "priority",
        header: "Priority",
        render: (r) => (
          <StatusBadge
            label={formatText(r.priority || "NORMAL")}
            tone={REQUEST_PRIORITY_TONES[r.priority] || "blue"}
            size="xs"
          />
        ),
      },
      {
        key: "status",
        header: "Status",
        render: (r) => (
          <StatusBadge
            label={REQUEST_STATUS_LABELS[r.status] || formatText(r.status || "DRAFT")}
            tone={REQUEST_STATUS_TONES[r.status] || "slate"}
            size="xs"
            pop
          />
        ),
      },
    ],
    []
  );

  const handleStartReview = useCallback(
    async (row) => {
      try {
        await machineryBookingApi.startReviewApi({
          id: row.id,
          values: {
            expectedVersion: row.version ?? 0,
            idempotencyKey: makeBookingIdempotencyKey("mr-rev"),
          },
        });
        toast.success(`Started review of ${row.code}`);
        reloadActive();
      } catch (err) {
        toast.error(formatBookingErrorMessage(err, "Failed to start review"));
      }
    },
    [reloadActive]
  );

  const actions = useMemo(
    () => [
      {
        label: "View Details",
        icon: IconEye,
        onClick: (r) => navigate(ROUTES.MACHINERY.REQUEST_DETAILS.replace(":id", r.id)),
      },
      {
        label: "Submit Draft",
        icon: IconSend,
        hidden: (r) => r.status !== "DRAFT",
        onClick: handleSubmitDraft,
      },
      {
        label: "Start Review",
        icon: IconPlayerPlay,
        hidden: (r) => tab !== "inbox" || r.status !== "SUBMITTED",
        locked: (r) => isSelfRequester(r),
        lockReason: "You cannot review your own request. Ask another team member to review it.",
        onClick: handleStartReview,
      },
      {
        label: "Accept & Reserve",
        icon: IconCheck,
        hidden: (r) =>
          tab !== "inbox" || !["SUBMITTED", "UNDER_REVIEW"].includes(r.status),
        locked: (r) => isSelfRequester(r),
        lockReason: "You cannot approve your own request. Ask another team member to review it.",
        onClick: (r) => setDecisionModal({ mode: "accept", request: r }),
      },
      {
        label: "Reject",
        icon: IconX,
        danger: true,
        hidden: (r) =>
          tab !== "inbox" ||
          ["CANCELLED", "REJECTED", "EXPIRED", "ACCEPTED"].includes(r.status),
        locked: (r) => isSelfRequester(r),
        lockReason: "You cannot reject your own request. Ask another team member to review it.",
        onClick: (r) => setDecisionModal({ mode: "reject", request: r }),
      },
      {
        label: "Cancel Request",
        icon: IconX,
        danger: true,
        hidden: (r) =>
          tab === "inbox" ||
          ["CANCELLED", "REJECTED", "EXPIRED"].includes(r.status) ||
          Boolean(r.allocation && (r.allocation.custodyOpen || r.allocation.status !== "RESERVED")),
        onClick: (r) => setCancelTarget(r),
      },
    ],
    [handleStartReview, handleSubmitDraft, isSelfRequester, navigate, tab]
  );

  return (
    <div className="space-y-6 pb-12">
      <PageHeaderBanner
        title="Machine Booking Requests"
        breadcrumbs={[
          { label: "Machinery", to: ROUTES.MACHINERY.ROOT },
          { label: "Requests" },
        ]}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          color="sky"
          icon={IconFileText}
          label="Total Shown"
          value={activeRows.length}
        />
        <StatCard
          color="amber"
          icon={IconClock}
          label="Pending Review"
          value={
            activeRows.filter((r) =>
              ["SUBMITTED", "UNDER_REVIEW", "CLARIFICATION_REQUIRED", "ALTERNATIVE_PROPOSED", "ON_HOLD"].includes(
                r.status
              )
            ).length
          }
        />
        <StatCard
          color="teal"
          icon={IconCircleCheck}
          label="Approved"
          value={activeRows.filter((r) => r.status === "ACCEPTED").length}
        />
        <StatCard
          color="rose"
          icon={IconX}
          label="Rejected / Cancelled"
          value={
            activeRows.filter((r) =>
              ["REJECTED", "CANCELLED", "EXPIRED"].includes(r.status)
            ).length
          }
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SlidingTabs
          variant="pill"
          size="sm"
          ariaLabel="Machine requests views"
          value={tab}
          onChange={setTab}
          tabs={[
            ...(canRequest
              ? [{ value: "my", label: "My Requests", badge: myRequests.length, icon: IconUser }]
              : []),
            {
              value: "department",
              label: "Department",
              badge: departmentRequests.length,
              icon: IconBuilding,
            },
            {
              value: "inbox",
              label: "Review Inbox",
              badge: inboxRequests.length,
              icon: IconInbox,
            },
          ]}
        />

        <div className="flex items-center gap-2">
          {tab === "department" && (
            <div className="w-48">
              <SelectField
                aria-label="Filter by department"
                placeholder="Select department"
                value={effectiveDeptId}
                onChange={(e) => setDeptFilter(e.target.value)}
                options={departments.map((d) => ({ value: d.id, label: d.name }))}
              />
            </div>
          )}
          {canRequest && (
            <button
              type="button"
              onClick={() => setFormOpen(true)}
              className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
            >
              <IconPlus size={15} />
              <span>New Request</span>
            </button>
          )}
          <RefreshButton
            onClick={reloadActive}
            loading={activeLoading}
            className="h-9 w-9 inline-flex items-center justify-center border border-slate-200 dark:border-slate-700/60"
          />
        </div>
      </div>

      <ListFilterBar
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search by code, work title, or machine..."
        filters={[
          {
            id: "mr-status",
            label: "Status",
            value: statusFilter,
            onChange: setStatusFilter,
            options: REQUEST_STATUS_OPTIONS,
          },
          {
            id: "mr-priority",
            label: "Priority",
            value: priorityFilter,
            onChange: setPriorityFilter,
            options: [{ value: "ALL", label: "All Priorities" }, ...REQUEST_PRIORITY_OPTIONS],
          },
          {
            id: "mr-site",
            label: "Site",
            value: siteFilter,
            onChange: setSiteFilter,
            options: [
              { value: "ALL", label: "All Sites" },
              ...sites.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` })),
            ],
          },
        ]}
      />

      <DataTable
        columns={columns}
        data={filteredRows}
        actions={actions}
        loading={activeLoading}
        onRowClick={(r) => navigate(ROUTES.MACHINERY.REQUEST_DETAILS.replace(":id", r.id))}
        empty={{
          icon: IconSend,
          title:
            tab === "my"
              ? "No Requests Yet"
              : tab === "inbox"
              ? "Review Inbox Clear"
              : "No Department Requests",
          description:
            tab === "my"
              ? "Create a draft machine booking request to get started."
              : tab === "inbox"
              ? "No pending requests require machinery team review right now."
              : "No machine booking requests exist for the selected department.",
        }}
      />

      {activeCursor && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() =>
              tab === "my"
                ? loadMy(activeCursor)
                : tab === "department"
                ? loadDept(activeCursor)
                : loadInbox(activeCursor)
            }
            disabled={activeLoading}
            className="btn btn-outline btn-sm"
          >
            Load More
          </button>
        </div>
      )}

      <RequestFormModal
        isOpen={canRequest && formOpen}
        onClose={() => {
          setFormOpen(false);
          if (prefillMachineId) {
            searchParams.delete("machineId");
            setSearchParams(searchParams, { replace: true });
          }
        }}
        initialMachineId={prefillMachineId}
        defaultDepartmentId={primaryDeptId}
        sites={sites}
        departments={departments}
        machines={machines}
        categories={categories}
        onSaved={(created) => {
          loadMy();
          if (effectiveDeptId) loadDept();
          if (created?.id) {
            navigate(ROUTES.MACHINERY.REQUEST_DETAILS.replace(":id", created.id));
          }
        }}
      />

      <MachineryActionConfirmModal
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={confirmCancel}
        title="Cancel Machine Request"
        description={
          cancelTarget
            ? `Cancel request ${cancelTarget.code} (${cancelTarget.workTitle})?`
            : ""
        }
        confirmLabel="Cancel Request"
        tone="danger"
        requireReason={cancelTarget?.status !== "DRAFT"}
        showReason
        reasonMinLength={cancelTarget?.status === "DRAFT" ? 0 : 10}
        loading={busy}
      />

      <RequestDecisionModal
        mode={decisionModal.mode}
        request={decisionModal.request}
        machines={machines}
        employees={employees}
        onClose={() => setDecisionModal({ mode: null, request: null })}
        onDone={(res) => {
          reloadActive();
          if (res?.id) {
            navigate(ROUTES.MACHINERY.REQUEST_DETAILS.replace(":id", res.id));
          }
        }}
      />
    </div>
  );
}
