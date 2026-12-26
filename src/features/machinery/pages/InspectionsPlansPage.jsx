import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  IconCalendarEvent,
  IconCheck,
  IconChecklist,
  IconEye,
  IconInbox,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlus,
  IconRefresh,
  IconUserPlus,
  IconX,
} from "@tabler/icons-react";
import { toast } from "sonner";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import DataTable from "@components/ui/DataTable";
import ModalBasic from "@components/ui/ModalBasic";
import RefreshButton from "@components/ui/RefreshButton";
import StatusBadge from "@components/ui/StatusBadge";
import EntityLink from "@components/ui/EntityLink";
import PermissionLock from "@components/ui/PermissionLock";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import MachineryActionConfirmModal from "../components/MachineryActionConfirmModal";
import {
  listDepartmentInboxTasks,
  listInspectionPlans,
  listInspectionTasks,
  listMyInspectionTasks,
} from "@store/slices/machineryInspection.slice";
import { listMachines, listMachineryCategories } from "@store/slices/machinery.slice";
import { listSites } from "@store/slices/site.slice";
import { listDepartments } from "@store/slices/department.slice";
import { listEmployees } from "@store/slices/employee.slice";
import { fetchProjectTeam } from "@store/slices/project.slice";
import { fetchSiteTeam } from "@store/slices/site.slice";
import machineryInspectionApi from "@store/api/machineryInspection.api";
import ReportReviewModal from "../components/ReportReviewModal";
import TaskExecutionModal from "../components/TaskExecutionModal";
import useAccess from "@hooks/useAccess";
import { PERMISSIONS } from "@constants/permissions";
import { extractApiError } from "@utils/error.handlers";
import { extractList } from "@utils/api.utils";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";

const PURPOSE_OPTIONS = [
  { value: "PRE_USE", label: "Pre-Use" },
  { value: "PERIODIC", label: "Periodic" },
  { value: "POST_REPAIR", label: "Post Repair" },
  { value: "INITIAL_RECEIPT", label: "Initial Receipt" },
  { value: "RELOCATION_REASSEMBLY", label: "Relocation / Reassembly" },
];

export default function InspectionsPlansPage() {
  const dispatch = useDispatch();
  const { can, user, assignments } = useAccess();
  const isCompanyAdmin = Boolean(user?.isCompanyScoped);
  const firstProjectId = assignments.find((a) => a.projectId)?.projectId;
  const firstSiteId = assignments.find((a) => a.siteId)?.siteId;
  const canConfigure = can({
    permissions: [PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE, PERMISSIONS.MACHINERY.MACHINE_MANAGE],
  });
  const canReview = can({ permissions: [PERMISSIONS.MACHINERY.MACHINE_REVIEW] });

  const {
    plans,
    isLoadingPlans,
    tasks,
    isLoadingTasks,
    inboxTasks,
    isLoadingInbox,
    myTasks,
    isLoadingMyTasks,
  } = useSelector((state) => state.machineryInspection);
  const { machines, categories } = useSelector((state) => state.machinery);
  const { sitesData, siteTeam } = useSelector((state) => state.site);
  const { departmentsData } = useSelector((state) => state.department);
  const { projectTeam } = useSelector((state) => state.project);
  const { employeesData } = useSelector((state) => state.employee);

  const sites = useMemo(() => extractList(sitesData), [sitesData]);
  const departments = useMemo(() => extractList(departmentsData), [departmentsData]);
  const employees = useMemo(() => {
    if (isCompanyAdmin) return extractList(employeesData);
    const team = firstProjectId ? projectTeam : siteTeam;
    return extractList(team).map((m) => m.employee || m);
  }, [isCompanyAdmin, employeesData, firstProjectId, projectTeam, siteTeam]);

  const [tab, setTab] = useState("plans");
  const [retirePlanTarget, setRetirePlanTarget] = useState(null);
  const [cancelTaskTarget, setCancelTaskTarget] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Plan Create Modal
  const [planModal, setPlanModal] = useState(false);
  const [planForm, setPlanForm] = useState({
    name: "",
    purpose: "PERIODIC",
    siteId: "",
    categoryId: "",
    departmentId: "",
    intervalDays: 30,
    startDate: new Date().toISOString().slice(0, 10),
  });

  // Plan Occurrences Modal
  const [occModal, setOccModal] = useState({ open: false, plan: null, items: [], loading: false });

  // Create Task Modal
  const [taskModal, setTaskModal] = useState(false);
  const [taskForm, setTaskForm] = useState({
    machineId: "",
    assignedDepartmentId: "",
    purpose: "PRE_USE",
    dueAt: "",
    leadEmployeeId: "",
    instructions: "",
  });

  // Reassign Modal
  const [reassignModal, setReassignModal] = useState({
    open: false,
    task: null,
    employeeId: "",
    assignedDepartmentId: "",
    reason: "",
  });

  // Report Review Modal
  const [reviewModal, setReviewModal] = useState({
    open: false,
    payload: null,
    loading: false,
  });

  // Inspector Execution Modal (Start / Draft / Submit)
  const [execModal, setExecModal] = useState({
    open: false,
    payload: null,
    loading: false,
  });

  const loadAll = useCallback(() => {
    dispatch(listInspectionPlans({ limit: 50 }));
    dispatch(listInspectionTasks({ limit: 50 }));
    dispatch(listDepartmentInboxTasks({ limit: 50 }));
    dispatch(listMyInspectionTasks({ limit: 50 }));
    if (!machines.length) dispatch(listMachines({ limit: 100 }));
    if (!categories.length) dispatch(listMachineryCategories());
    if (!sites.length) dispatch(listSites());
    if (!departments.length) dispatch(listDepartments({ limit: 100 }));
    if (!employees.length) {
      if (isCompanyAdmin) {
        dispatch(listEmployees({ limit: 100 }));
      } else if (firstProjectId) {
        dispatch(fetchProjectTeam({ projectId: firstProjectId }));
      } else if (firstSiteId) {
        dispatch(fetchSiteTeam({ siteId: firstSiteId }));
      }
    }
  }, [
    dispatch,
    machines.length,
    categories.length,
    sites.length,
    departments.length,
    employees.length,
    isCompanyAdmin,
    firstProjectId,
    firstSiteId,
  ]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // =========================
  // PLANS HANDLERS
  // =========================
  const handleCreatePlan = async (e) => {
    e.preventDefault();
    if (!planForm.siteId || !planForm.departmentId) {
      toast.error("Please select both a Site and a Performing Department");
      return;
    }
    const intervalValue = Math.max(1, Math.min(52, Number(planForm.intervalDays) || 30));
    try {
      await machineryInspectionApi.createPlanApi({
        idempotencyKey: `insp-plan-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: planForm.name.trim(),
        purpose: planForm.purpose,
        siteId: planForm.siteId,
        machineSelection: planForm.categoryId
          ? {
              mode: "CATEGORY",
              categoryIds: [planForm.categoryId],
              includeFutureMachines: true,
            }
          : {
              mode: "ALL_IN_SITE",
              includeFutureMachines: true,
            },
        schedule: {
          kind: "CUSTOM_INTERVAL",
          intervalValue,
          intervalUnit: "DAYS",
          startDate: planForm.startDate || new Date().toISOString().slice(0, 10),
          dueTimeMinutes: 540,
          completionDeadlineMinutes: 1080,
        },
        assignmentRule: {
          mode: "DEPARTMENT",
          departmentId: planForm.departmentId,
        },
        reminderPolicy: {
          offsetsMinutes: [60],
          overdueReminders: { enabled: false },
          escalation: { enabled: false },
        },
      });
      toast.success("Inspection plan created as DRAFT");
      setPlanModal(false);
      setPlanForm({
        name: "",
        purpose: "PERIODIC",
        siteId: "",
        categoryId: "",
        departmentId: "",
        intervalDays: 30,
        startDate: new Date().toISOString().slice(0, 10),
      });
      dispatch(listInspectionPlans({ limit: 50 }));
    } catch (err) {
      toast.error(extractApiError(err, "Failed to create inspection plan"));
    }
  };

  const runPlanLifecycle = useCallback(
    async (fn, plan, label) => {
      try {
        await fn({ id: plan.id, expectedVersion: plan.version ?? 0 });
        toast.success(`Plan ${label}`);
        dispatch(listInspectionPlans({ limit: 50 }));
      } catch (err) {
        toast.error(extractApiError(err, `Failed to ${label} plan`));
      }
    },
    [dispatch]
  );

  const openOccurrences = useCallback(async (plan) => {
    setOccModal({ open: true, plan, items: [], loading: true });
    try {
      const res = await machineryInspectionApi.listPlanOccurrencesApi(plan.id, { limit: 50 });
      setOccModal({ open: true, plan, items: extractList(res.data, "occurrences"), loading: false });
    } catch (err) {
      setOccModal({ open: true, plan, items: [], loading: false });
      toast.error(extractApiError(err, "Failed to load occurrences"));
    }
  }, []);

  const handleRecoverFanout = async (occurrenceId) => {
    if (!occModal.plan) return;
    try {
      await machineryInspectionApi.recoverPlanFanoutApi({
        id: occModal.plan.id,
        occurrenceId,
        reason: "Fanout recovery triggered via Admin Panel",
      });
      toast.success("Fanout recovery triggered");
      openOccurrences(occModal.plan);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to recover fanout"));
    }
  };

  // =========================
  // TASKS & REPORTS HANDLERS
  // =========================
  const handleCreateTask = async (e) => {
    e.preventDefault();
    const assignedDepartmentId = taskForm.assignedDepartmentId;
    if (!assignedDepartmentId) {
      toast.error("Please select a performing department");
      return;
    }
    const assignmentMode = taskForm.leadEmployeeId ? "EMPLOYEE" : "DEPARTMENT";
    try {
      await machineryInspectionApi.createTaskApi({
        machineId: taskForm.machineId,
        purpose: taskForm.purpose,
        assignmentMode,
        assignedDepartmentId,
        ...(assignmentMode === "EMPLOYEE"
          ? { leadEmployeeId: taskForm.leadEmployeeId }
          : {}),
        ...(taskForm.dueAt ? { dueAt: new Date(taskForm.dueAt).toISOString() } : {}),
        ...(taskForm.instructions.trim()
          ? { instructions: taskForm.instructions.trim() }
          : {}),
        idempotencyKey: `insp-task-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      });
      toast.success("Ad-hoc inspection task created");
      setTaskModal(false);
      setTaskForm({
        machineId: "",
        assignedDepartmentId: "",
        purpose: "PRE_USE",
        dueAt: "",
        leadEmployeeId: "",
        instructions: "",
      });
      dispatch(listInspectionTasks({ limit: 50 }));
      dispatch(listDepartmentInboxTasks({ limit: 50 }));
    } catch (err) {
      toast.error(extractApiError(err, "Failed to create inspection task"));
    }
  };

  const handleReassignTask = async (e) => {
    e.preventDefault();
    if (!reassignModal.task || !reassignModal.employeeId || !reassignModal.assignedDepartmentId) {
      return;
    }
    const reason = reassignModal.reason.trim();
    if (reason.length < 10) {
      toast.error("Reason must be at least 10 characters");
      return;
    }
    try {
      await machineryInspectionApi.reassignTaskApi({
        id: reassignModal.task.id,
        values: {
          expectedVersion: reassignModal.task.version ?? 0,
          reason,
          assignmentMode: "EMPLOYEE",
          assignedDepartmentId: reassignModal.assignedDepartmentId,
          leadEmployeeId: reassignModal.employeeId,
        },
      });
      toast.success("Task reassigned");
      setReassignModal({
        open: false,
        task: null,
        employeeId: "",
        assignedDepartmentId: "",
        reason: "",
      });
      dispatch(listInspectionTasks({ limit: 50 }));
    } catch (err) {
      toast.error(extractApiError(err, "Failed to reassign task"));
    }
  };

  const openReportReview = useCallback(async (task) => {
    const reportId = task.reportId || task.report?.id;
    if (!reportId) {
      toast.info("No inspection report attached to this task yet");
      return;
    }
    setReviewModal({ open: true, payload: null, loading: true });
    try {
      const res = await machineryInspectionApi.getReportApi(reportId);
      setReviewModal({
        open: true,
        payload: res.data,
        loading: false,
      });
    } catch (err) {
      setReviewModal({ open: false, payload: null, loading: false });
      toast.error(extractApiError(err, "Failed to load inspection report"));
    }
  }, []);

  const handleSubmitReportDecision = async ({ reportId, revision, decision, notes }) => {
    try {
      await machineryInspectionApi.reviewReportApi({
        id: reportId,
        values: { revision, decision, notes },
      });
      toast.success(`Inspection report ${decision.toLowerCase()}`);
      loadAll();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to review report"));
      throw err;
    }
  };

  const handleStartOrExecuteTask = useCallback(
    async (task) => {
      let reportId = task.reportId || task.report?.id;
      try {
        if (task.status === "ASSIGNED" || !reportId) {
          const startRes = await machineryInspectionApi.startTaskApi({
            id: task.id,
            expectedVersion: task.version ?? 0,
          });
          reportId =
            startRes.data?.report?.id ||
            startRes.data?.reportId ||
            startRes.data?.task?.reportId ||
            reportId;
          toast.success("Inspection started");
          dispatch(listMyInspectionTasks({ limit: 50 }));
          dispatch(listInspectionTasks({ limit: 50 }));
        }
        if (!reportId) {
          toast.info("Task started — no report ID returned yet. Refresh and click Execute.");
          return;
        }
        setExecModal({ open: true, payload: null, loading: true });
        const repRes = await machineryInspectionApi.getReportApi(reportId);
        setExecModal({ open: true, payload: repRes.data, loading: false });
      } catch (err) {
        setExecModal({ open: false, payload: null, loading: false });
        toast.error(extractApiError(err, "Failed to start/open inspection task"));
      }
    },
    [dispatch]
  );

  const planActions = useMemo(
    () => [
      { label: "Occurrences", icon: IconEye, onClick: openOccurrences },
      {
        label: "Activate",
        icon: IconCheck,
        hidden: (p) => p.status !== "DRAFT",
        locked: () => !canConfigure,
        lockReason: "Requires permission to activate inspection plans.",
        onClick: (p) => runPlanLifecycle(machineryInspectionApi.activatePlanApi, p, "activated"),
      },
      {
        label: "Pause",
        icon: IconPlayerPause,
        hidden: (p) => p.status !== "ACTIVE",
        locked: () => !canConfigure,
        lockReason: "Requires permission to pause inspection plans.",
        onClick: (p) => runPlanLifecycle(machineryInspectionApi.pausePlanApi, p, "paused"),
      },
      {
        label: "Resume",
        icon: IconPlayerPlay,
        hidden: (p) => p.status !== "PAUSED",
        locked: () => !canConfigure,
        lockReason: "Requires permission to resume inspection plans.",
        onClick: (p) => runPlanLifecycle(machineryInspectionApi.resumePlanApi, p, "resumed"),
      },
      {
        label: "Retire",
        icon: IconX,
        danger: true,
        hidden: (p) => p.status === "RETIRED",
        locked: () => !canConfigure,
        lockReason: "Requires permission to retire inspection plans.",
        onClick: (p) => setRetirePlanTarget(p),
      },
    ],
    [canConfigure, openOccurrences, runPlanLifecycle]
  );

  const taskActions = useMemo(
    () => [
      {
        label: "Review Report",
        icon: IconCheck,
        hidden: () => !canReview,
        onClick: openReportReview,
      },
      {
        label: "Reassign",
        icon: IconUserPlus,
        hidden: (t) => t.status === "COMPLETED" || t.status === "CANCELLED",
        locked: () => !canConfigure,
        lockReason: "Requires permission to reassign inspection tasks.",
        onClick: (t) =>
          setReassignModal({
            open: true,
            task: t,
            employeeId: "",
            assignedDepartmentId:
              t.assignedDepartment?.id ||
              t.assignedDepartmentId ||
              t.backingDepartment?.id ||
              t.departmentId ||
              "",
            reason: "",
          }),
      },
      {
        label: "Cancel Task",
        icon: IconX,
        danger: true,
        hidden: (t) => t.status === "COMPLETED" || t.status === "CANCELLED",
        locked: () => !canConfigure,
        lockReason: "Requires permission to cancel inspection tasks.",
        onClick: (t) => setCancelTaskTarget(t),
      },
    ],
    [canConfigure, canReview, openReportReview]
  );

  return (
    <div className="space-y-6 pb-12">
      <PageHeaderBanner
        title="Inspection Plans & Tasks"
        breadcrumbs={[
          { label: "Machinery", to: "/machinery" },
          { label: "Inspections & Plans" },
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Inspection plans and tasks sections"
          className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 dark:bg-slate-800/60"
        >
          {[
            { key: "plans", label: `Inspection Plans (${plans.length})`, icon: IconCalendarEvent },
            { key: "myTasks", label: `My Tasks (${myTasks.length})`, icon: IconPlayerPlay },
            { key: "tasks", label: `All Tasks (${tasks.length})`, icon: IconChecklist },
            { key: "inbox", label: `Department Inbox (${inboxTasks.length})`, icon: IconInbox },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.key)}
                className={`motion-underline inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all ${
                  active
                    ? "bg-white text-slate-800 shadow-sm dark:bg-[#1C2536] dark:text-white"
                    : "text-slate-500 hover:text-slate-700 dark:text-slate-400"
                }`}
              >
                <Icon size={15} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {tab === "plans" && (
            <PermissionLock
              allowed={canConfigure}
              permission={PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE}
              reason="Requires permission to create inspection plans."
            >
              <button
                type="button"
                onClick={() => setPlanModal(true)}
                className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
              >
                <IconPlus size={15} />
                <span>New Plan</span>
              </button>
            </PermissionLock>
          )}
          {tab !== "plans" && (
            <PermissionLock
              allowed={canConfigure}
              permission={PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE}
              reason="Requires permission to create ad-hoc inspection tasks."
            >
              <button
                type="button"
                onClick={() => setTaskModal(true)}
                className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
              >
                <IconPlus size={15} />
                <span>One-Time Inspection</span>
              </button>
            </PermissionLock>
          )}
          <RefreshButton
            onClick={loadAll}
            loading={isLoadingPlans || isLoadingTasks || isLoadingInbox || isLoadingMyTasks}
            className="h-9 w-9 inline-flex items-center justify-center border border-slate-200 dark:border-slate-700/60"
          />
        </div>
      </div>

      {tab === "plans" && (
        <DataTable
          columns={[
            {
              key: "name",
              header: "Plan",
              render: (p) => (
                <div>
                  <span className="font-semibold text-xs block">{p.name}</span>
                  <span className="text-[11px] text-slate-400">
                    {formatText(p.purpose)} • Every {p.intervalDays ?? "—"} day(s)
                  </span>
                </div>
              ),
            },
            {
              key: "site",
              header: "Site",
              render: (p) =>
                p.site?.id ? (
                  <EntityLink type="site" id={p.site.id} className="text-xs font-medium">
                    {p.site.name}
                  </EntityLink>
                ) : (
                  <span className="text-xs text-slate-400">—</span>
                ),
            },
            {
              key: "status",
              header: "Status",
              render: (p) => (
                <StatusBadge
                  label={formatText(p.status || "DRAFT")}
                  tone={
                    p.status === "ACTIVE"
                      ? "emerald"
                      : p.status === "PAUSED"
                      ? "amber"
                      : p.status === "RETIRED"
                      ? "rose"
                      : "slate"
                  }
                  size="xs"
                />
              ),
            },
          ]}
          data={plans}
          actions={planActions}
          loading={isLoadingPlans}
          empty={{
            icon: IconCalendarEvent,
            title: "No Inspection Plans",
            description: "Create a recurring inspection plan to schedule checks automatically.",
          }}
        />
      )}

      {tab === "myTasks" && (
        <DataTable
          columns={[
            {
              key: "machine",
              header: "Machine & Purpose",
              render: (t) => (
                <div>
                  <span className="font-semibold text-xs block">
                    {t.machine?.name || t.machineId}
                  </span>
                  <span className="text-[11px] text-slate-400">{formatText(t.purpose)}</span>
                </div>
              ),
            },
            {
              key: "dueAt",
              header: "Due",
              render: (t) => (
                <span className="text-xs tabular-nums">
                  {t.dueAt ? formatDate(t.dueAt) : "—"}
                </span>
              ),
            },
            {
              key: "status",
              header: "Status",
              render: (t) => (
                <StatusBadge
                  label={formatText(t.status || "ASSIGNED")}
                  tone={
                    t.status === "COMPLETED"
                      ? "emerald"
                      : t.status === "AWAITING_REVIEW"
                      ? "indigo"
                      : t.status === "RETURNED"
                      ? "rose"
                      : "amber"
                  }
                  size="xs"
                />
              ),
            },
          ]}
          data={myTasks}
          actions={[
            {
              label: "Start / Execute",
              icon: IconPlayerPlay,
              hidden: (t) =>
                !["ASSIGNED", "IN_PROGRESS", "RETURNED"].includes(t.status),
              onClick: handleStartOrExecuteTask,
            },
            {
              label: "View Report",
              icon: IconEye,
              hidden: (t) => !(t.reportId || t.report?.id),
              onClick: openReportReview,
            },
          ]}
          loading={isLoadingMyTasks}
          empty={{
            icon: IconPlayerPlay,
            title: "No Assigned Inspection Tasks",
            description: "Tasks assigned to you or claimed from the Department Inbox appear here.",
          }}
        />
      )}

      {tab === "tasks" && (
        <DataTable
          columns={[
            {
              key: "machine",
              header: "Machine & Purpose",
              render: (t) => (
                <div>
                  <span className="font-semibold text-xs block">
                    {t.machine?.name || t.machineId}
                  </span>
                  <span className="text-[11px] text-slate-400">{formatText(t.purpose)}</span>
                </div>
              ),
            },
            {
              key: "dueAt",
              header: "Due",
              render: (t) => (
                <span className="text-xs tabular-nums">
                  {t.dueAt ? formatDate(t.dueAt) : "—"}
                </span>
              ),
            },
            {
              key: "status",
              header: "Status",
              render: (t) => (
                <StatusBadge
                  label={formatText(t.status || "OPEN")}
                  tone={
                    t.status === "COMPLETED" || t.status === "APPROVED"
                      ? "emerald"
                      : t.status === "SUBMITTED"
                      ? "indigo"
                      : t.status === "CANCELLED"
                      ? "rose"
                      : "amber"
                  }
                  size="xs"
                />
              ),
            },
          ]}
          data={tasks}
          actions={taskActions}
          loading={isLoadingTasks}
          empty={{
            icon: IconChecklist,
            title: "No Inspection Tasks",
            description: "Tasks generated by plans or created ad-hoc will appear here.",
          }}
        />
      )}

      {tab === "inbox" && (
        <DataTable
          columns={[
            {
              key: "machine",
              header: "Unclaimed Task",
              render: (t) => (
                <div>
                  <span className="font-semibold text-xs block">
                    {t.machine?.name || t.machineId}
                  </span>
                  <span className="text-[11px] text-slate-400">{formatText(t.purpose)}</span>
                </div>
              ),
            },
            {
              key: "dueAt",
              header: "Due",
              render: (t) => (
                <span className="text-xs tabular-nums">
                  {t.dueAt ? formatDate(t.dueAt) : "—"}
                </span>
              ),
            },
          ]}
          data={inboxTasks}
          actions={[
            {
              label: "Claim Task",
              icon: IconCheck,
              onClick: async (t) => {
                try {
                  await machineryInspectionApi.claimTaskApi({
                    id: t.id,
                    expectedVersion: t.version ?? 0,
                  });
                  toast.success("Task claimed");
                  loadAll();
                } catch (err) {
                  toast.error(extractApiError(err, "Failed to claim task"));
                }
              },
            },
          ]}
          loading={isLoadingInbox}
          empty={{
            icon: IconInbox,
            title: "Department Inbox Empty",
            description: "No unclaimed inspection tasks right now.",
          }}
        />
      )}

      {/* Create Plan Modal */}
      <ModalBasic
        isOpen={planModal}
        onClose={() => setPlanModal(false)}
        title="New Recurring Inspection Plan"
        size="md"
      >
        <form onSubmit={handleCreatePlan} className="p-6 space-y-4">
          <InputField
            label="Plan Name"
            required
            placeholder="e.g. Monthly Earthmoving Safety Check"
            value={planForm.name}
            onChange={(e) => setPlanForm((p) => ({ ...p, name: e.target.value }))}
          />
          <div className="grid grid-cols-2 gap-4">
            <SelectField
              label="Purpose"
              options={PURPOSE_OPTIONS.filter((o) => o.value !== "INITIAL_RECEIPT")}
              value={planForm.purpose}
              onChange={(e) => setPlanForm((p) => ({ ...p, purpose: e.target.value }))}
            />
            <InputField
              type="number"
              label="Interval (Days)"
              min={1}
              max={52}
              value={planForm.intervalDays}
              onChange={(e) => setPlanForm((p) => ({ ...p, intervalDays: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <InputField
              type="date"
              label="Start Date"
              required
              value={planForm.startDate}
              onChange={(e) => setPlanForm((p) => ({ ...p, startDate: e.target.value }))}
            />
            <SelectField
              label="Site"
              required
              placeholder="Select Site"
              options={sites.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
              value={planForm.siteId}
              onChange={(e) => setPlanForm((p) => ({ ...p, siteId: e.target.value }))}
            />
          </div>
          <SelectField
            label="Performing Department"
            required
            placeholder="Select Department"
            options={departments.map((d) => ({ value: d.id, label: d.name }))}
            value={planForm.departmentId}
            onChange={(e) => setPlanForm((p) => ({ ...p, departmentId: e.target.value }))}
          />
          <SelectField
            label="Category (Optional)"
            placeholder="All Categories in Site"
            options={categories.map((c) => ({ value: c.id, label: c.name }))}
            value={planForm.categoryId}
            onChange={(e) => setPlanForm((p) => ({ ...p, categoryId: e.target.value }))}
          />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPlanModal(false)} className="btn btn-outline btn-sm">
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Create Plan
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Occurrences Modal */}
      <ModalBasic
        isOpen={occModal.open}
        onClose={() => setOccModal({ open: false, plan: null, items: [], loading: false })}
        title={`Plan Occurrences — ${occModal.plan?.name || ""}`}
        size="lg"
      >
        <div className="p-6 space-y-3 max-h-[70vh] overflow-y-auto">
          {occModal.loading ? (
            <p className="text-xs text-slate-400">Loading occurrences...</p>
          ) : !occModal.items.length ? (
            <p className="text-xs text-slate-400">No occurrences generated yet.</p>
          ) : (
            occModal.items.map((occ) => (
              <div
                key={occ.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-700/60 p-3 text-xs"
              >
                <div>
                  <span className="font-semibold block">
                    {occ.occurrenceDate || formatDate(occ.dueAtUtc || occ.createdAt)}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Status: {occ.status}
                    {occ.fanoutAttempts ? ` • Attempts: ${occ.fanoutAttempts}` : ""}
                    {occ.fanoutSuspended ? " • Fanout Suspended" : ""}
                  </span>
                </div>
                {occ.fanoutSuspended ? (
                  <button
                    type="button"
                    onClick={() => handleRecoverFanout(occ.id)}
                    className="btn btn-outline btn-xs inline-flex items-center gap-1"
                  >
                    <IconRefresh size={13} />
                    <span>Recover Fanout</span>
                  </button>
                ) : (
                  <StatusBadge label={formatText(occ.status || "OK")} tone="emerald" size="xs" />
                )}
              </div>
            ))
          )}
        </div>
      </ModalBasic>

      {/* Ad-Hoc Task Modal */}
      <ModalBasic
        isOpen={taskModal}
        onClose={() => setTaskModal(false)}
        title="Create Ad-Hoc Inspection Task"
        size="md"
      >
        <form onSubmit={handleCreateTask} className="p-6 space-y-4">
          <SelectField
            label="Machine"
            required
            options={machines.map((m) => ({ value: m.id, label: `${m.name} (${m.code})` }))}
            value={taskForm.machineId}
            onChange={(e) => {
              const machineId = e.target.value;
              const selected = machines.find((m) => m.id === machineId);
              setTaskForm((p) => ({
                ...p,
                machineId,
                assignedDepartmentId: p.assignedDepartmentId || selected?.departmentId || "",
              }));
            }}
          />
          <SelectField
            label="Performing Department"
            required
            placeholder="Select Department"
            options={departments.map((d) => ({ value: d.id, label: d.name }))}
            value={taskForm.assignedDepartmentId}
            onChange={(e) =>
              setTaskForm((p) => ({ ...p, assignedDepartmentId: e.target.value }))
            }
          />
          <SelectField
            label="Purpose"
            options={PURPOSE_OPTIONS.filter((o) => o.value !== "INITIAL_RECEIPT")}
            value={taskForm.purpose}
            onChange={(e) => setTaskForm((p) => ({ ...p, purpose: e.target.value }))}
          />
          <InputField
            type="datetime-local"
            label="Due At (Optional)"
            value={taskForm.dueAt}
            onChange={(e) => setTaskForm((p) => ({ ...p, dueAt: e.target.value }))}
          />
          <SelectField
            label="Assign Lead Employee (Optional)"
            placeholder="Send to Department Inbox"
            options={employees.map((e) => ({
              value: e.id,
              label: `${e.displayName} (${e.employeeCode})`,
            }))}
            value={taskForm.leadEmployeeId}
            onChange={(e) => setTaskForm((p) => ({ ...p, leadEmployeeId: e.target.value }))}
          />
          <TextareaField
            label="Instructions (Optional)"
            rows={2}
            value={taskForm.instructions}
            onChange={(e) => setTaskForm((p) => ({ ...p, instructions: e.target.value }))}
          />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTaskModal(false)} className="btn btn-outline btn-sm">
              Cancel
            </button>
            <button
              type="submit"
              disabled={!taskForm.machineId || !taskForm.assignedDepartmentId}
              className="btn btn-primary btn-sm"
            >
              Create Task
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Reassign Task Modal */}
      <ModalBasic
        isOpen={reassignModal.open}
        onClose={() =>
          setReassignModal({
            open: false,
            task: null,
            employeeId: "",
            assignedDepartmentId: "",
            reason: "",
          })
        }
        title="Reassign Inspection Task"
        size="sm"
      >
        <form onSubmit={handleReassignTask} className="p-6 space-y-4">
          <SelectField
            label="Performing Department"
            required
            placeholder="Select Department"
            options={departments.map((d) => ({ value: d.id, label: d.name }))}
            value={reassignModal.assignedDepartmentId}
            onChange={(e) =>
              setReassignModal((p) => ({ ...p, assignedDepartmentId: e.target.value }))
            }
          />
          <SelectField
            label="New Assignee"
            required
            options={employees.map((e) => ({
              value: e.id,
              label: `${e.displayName} (${e.employeeCode})`,
            }))}
            value={reassignModal.employeeId}
            onChange={(e) => setReassignModal((p) => ({ ...p, employeeId: e.target.value }))}
          />
          <TextareaField
            label="Reason (min 10 characters)"
            helperText={`${reassignModal.reason.trim().length}/10 characters minimum`}
            required
            rows={2}
            value={reassignModal.reason}
            onChange={(e) => setReassignModal((p) => ({ ...p, reason: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() =>
                setReassignModal({
                  open: false,
                  task: null,
                  employeeId: "",
                  assignedDepartmentId: "",
                  reason: "",
                })
              }
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                !reassignModal.employeeId ||
                !reassignModal.assignedDepartmentId ||
                reassignModal.reason.trim().length < 10
              }
              className="btn btn-primary btn-sm"
            >
              Reassign
            </button>
          </div>
        </form>
      </ModalBasic>

      <ReportReviewModal
        isOpen={reviewModal.open}
        onClose={() => setReviewModal({ open: false, payload: null, loading: false })}
        loading={reviewModal.loading}
        payload={reviewModal.payload}
        canReview={canReview}
        onSubmitDecision={handleSubmitReportDecision}
      />

      <TaskExecutionModal
        isOpen={execModal.open}
        onClose={() => setExecModal({ open: false, payload: null, loading: false })}
        loading={execModal.loading}
        reportPayload={execModal.payload}
        onCompleted={loadAll}
      />

      <MachineryActionConfirmModal
        isOpen={Boolean(retirePlanTarget)}
        onClose={() => setRetirePlanTarget(null)}
        onConfirm={async () => {
          if (!retirePlanTarget) return;
          setConfirmBusy(true);
          try {
            await runPlanLifecycle(
              ({ id, expectedVersion }) =>
                machineryInspectionApi.retirePlanApi({ id, expectedVersion }),
              retirePlanTarget,
              "retired"
            );
            setRetirePlanTarget(null);
          } finally {
            setConfirmBusy(false);
          }
        }}
        title="Retire Inspection Plan"
        description={
          retirePlanTarget
            ? `Retire "${retirePlanTarget.name || "this inspection plan"}"? No future occurrences will be generated.`
            : ""
        }
        confirmLabel="Retire Plan"
        tone="danger"
        loading={confirmBusy}
      />

      <MachineryActionConfirmModal
        isOpen={Boolean(cancelTaskTarget)}
        onClose={() => setCancelTaskTarget(null)}
        onConfirm={async (reason) => {
          if (!cancelTaskTarget) return;
          setConfirmBusy(true);
          try {
            await machineryInspectionApi.cancelTaskApi({
              id: cancelTaskTarget.id,
              values: { expectedVersion: cancelTaskTarget.version ?? 0, reason },
            });
            toast.success("Task cancelled");
            setCancelTaskTarget(null);
            dispatch(listInspectionTasks({ limit: 50 }));
          } catch (err) {
            toast.error(extractApiError(err, "Failed to cancel task"));
          } finally {
            setConfirmBusy(false);
          }
        }}
        title="Cancel Inspection Task"
        description="Explain why this inspection task is being cancelled."
        confirmLabel="Cancel Task"
        tone="danger"
        requireReason
        reasonMinLength={5}
        loading={confirmBusy}
      />
    </div>
  );
}
