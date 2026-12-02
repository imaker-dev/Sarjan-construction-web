import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { IconArrowLeft, IconPower, IconShieldCheck } from "@tabler/icons-react";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import StatusBadge, { getStatusTone } from "@components/ui/StatusBadge";
import { formatText } from "@utils/text.utils";
import DepartmentMembersPanel from "@features/departments/components/DepartmentMembersPanel";
import { useQueryParams } from "@hooks/useQueryParams";
import { useAccess } from "@hooks/useAccess";
import {
  getDepartmentById,
  updateDepartmentStatus,
} from "@store/slices/department.slice";
import { PERMISSIONS } from "@constants/permissions";
import { ROUTES } from "@constants/routes";

export default function DepartmentDetailsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { get } = useQueryParams();
  const departmentId = get("departmentId");

  const { can, user } = useAccess();
  const isCompanyAdmin = Boolean(user?.isCompanyScoped);
  const { currentDepartment, isUpdatingDepartmentStatus } = useSelector(
    (state) => state.department
  );

  useEffect(() => {
    if (departmentId) {
      dispatch(getDepartmentById(departmentId));
    }
  }, [dispatch, departmentId]);

  const dept = currentDepartment?.data || currentDepartment;
  const canOnboard = can({ permissions: [PERMISSIONS.EMPLOYEE.ONBOARD] });
  const canManageMembers = can({ permissions: [PERMISSIONS.EMPLOYEE.MEMBER_MANAGE] });
  const canReadContact =
    isCompanyAdmin || can({ permissions: [PERMISSIONS.EMPLOYEE.CONTACT_READ] });
  const canConfigureOps =
    isCompanyAdmin ||
    can({
      permissions: [
        PERMISSIONS.OPERATION.CONFIGURE,
        PERMISSIONS.DEPARTMENT.CONFIGURE,
        PERMISSIONS.DEPARTMENT.READ,
      ],
    });
  const canAssignOps =
    isCompanyAdmin ||
    can({
      permissions: [
        PERMISSIONS.EMPLOYEE.MANAGE,
        PERMISSIONS.OPERATION.EMPLOYEE_ASSIGN,
      ],
    });
  const canInvite =
    isCompanyAdmin || can({ permissions: [PERMISSIONS.EMPLOYEE.INVITE] });
  const canConfigureDept =
    isCompanyAdmin || can({ permissions: [PERMISSIONS.DEPARTMENT.CONFIGURE] });

  const handleToggleStatus = async () => {
    if (!dept?.id) return;
    const nextStatus = dept.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    try {
      await dispatch(
        updateDepartmentStatus({
          id: dept.id,
          values: { to: nextStatus, expectedVersion: dept.version },
        })
      ).unwrap();
      dispatch(getDepartmentById(dept.id));
    } catch {
      // handled in slice
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(ROUTES.DEPARTMENTS.ROOT)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <IconArrowLeft size={16} />
          <span>Back to Departments</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {canConfigureDept && dept?.id && (
            <button
              type="button"
              disabled={isUpdatingDepartmentStatus}
              onClick={handleToggleStatus}
              className={`btn btn-sm inline-flex items-center gap-1.5 ${
                dept.status === "ACTIVE" ? "btn-outline" : "btn-primary"
              }`}
            >
              <IconPower size={15} />
              <span>
                {isUpdatingDepartmentStatus
                  ? "Updating..."
                  : dept.status === "ACTIVE"
                    ? "Deactivate"
                    : "Activate Department"}
              </span>
            </button>
          )}
          {canConfigureOps && departmentId && (
            <button
              type="button"
              onClick={() =>
                navigate(`${ROUTES.DEPARTMENTS.OPERATIONS}?departmentId=${departmentId}`)
              }
              className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
            >
              <IconShieldCheck size={15} />
              <span>Department Operations</span>
            </button>
          )}
        </div>
      </div>

      <PageHeaderBanner
        title={dept?.name || "Department Details"}
        description={`${dept?.code || "—"} • ${formatText(dept?.category || "GENERAL")}`}
        extra={
          dept?.status && (
            <StatusBadge
              label={formatText(dept.status)}
              tone={getStatusTone(dept.status)}
              size="md"
            />
          )
        }
      />
      <DepartmentMembersPanel
        departmentId={departmentId}
        department={dept}
        canOnboard={canOnboard}
        canManageMembers={canManageMembers}
        canReadContact={canReadContact}
        canAssignOps={canAssignOps}
        canInvite={canInvite}
      />
    </div>
  );
}
