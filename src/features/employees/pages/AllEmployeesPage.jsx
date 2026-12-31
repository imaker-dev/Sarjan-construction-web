import React, { useEffect, useMemo, useState, useCallback } from "react";
import EntityLink from "@components/ui/EntityLink";
import { useDispatch, useSelector } from "react-redux";
import { useAccess } from "@hooks/useAccess";
import { fetchProjectTeam, listProjects } from "@store/slices/project.slice";
import { fetchSiteTeam, listSites } from "@store/slices/site.slice";
import {
  fetchDepartmentMembers,
  listDepartments,
} from "@store/slices/department.slice";
import { getAllHeadOffices } from "@store/slices/head-office.slice";
import { addEmployeeMembership } from "@store/slices/employeeMembership.slice";
import { assignEmployeeRole } from "@store/slices/employeeRole.slice";
import { toast } from "sonner";
import { extractList } from "@utils/api.utils";
import {
  Eye,
  Pencil,
  Trash2,
  Users,
  MailPlus,
  ShieldCheck,
  KeyRound,
  Plus,
  Files,
} from "lucide-react";
import { IconUserCheck, IconUserX } from "@tabler/icons-react";

import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import Avatar from "@components/ui/Avatar";
import DataTable from "@components/ui/DataTable";
import ListFilterBar from "@components/ui/ListFilterBar";
import ModalAction from "@components/ui/ModalAction";

import {
  listEmployees,
  sendEmployeeInvite,
  clearEmployeeInviteData,
  updateEmployeeStatus,
  resendEmployeeInvite,
  deleteEmployee,
} from "@store/slices/employee.slice";
import { PERMISSIONS } from "@constants/permissions";

import SendInviteModal from "../components/SendInviteModal";
import OnboardWorkerModal from "@features/departments/components/OnboardWorkerModal";
import { formatDate } from "@utils/date.utils";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "@constants/routes";
import { formatText } from "@utils/text.utils";
import { handleResponse } from "@utils/async.utils";

// --------------------------------------------------
// Helpers
// --------------------------------------------------

const Muted = ({ children }) => (
  <span className="text-slate-400 dark:text-slate-500">{children}</span>
);

// --------------------------------------------------
// All Employees Page
// --------------------------------------------------

const AllEmployeesPage = ({ onView, onEdit, onDelete }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { can, user, assignments } = useAccess();
  const canManageEmployees = can({ permissions: [PERMISSIONS.EMPLOYEE.MANAGE] });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const isCompanyAdmin = Boolean(user?.isCompanyScoped);
  const firstProjectId = assignments.find((a) => a.projectId)?.projectId;
  const firstSiteId = assignments.find((a) => a.siteId)?.siteId;

  const {
    isListingEmployees,
    employeesData,
    isSendingEmployeeInvite,
    isUpdatingEmployeeStatus,
    isResendingEmployeeInvite,
  } = useSelector((state) => state.employee);
  const {
    projectTeam,
    projectsData,
    isLoadingProjectTeam,
  } = useSelector((state) => state.project);
  const {
    siteTeam,
    sitesData,
    isLoadingSiteTeam,
  } = useSelector((state) => state.site);
  const {
    departmentsData,
    departmentMembers,
    isLoadingDepartmentMembers,
  } = useSelector((state) => state.department);
  const { headOfficesData } = useSelector((state) => state.headOffice);
  const [isInvitingFlow, setIsInvitingFlow] = useState(false);
  const [isOnboardOpen, setIsOnboardOpen] = useState(false);
  const teamItems = firstProjectId ? projectTeam : siteTeam;

  // --------------------------------------------------
  // Modal States
  // --------------------------------------------------

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [engagementFilter, setEngagementFilter] = useState("ALL");
  const [accountFilter, setAccountFilter] = useState("ALL");
  const [projectFilter, setProjectFilter] = useState("ALL");
  const [siteFilter, setSiteFilter] = useState("ALL");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [selectedEmployee, setSelectedEmployee] = useState(null);

  const [inviteResult, setInviteResult] = useState(null);
  const [statusConfirmation, setStatusConfirmation] = useState(null);
  const [resendConfirmation, setResendConfirmation] = useState(null);

  // --------------------------------------------------
  // Fetch Employees
  // --------------------------------------------------

  useEffect(() => {
    if (isCompanyAdmin) {
      dispatch(listEmployees());
      dispatch(listProjects());
      dispatch(listSites());
      dispatch(listDepartments());
    } else if (firstProjectId) {
      dispatch(fetchProjectTeam({ projectId: firstProjectId }));
      dispatch(listSites());
      dispatch(listDepartments());
    } else if (firstSiteId) {
      dispatch(fetchSiteTeam({ siteId: firstSiteId }));
      dispatch(listDepartments());
    }
  }, [dispatch, isCompanyAdmin, firstProjectId, firstSiteId]);

  useEffect(() => {
    if (projectFilter !== "ALL") {
      dispatch(fetchProjectTeam({ projectId: projectFilter }));
    }
  }, [dispatch, projectFilter]);

  useEffect(() => {
    if (siteFilter !== "ALL") {
      dispatch(fetchSiteTeam({ siteId: siteFilter }));
    }
  }, [dispatch, siteFilter]);

  useEffect(() => {
    if (departmentFilter !== "ALL") {
      dispatch(fetchDepartmentMembers({ departmentId: departmentFilter }));
    }
  }, [dispatch, departmentFilter]);

  const rows = useMemo(() => {
    if (!isCompanyAdmin) {
      return teamItems;
    }

    if (Array.isArray(employeesData?.employees)) {
      return employeesData.employees;
    }

    if (Array.isArray(employeesData)) {
      return employeesData;
    }

    return [];
  }, [isCompanyAdmin, employeesData, teamItems]);

  const statusOptions = useMemo(() => {
    const counts = new Map();
    for (const r of rows) {
      const st = r.status || "UNKNOWN";
      counts.set(st, (counts.get(st) || 0) + 1);
    }
    const base = [
      { value: "ALL", label: "All", count: rows.length },
      { value: "ACTIVE", label: "Active", count: counts.get("ACTIVE") || 0 },
      { value: "INACTIVE", label: "Inactive", count: counts.get("INACTIVE") || 0 },
    ];
    for (const [st, count] of counts.entries()) {
      if (st !== "ACTIVE" && st !== "INACTIVE" && st !== "UNKNOWN") {
        base.push({ value: st, label: formatText(st), count });
      }
    }
    return base;
  }, [rows]);

  const engagementOptions = useMemo(() => {
    const unique = Array.from(
      new Set(rows.map((r) => r.engagementType).filter(Boolean)),
    );
    return [
      { value: "ALL", label: "All Engagement Types" },
      ...unique.map((val) => ({ value: val, label: formatText(val) })),
    ];
  }, [rows]);

  const accountOptions = useMemo(() => {
    const defaults = ["NOT_INVITED", "INVITED", "ACTIVE", "SUSPENDED"];
    const present = Array.from(
      new Set(rows.map((r) => r.accountStatus).filter(Boolean)),
    );
    const merged = Array.from(new Set([...present, ...defaults]));
    return [
      { value: "ALL", label: "All Account Statuses" },
      ...merged.map((val) => ({ value: val, label: formatText(val) })),
    ];
  }, [rows]);

  const allProjects = useMemo(() => extractList(projectsData), [projectsData]);
  const allSites = useMemo(() => extractList(sitesData), [sitesData]);
  const allDepartments = useMemo(
    () => extractList(departmentsData),
    [departmentsData],
  );

  const projectOptions = useMemo(
    () => [
      { value: "ALL", label: "All Projects" },
      ...allProjects.map((p) => ({
        value: p.id,
        label: p.code ? `${p.name} (${p.code})` : p.name || p.id,
      })),
    ],
    [allProjects],
  );

  const siteOptions = useMemo(() => {
    const scopedSites =
      projectFilter !== "ALL"
        ? allSites.filter((s) => s.projectId === projectFilter)
        : allSites;
    return [
      { value: "ALL", label: "All Sites" },
      ...scopedSites.map((s) => ({
        value: s.id,
        label: s.code ? `${s.name} (${s.code})` : s.name || s.id,
      })),
    ];
  }, [allSites, projectFilter]);

  const departmentOptions = useMemo(() => {
    const projectSiteIds = new Set(
      projectFilter !== "ALL"
        ? allSites.filter((s) => s.projectId === projectFilter).map((s) => s.id)
        : [],
    );
    const scopedDepts = allDepartments.filter((d) => {
      if (siteFilter !== "ALL") {
        return d.siteId === siteFilter || d.scopeId === siteFilter;
      }
      if (projectFilter !== "ALL") {
        return (
          d.projectId === projectFilter ||
          d.scopeId === projectFilter ||
          projectSiteIds.has(d.siteId) ||
          projectSiteIds.has(d.scopeId)
        );
      }
      return true;
    });
    return [
      { value: "ALL", label: "All Departments" },
      ...scopedDepts.map((d) => ({
        value: d.id,
        label: d.code ? `${d.name} (${d.code})` : d.name || d.id,
      })),
    ];
  }, [allDepartments, allSites, projectFilter, siteFilter]);

  const projectMemberIds = useMemo(
    () => new Set((projectTeam || []).map((m) => m.id).filter(Boolean)),
    [projectTeam],
  );
  const siteMemberIds = useMemo(
    () => new Set((siteTeam || []).map((m) => m.id).filter(Boolean)),
    [siteTeam],
  );
  const departmentMemberIds = useMemo(
    () =>
      new Set(
        (departmentMembers || [])
          .map((m) => m.employeeId || m.employee?.id || m.id)
          .filter(Boolean),
      ),
    [departmentMembers],
  );

  const handleProjectFilterChange = useCallback(
    (nextProjectId) => {
      setProjectFilter(nextProjectId);
      if (
        nextProjectId !== "ALL" &&
        siteFilter !== "ALL" &&
        !allSites.some((s) => s.id === siteFilter && s.projectId === nextProjectId)
      ) {
        setSiteFilter("ALL");
      }
    },
    [allSites, siteFilter],
  );

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return rows.filter((e) => {
      if (statusFilter !== "ALL" && e.status !== statusFilter) return false;
      if (engagementFilter !== "ALL" && e.engagementType !== engagementFilter) {
        return false;
      }
      if (accountFilter !== "ALL" && e.accountStatus !== accountFilter) {
        return false;
      }
      if (projectFilter !== "ALL" && !projectMemberIds.has(e.id)) {
        return false;
      }
      if (siteFilter !== "ALL" && !siteMemberIds.has(e.id)) {
        return false;
      }
      if (departmentFilter !== "ALL" && !departmentMemberIds.has(e.id)) {
        return false;
      }
      if (!q) return true;
      const hay = [
        e.displayName,
        e.employeeCode,
        e.loginId,
        e.designation,
        e.tradeCategory,
        e.contactEmail,
        e.contactPhone,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [
    rows,
    searchTerm,
    statusFilter,
    engagementFilter,
    accountFilter,
    projectFilter,
    siteFilter,
    departmentFilter,
    projectMemberIds,
    siteMemberIds,
    departmentMemberIds,
  ]);

  const hasActiveFilters =
    Boolean(searchTerm.trim()) ||
    statusFilter !== "ALL" ||
    engagementFilter !== "ALL" ||
    accountFilter !== "ALL" ||
    projectFilter !== "ALL" ||
    siteFilter !== "ALL" ||
    departmentFilter !== "ALL";

  const handleResetFilters = useCallback(() => {
    setSearchTerm("");
    setStatusFilter("ALL");
    setEngagementFilter("ALL");
    setAccountFilter("ALL");
    setProjectFilter("ALL");
    setSiteFilter("ALL");
    setDepartmentFilter("ALL");
  }, []);

  // --------------------------------------------------
  // Employee Invitation
  // --------------------------------------------------

  const handleOpenInvite = useCallback(
    (employee) => {
      dispatch(clearEmployeeInviteData());
      dispatch(listDepartments());
      dispatch(getAllHeadOffices());
      dispatch(listProjects());
      dispatch(listSites());

      setSelectedEmployee(employee);
      setInviteResult(null);
    },
    [dispatch],
  );

  const handleCloseInvite = () => {
    if (isSendingEmployeeInvite || isInvitingFlow) return;

    setSelectedEmployee(null);
    setInviteResult(null);

    dispatch(clearEmployeeInviteData());
  };

  const handleSendInvite = async ({ id, values, department, role }) => {
    setIsInvitingFlow(true);
    try {
      const inviteRes = await dispatch(sendEmployeeInvite({ id, values }));
      if (!sendEmployeeInvite.fulfilled.match(inviteRes)) {
        toast.error(
          inviteRes.payload?.message ||
            inviteRes.error?.message ||
            "Failed to send employee invitation",
        );
        return;
      }

      const warnings = [];

      if (department?.departmentId) {
        const memRes = await dispatch(
          addEmployeeMembership({
            employeeId: id,
            values: {
              departmentId: department.departmentId,
              isPrimary: Boolean(department.isPrimary),
            },
          }),
        );
        if (!addEmployeeMembership.fulfilled.match(memRes)) {
          warnings.push(
            memRes.payload?.message ||
              memRes.error?.message ||
              "Department could not be added",
          );
        }
      }

      if (role?.roleKey) {
        const roleRes = await dispatch(
          assignEmployeeRole({
            employeeId: id,
            values: {
              roleKey: role.roleKey,
              scopeType: role.scopeType,
              scopeId: role.scopeType === "COMPANY" ? null : role.scopeId,
            },
          }),
        );
        if (!assignEmployeeRole.fulfilled.match(roleRes)) {
          warnings.push(
            roleRes.payload?.message ||
              roleRes.error?.message ||
              "Role could not be assigned",
          );
        }
      }

      if (warnings.length > 0) {
        toast.warning(`Invite created, but: ${warnings.join(" • ")}`);
      }

      setInviteResult({ ...inviteRes.payload, warnings });
      dispatch(listEmployees());
    } finally {
      setIsInvitingFlow(false);
    }
  };

  const handleOpenResendConfirmation = useCallback((employee) => {
    setResendConfirmation(employee);
  }, []);

  const handleCloseResendConfirmation = () => {
    if (isResendingEmployeeInvite) return;
    setResendConfirmation(null);
  };

  const handleResendInvite = async () => {
    if (!resendConfirmation) return;
    await handleResponse(
      dispatch(resendEmployeeInvite(resendConfirmation.id)),
      () => {
        setResendConfirmation(null);
      },
    );
  };

  // --------------------------------------------------
  // Employee Status
  // --------------------------------------------------

  const handleStatusToggle = (employee) => {
    const nextStatus = employee.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";

    setStatusConfirmation({
      employee,
      nextStatus,
    });
  };

  const handleConfirmStatusChange = async () => {
    if (!statusConfirmation) return;

    const { employee, nextStatus } = statusConfirmation;

    try {
      await dispatch(
        updateEmployeeStatus({
          id: employee.id,
          values: {
            to: nextStatus,
            expectedVersion: employee.version,
          },
        }),
      ).unwrap();

      setStatusConfirmation(null);
    } catch (error) {
      // Error notification is handled by Redux.
    }
  };

  const handleCloseStatusConfirmation = () => {
    if (isUpdatingEmployeeStatus) return;

    setStatusConfirmation(null);
  };

  // --------------------------------------------------
  // Table Columns
  // --------------------------------------------------

  const hasLoginId = useMemo(
    () => filteredRows.some((e) => Boolean(e?.loginId)),
    [filteredRows],
  );
  const hasContact = useMemo(
    () => filteredRows.some((e) => Boolean(e?.contactEmail || e?.contactPhone)),
    [filteredRows],
  );
  const hasJoiningDate = useMemo(
    () => filteredRows.some((e) => Boolean(e?.joiningDate)),
    [filteredRows],
  );

  const columns = useMemo(
    () => [
      {
        key: "displayName",
        header: "Employee",
        className: "whitespace-nowrap",
        render: (e) => (
          <div className="flex items-center gap-3">
            <Avatar name={e.displayName} size={34} />

            <div className="leading-tight">
              <div className="text-[13.5px] font-medium text-slate-800 dark:text-slate-100">
                <EntityLink type="employee" id={e.id}>
                  {e.displayName}
                </EntityLink>
              </div>

              <div className="text-[12.5px] text-slate-400 dark:text-slate-500">
                {e.employeeCode}
              </div>
            </div>
          </div>
        ),
      },
      ...(hasLoginId
        ? [
            {
              key: "loginId",
              header: "Login ID",
              className: "whitespace-nowrap",
              render: (e) =>
                e.loginId ? (
                  <span className="text-[13px] text-slate-600 dark:text-slate-300">
                    {e.loginId}
                  </span>
                ) : (
                  <Muted>—</Muted>
                ),
            },
          ]
        : []),
      {
        key: "department",
        header: "Department",
        className: "whitespace-nowrap",
        render: (e) => {
          const list = Array.isArray(e.memberships) ? e.memberships : [];
          const primary =
            list.find((m) => !m.endedAt && m.isPrimary) ||
            list.find((m) => !m.endedAt) ||
            list[0];
          const dept = primary?.department;
          if (!dept) return <Muted>—</Muted>;
          return (
            <div className="leading-tight">
              <div className="text-[13px] font-medium text-slate-700 dark:text-slate-200">
                {dept.name || "—"}
              </div>
              {dept.scopeType && (
                <div className="text-[11.5px] text-slate-400 dark:text-slate-500">
                  {formatText(dept.scopeType)}
                </div>
              )}
            </div>
          );
        },
      },
      {
        key: "designation",
        header: "Designation",
        className: "whitespace-nowrap",
        render: (e) =>
          e.designation || e.tradeCategory ? (
            <div className="leading-tight">
              <div>{e.designation || "—"}</div>

              {e.tradeCategory && (
                <div className="text-[12.5px] text-slate-400 dark:text-slate-500">
                  {formatText(e.tradeCategory)}
                </div>
              )}
            </div>
          ) : (
            <Muted>—</Muted>
          ),
      },
      ...(hasContact
        ? [
            {
              key: "contact",
              header: "Contact",
              className: "whitespace-nowrap",
              render: (e) => {
                const showEmail =
                  e.contactEmail &&
                  e.contactEmail.toLowerCase() !==
                    (e.loginId || "").toLowerCase();
                if (!showEmail && !e.contactPhone) return <Muted>—</Muted>;
                return (
                  <div className="leading-tight">
                    {showEmail && <div>{e.contactEmail}</div>}

                    {e.contactPhone && (
                      <div
                        className={
                          showEmail
                            ? "text-[12.5px] text-slate-400 dark:text-slate-500"
                            : "text-[13px] text-slate-600 dark:text-slate-300"
                        }
                      >
                        {e.contactPhone}
                      </div>
                    )}
                  </div>
                );
              },
            },
          ]
        : []),
      {
        key: "engagementType",
        header: "Engagement",
        className: "whitespace-nowrap",
        render: (e) =>
          e.engagementType ? formatText(e.engagementType) : <Muted>—</Muted>,
      },
      ...(hasJoiningDate
        ? [
            {
              key: "joiningDate",
              header: "Joined",
              className: "whitespace-nowrap",
              render: (e) => formatDate(e.joiningDate),
            },
          ]
        : []),
      {
        key: "status",
        header: "Status",
        className: "whitespace-nowrap",
        mobilePosition: "header",
        render: (e) => (
          <div className="flex items-center gap-2.5 whitespace-nowrap">
            <div className="form-switch">
              <input
                type="checkbox"
                id={`employee-status-${e.id}`}
                className="sr-only"
                checked={e.status === "ACTIVE"}
                onChange={() => handleStatusToggle(e)}
                disabled={
                  isUpdatingEmployeeStatus ||
                  !["ACTIVE", "INACTIVE"].includes(e.status)
                }
              />

              <label htmlFor={`employee-status-${e.id}`}>
                <span aria-hidden="true" />
                <span className="sr-only">Toggle employee status</span>
              </label>
            </div>

            <span className="text-xs text-slate-500 dark:text-slate-400">
              {formatText(e.status)}
            </span>
          </div>
        ),
      },
    ],
    [isUpdatingEmployeeStatus, hasLoginId, hasContact, hasJoiningDate],
  );

  // --------------------------------------------------
  // Table Actions
  // --------------------------------------------------

  const actions = useMemo(
    () => [
      {
        label: "View",
        icon: Eye,
        onClick: (employee) =>
          navigate(ROUTES.EMPLOYEES.DETAILS.replace(":id", encodeURIComponent(employee.id))),
      },
      {
        label: "Edit",
        icon: Pencil,
        onClick: onEdit,
      },
      {
        label: "Manage Roles",
        icon: ShieldCheck,
        hidden: (employee) => employee.accountStatus === "NOT_INVITED",
        onClick: (employee) =>
          navigate(`${ROUTES.EMPLOYEES.ROLES}?employeeId=${employee.id}`),
      },
      {
        label: "View Memberships",
        icon: Users,
        hidden: (employee) => employee.accountStatus === "NOT_INVITED",
        onClick: (employee) =>
          navigate(`${ROUTES.EMPLOYEES.MEMBERSHIPS}?employeeId=${employee.id}`),
      },
      {
        label: "Manage Operations",
        icon: KeyRound,
        hidden: (employee) => employee.accountStatus === "NOT_INVITED",
        onClick: (employee) =>
          navigate(`${ROUTES.EMPLOYEES.OPERATIONS}?employeeId=${employee.id}`),
      },
      {
        label: "Manage Documents",
        icon: Files,
        hidden: (employee) => employee.accountStatus === "NOT_INVITED",
        onClick: (employee) =>
          navigate(`${ROUTES.EMPLOYEES.DOCUMENTS}?employeeId=${employee.id}`),
      },

      {
        label: "Send Invite",
        icon: MailPlus,
        onClick: handleOpenInvite,
        hidden: (employee) => employee.accountStatus != "NOT_INVITED",
      },
      {
        label: "Resend Invite",
        icon: MailPlus,
        onClick: handleOpenResendConfirmation,
        // hidden: (employee) => employee.accountStatus === "NOT_INVITED",
        hidden: (employee) => employee.accountStatus !== "INVITED",
      },
      ...(canManageEmployees
        ? [
            {
              label: "Archive / Delete",
              icon: Trash2,
              hidden: (employee) => employee.status === "ARCHIVED",
              onClick: (employee) => setDeleteTarget(employee),
              danger: true,
            },
          ]
        : []),
    ],
    [canManageEmployees, handleOpenInvite, handleOpenResendConfirmation, navigate],
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget?.id) return;
    await handleResponse(dispatch(deleteEmployee(deleteTarget.id)), () => {
      setDeleteTarget(null);
    });
  };

  // --------------------------------------------------
  // Render
  // --------------------------------------------------

  return (
    <div className="space-y-5">
      <PageHeaderBanner title="All Employees" />

      <ListFilterBar
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search by name, code, email, phone, or designation..."
        statusValue={statusFilter}
        onStatusChange={setStatusFilter}
        statusOptions={statusOptions}
        filters={[
          {
            id: "employee-engagement-filter",
            label: "Filter by engagement type",
            value: engagementFilter,
            onChange: setEngagementFilter,
            options: engagementOptions,
          },
          {
            id: "employee-account-filter",
            label: "Filter by account status",
            value: accountFilter,
            onChange: setAccountFilter,
            options: accountOptions,
          },
        ]}
        advancedFilters={[
          ...(isCompanyAdmin
            ? [
                {
                  id: "employee-project-filter",
                  label: "Project",
                  value: projectFilter,
                  onChange: handleProjectFilterChange,
                  options: projectOptions,
                },
              ]
            : []),
          {
            id: "employee-site-filter",
            label: "Site",
            value: siteFilter,
            onChange: setSiteFilter,
            options: siteOptions,
          },
          {
            id: "employee-department-filter",
            label: "Department",
            value: departmentFilter,
            onChange: setDepartmentFilter,
            options: departmentOptions,
          },
        ]}
        totalCount={rows.length}
        filteredCount={filteredRows.length}
        onReset={handleResetFilters}
      />

      <DataTable
        title="Employees"
        columns={columns}
        data={filteredRows}
        actions={actions}
        loading={
          isListingEmployees ||
          (projectFilter !== "ALL" && isLoadingProjectTeam) ||
          (siteFilter !== "ALL" && isLoadingSiteTeam) ||
          (departmentFilter !== "ALL" && isLoadingDepartmentMembers)
        }
        headerActions={[
          {
            label: "Onboard Worker",
            icon: Plus,
            variant: "primary",
            onClick: () => {
              dispatch(listDepartments());
              setIsOnboardOpen(true);
            },
          },
        ]}
        empty={{
          icon: Users,
          title: hasActiveFilters ? "No matching employees" : "No employees yet",
          description: hasActiveFilters
            ? "Try adjusting your search or clearing the active filters."
            : "Employees you add will show up here.",
        }}
      />

      {/* Onboard Worker Modal */}
      <OnboardWorkerModal
        isOpen={isOnboardOpen}
        onClose={() => setIsOnboardOpen(false)}
        departments={allDepartments}
        defaultEngagementType="DIRECT_EMPLOYEE"
        onSuccess={() => dispatch(listEmployees())}
      />

      {/* Employee Invitation Modal */}
      <SendInviteModal
        isOpen={!!selectedEmployee}
        onClose={handleCloseInvite}
        employee={selectedEmployee}
        loading={isSendingEmployeeInvite || isInvitingFlow}
        onSubmit={handleSendInvite}
        inviteResult={inviteResult}
        departments={allDepartments}
        headOffices={extractList(headOfficesData)}
        projects={allProjects}
        sites={allSites}
      />

      {/* Employee Status Confirmation */}
      <ModalAction
        id="employee-status-confirmation"
        isOpen={!!statusConfirmation}
        onClose={handleCloseStatusConfirmation}
        onSubmit={handleConfirmStatusChange}
        title={
          statusConfirmation?.nextStatus === "ACTIVE"
            ? "Activate Employee"
            : "Deactivate Employee"
        }
        desc="Please review the employee details before confirming this status change."
        icon={
          statusConfirmation?.nextStatus === "ACTIVE"
            ? IconUserCheck
            : IconUserX
        }
        theme={
          statusConfirmation?.nextStatus === "ACTIVE" ? "success" : "warning"
        }
        submitText={
          statusConfirmation?.nextStatus === "ACTIVE"
            ? "Activate Employee"
            : "Deactivate Employee"
        }
        loadingText="Updating Status..."
        loading={isUpdatingEmployeeStatus}
        submitDisabled={!statusConfirmation}
        cancelText="Cancel"
      >
        {/* Employee Details */}
        <div className="rounded-xl border border-border bg-muted/30 p-4">
          <div className="flex items-center gap-3">
            <Avatar
              name={statusConfirmation?.employee?.displayName}
              size={42}
            />

            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                {statusConfirmation?.employee?.displayName}
              </p>

              <p className="mt-0.5 text-xs text-muted-foreground">
                {statusConfirmation?.employee?.employeeCode}
              </p>
            </div>
          </div>
        </div>

        <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
          {statusConfirmation?.nextStatus === "ACTIVE"
            ? "This employee will be activated and can access the assigned system features."
            : "This employee will be deactivated and will no longer be considered active."}
        </p>
      </ModalAction>

      {/* Resend Employee Invitation Confirmation */}
      <ModalAction
        id="resend-employee-invite-confirmation"
        isOpen={!!resendConfirmation}
        onClose={handleCloseResendConfirmation}
        onSubmit={handleResendInvite}
        title="Resend Employee Invitation"
        desc="Are you sure you want to resend the invitation to this employee?"
        icon={MailPlus}
        theme="primary"
        submitText="Resend Invitation"
        loadingText="Resending Invitation..."
        loading={isResendingEmployeeInvite}
        submitDisabled={!resendConfirmation}
        cancelText="Cancel"
      >
        <div className="rounded-xl border border-border bg-muted/30 p-4">
          <div className="flex items-center gap-3">
            <Avatar name={resendConfirmation?.displayName} size={42} />

            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                {resendConfirmation?.displayName}
              </p>

              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {resendConfirmation?.loginId || "No email available"}
              </p>
            </div>
          </div>
        </div>

        <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
          A new invitation email will be sent to this employee. They can use the
          invitation to complete their account setup.
        </p>
      </ModalAction>

      <ModalAction
        id="delete-employee-confirmation"
        isOpen={Boolean(deleteTarget)}
        onClose={() => !isUpdatingEmployeeStatus && setDeleteTarget(null)}
        onSubmit={handleConfirmDelete}
        title="Archive Employee"
        desc="This archives the employee, revokes active role assignments, and ends active department memberships."
        icon={Trash2}
        theme="danger"
        submitText="Archive Employee"
        loadingText="Archiving..."
        loading={isUpdatingEmployeeStatus}
        submitDisabled={!deleteTarget}
        cancelText="Cancel"
      >
        <div className="rounded-xl border border-border bg-muted/30 p-4">
          <div className="flex items-center gap-3">
            <Avatar name={deleteTarget?.displayName} size={40} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                {deleteTarget?.displayName}
              </p>
              <p className="mt-0.5 truncate text-xs font-mono text-muted-foreground">
                {deleteTarget?.employeeCode}
              </p>
            </div>
          </div>
        </div>
      </ModalAction>
    </div>
  );
};

export default AllEmployeesPage;
