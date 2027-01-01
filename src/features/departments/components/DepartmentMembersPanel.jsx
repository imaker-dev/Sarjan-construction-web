import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  IconUsers,
  IconUserPlus,
  IconArrowsExchange,
  IconUserOff,
  IconShieldCheck,
  IconMailPlus,
} from "@tabler/icons-react";
import DataTable from "@components/ui/DataTable";
import StatusBadge from "@components/ui/StatusBadge";
import ModalBasic from "@components/ui/ModalBasic";
import RefreshButton from "@components/ui/RefreshButton";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import OnboardWorkerModal from "./OnboardWorkerModal";
import SendInviteModal from "@features/employees/components/SendInviteModal";
import {
  fetchDepartmentMembers,
  manageDepartmentMember,
  listDepartments,
} from "@store/slices/department.slice";
import {
  clearEmployeeInviteData,
  listEmployees,
  resendEmployeeInvite,
  sendEmployeeInvite,
} from "@store/slices/employee.slice";
import { fetchSiteTeam } from "@store/slices/site.slice";
import { fetchProjectTeam } from "@store/slices/project.slice";
import { useAccess } from "@hooks/useAccess";
import { ROUTES } from "@constants/routes";
import { extractList } from "@utils/api.utils";

export default function DepartmentMembersPanel({
  departmentId,
  department,
  canOnboard = false,
  canManageMembers = false,
  canReadContact = false,
  canAssignOps = false,
  canInvite = false,
}) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useAccess();
  const isCompanyAdmin = Boolean(user?.isCompanyScoped);
  const {
    departmentMembers,
    isLoadingMembers,
    isMutatingMembers: isMutating,
    departmentsData,
  } = useSelector((state) => state.department);
  const { employeesData, isSendingEmployeeInvite, isResendingEmployeeInvite } =
    useSelector((state) => state.employee);
  const { siteTeam } = useSelector((state) => state.site);
  const { projectTeam } = useSelector((state) => state.project);

  const [isOnboardOpen, setIsOnboardOpen] = useState(false);
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false);
  const [existingEmployeeId, setExistingEmployeeId] = useState("");
  const [transferTarget, setTransferTarget] = useState(null);
  const [targetDeptId, setTargetDeptId] = useState("");
  const [inviteTarget, setInviteTarget] = useState(null);
  const [inviteResult, setInviteResult] = useState(null);

  const loadMembers = useCallback(() => {
    if (departmentId) dispatch(fetchDepartmentMembers({ departmentId, params: { includeEnded: false } }));
  }, [departmentId, dispatch]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  useEffect(() => {
    if (!transferTarget || departmentsData) return;
    dispatch(listDepartments());
  }, [transferTarget, departmentsData, dispatch]);

  useEffect(() => {
    if (!isAddMemberOpen) return;
    if (isCompanyAdmin && !employeesData) {
      dispatch(listEmployees({ limit: 100 }));
    } else if (!isCompanyAdmin && department?.siteId && siteTeam.length === 0) {
      dispatch(fetchSiteTeam({ siteId: department.siteId }));
    } else if (!isCompanyAdmin && department?.projectId && projectTeam.length === 0) {
      dispatch(fetchProjectTeam({ projectId: department.projectId }));
    }
  }, [
    isAddMemberOpen,
    isCompanyAdmin,
    employeesData,
    department?.siteId,
    department?.projectId,
    siteTeam.length,
    projectTeam.length,
    dispatch,
  ]);

  const existingMemberIds = useMemo(
    () =>
      new Set(
        (departmentMembers || []).map((m) => m.employeeId || m.employee?.id).filter(Boolean)
      ),
    [departmentMembers]
  );

  const employeeOptions = useMemo(() => {
    const source = isCompanyAdmin
      ? extractList(employeesData, "employees")
      : department?.siteId
        ? siteTeam
        : projectTeam;
    return (source || [])
      .filter((e) => !existingMemberIds.has(e.id))
      .map((e) => ({
        label: e.employeeCode ? `${e.displayName} (${e.employeeCode})` : e.displayName,
        value: e.id,
      }));
  }, [isCompanyAdmin, employeesData, department?.siteId, siteTeam, projectTeam, existingMemberIds]);

  const deptOptions = useMemo(
    () =>
      extractList(departmentsData)
        .filter((d) => d.id !== departmentId)
        .map((d) => ({ label: d.code ? `${d.name} (${d.code})` : d.name, value: d.id })),
    [departmentsData, departmentId]
  );

  const columns = useMemo(
    () => [
      {
        key: "employee",
        header: "Member",
        render: (m) => (
          <div>
            <span className="font-semibold text-xs block text-slate-800 dark:text-slate-100">
              {m.employee?.displayName || m.displayName || "—"}
            </span>
            <span className="text-[11px] font-mono text-slate-400">
              {m.employee?.employeeCode || m.employeeCode || "—"}
            </span>
          </div>
        ),
      },
      ...(canReadContact
        ? [
          {
            key: "contact",
            header: "Contact",
            render: (m) => (
              <span className="text-xs text-slate-500">
                {m.employee?.phone || m.phone || "—"}
              </span>
            ),
          },
        ]
        : []),
      {
        key: "status",
        header: "Status",
        render: (m) => (
          <StatusBadge
            label={m.status || "ACTIVE"}
            tone={m.status === "ACTIVE" ? "emerald" : "slate"}
            size="xs"
          />
        ),
      },
    ],
    [canReadContact]
  );

  const actions = useMemo(() => {
    const list = [];

    if (canAssignOps) {
      list.push({
        label: "Manage Operations",
        icon: IconShieldCheck,
        onClick: (m) => {
          const empId = m.employeeId || m.employee?.id;
          if (empId) {
            navigate(`${ROUTES.EMPLOYEES.OPERATIONS}?employeeId=${empId}`);
          }
        },
      });
    }

    if (canInvite) {
      list.push({
        label: "Send Invite",
        icon: IconMailPlus,
        hidden: (m) => {
          const acc = m.employee?.accountStatus || m.accountStatus;
          return acc && acc !== "NOT_INVITED";
        },
        onClick: (m) => {
          dispatch(clearEmployeeInviteData());
          setInviteResult(null);
          setInviteTarget({
            id: m.employeeId || m.employee?.id,
            displayName: m.employee?.displayName || m.displayName,
            employeeCode: m.employee?.employeeCode || m.employeeCode,
          });
        },
      });
      list.push({
        label: "Resend Invite",
        icon: IconMailPlus,
        hidden: (m) => (m.employee?.accountStatus || m.accountStatus) !== "INVITED",
        disabled: () => isResendingEmployeeInvite,
        onClick: async (m) => {
          const empId = m.employeeId || m.employee?.id;
          if (!empId) return;
          try {
            await dispatch(resendEmployeeInvite(empId)).unwrap();
            loadMembers();
          } catch {
            // handled in slice
          }
        },
      });
    }

    if (canManageMembers) {
      list.push(
        {
          label: "Transfer Department",
          icon: IconArrowsExchange,
          onClick: (m) => {
            setTargetDeptId("");
            setTransferTarget(m);
          },
        },
        {
          label: "End Membership",
          icon: IconUserOff,
          onClick: async (m) => {
            try {
              await dispatch(
                manageDepartmentMember({
                  departmentId,
                  membershipId: m.membershipId || m.id,
                  op: "end",
                  values: { expectedVersion: m.version ?? 0 },
                })
              ).unwrap();
              loadMembers();
            } catch {
              // handled
            }
          },
        }
      );
    }

    return list;
  }, [
    canAssignOps,
    canInvite,
    canManageMembers,
    isResendingEmployeeInvite,
    dispatch,
    departmentId,
    navigate,
    loadMembers,
  ]);

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!existingEmployeeId.trim()) return;
    try {
      await dispatch(
        manageDepartmentMember({
          departmentId,
          op: "add",
          values: { employeeId: existingEmployeeId.trim() },
        })
      ).unwrap();
      setExistingEmployeeId("");
      setIsAddMemberOpen(false);
      loadMembers();
    } catch {
      // handled
    }
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    if (!transferTarget || !targetDeptId) return;
    try {
      await dispatch(
        manageDepartmentMember({
          departmentId,
          membershipId: transferTarget.membershipId || transferTarget.id,
          op: "transfer",
          values: {
            toDepartmentId: targetDeptId,
            expectedVersion: transferTarget.version ?? 0,
          },
        })
      ).unwrap();
      setTransferTarget(null);
      loadMembers();
    } catch {
      // handled
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end gap-2">
        {canManageMembers && (
          <button
            type="button"
            onClick={() => setIsAddMemberOpen(true)}
            className="btn btn-outline btn-sm h-9 inline-flex items-center gap-1.5"
          >
            <IconUserPlus size={15} />
            <span>Add Member</span>
          </button>
        )}
        {canOnboard && (
          <button
            type="button"
            onClick={() => setIsOnboardOpen(true)}
            className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
          >
            <IconUserPlus size={15} />
            <span>Onboard</span>
          </button>
        )}
        <RefreshButton
          onClick={loadMembers}
          loading={isLoadingMembers}
          className="h-9 w-9 inline-flex items-center justify-center border border-slate-200 dark:border-slate-700/60"
        />
      </div>

      <DataTable
        columns={columns}
        data={departmentMembers}
        actions={actions}
        loading={isLoadingMembers}
        empty={{
          icon: IconUsers,
          title: "No Department Members",
          description: "No active members in this department.",
        }}
      />

      {isOnboardOpen && (
        <OnboardWorkerModal
          isOpen={isOnboardOpen}
          onClose={() => setIsOnboardOpen(false)}
          departmentId={departmentId}
          onSuccess={loadMembers}
        />
      )}

      {transferTarget && (
        <ModalBasic
          isOpen={!!transferTarget}
          onClose={() => setTransferTarget(null)}
          title="Transfer Member"
          size="sm"
        >
          <form onSubmit={handleTransfer} className="space-y-4 p-6">
            <SelectField
              id="targetDeptId"
              name="targetDeptId"
              label="Target Department"
              required
              placeholder="Select department..."
              options={deptOptions}
              value={targetDeptId}
              onChange={(e) => setTargetDeptId(e.target.value)}
            />
            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <button type="button" onClick={() => setTransferTarget(null)} className="btn btn-outline btn-sm">
                Cancel
              </button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={isMutating || !targetDeptId}>
                {isMutating ? "Transferring..." : "Transfer"}
              </button>
            </div>
          </form>
        </ModalBasic>
      )}

      {isAddMemberOpen && (
        <ModalBasic
          isOpen={isAddMemberOpen}
          onClose={() => setIsAddMemberOpen(false)}
          title="Add Existing Employee"
          description="Place an existing employee into this department."
          size="sm"
        >
          <form onSubmit={handleAddMember} className="space-y-4 p-6">
            {employeeOptions.length > 0 ? (
              <SelectField
                id="existingEmployeeId"
                name="existingEmployeeId"
                label="Employee"
                required
                placeholder="Select employee..."
                options={employeeOptions}
                value={existingEmployeeId}
                onChange={(e) => setExistingEmployeeId(e.target.value)}
              />
            ) : (
              <InputField
                id="existingEmployeeId"
                name="existingEmployeeId"
                label="Employee ID"
                required
                placeholder="Enter employee UUID..."
                value={existingEmployeeId}
                onChange={(e) => setExistingEmployeeId(e.target.value)}
              />
            )}
            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <button
                type="button"
                onClick={() => setIsAddMemberOpen(false)}
                className="btn btn-outline btn-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={isMutating || !existingEmployeeId.trim()}
              >
                {isMutating ? "Adding..." : "Add Member"}
              </button>
            </div>
          </form>
        </ModalBasic>
      )}

      {inviteTarget && (
        <SendInviteModal
          isOpen={Boolean(inviteTarget)}
          onClose={() => {
            if (isSendingEmployeeInvite) return;
            setInviteTarget(null);
            setInviteResult(null);
            dispatch(clearEmployeeInviteData());
          }}
          employee={inviteTarget}
          loading={isSendingEmployeeInvite}
          inviteResult={inviteResult}
          onSubmit={async (payload) => {
            try {
              const res = await dispatch(sendEmployeeInvite(payload)).unwrap();
              setInviteResult(res);
              loadMembers();
            } catch {
              // handled in slice
            }
          }}
        />
      )}
    </div>
  );
}
