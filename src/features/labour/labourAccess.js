import { useMemo } from "react";
import { useAccess } from "@hooks/useAccess";
import { PERMISSIONS } from "@constants/permissions";

const ADMIN_ROLES = new Set([
  "COMPANY_OWNER",
  "HO_ADMIN",
  "PLATFORM_ADMIN",
]);

/**
 * Resolves Labour Module visibility & admin-panel capabilities.
 * - Registration, QR scanning, transfers, exits, and card mutations happen on mobile (Safety Dept).
 * - Admin Panel shows records, detailed reports, attendance reports, leave balances/allocations,
 *   and required operations; PI and Finance have read-only visibility.
 */
export function useLabourAccess() {
  const { user, roles, assignments, can } = useAccess();

  return useMemo(() => {
    const roleSet = new Set([
      ...(Array.isArray(roles) ? roles : []),
      ...(Array.isArray(assignments)
        ? assignments.map((a) => a.role?.key || a.roleKey).filter(Boolean)
        : []),
    ]);

    const isCompanyAdmin =
      Boolean(user?.isCompanyScoped) ||
      Array.from(roleSet).some((r) => ADMIN_ROLES.has(r));

    const isProjectIncharge = roleSet.has("PROJECT_INCHARGE");
    const isFinance = roleSet.has("FINANCE_MANAGER");
    const isReadOnlyViewer = (isProjectIncharge || isFinance) && !isCompanyAdmin;

    const ops = new Set(
      Array.isArray(user?.operations) ? user.operations : [],
    );

    return {
      isCompanyAdmin,
      isProjectIncharge,
      isFinance,
      isReadOnlyViewer,
      canManageContractors:
        !isReadOnlyViewer &&
        (isCompanyAdmin || ops.has("LABOUR_CONTRACTOR_MANAGE")),
      canAllocateLeave:
        !isReadOnlyViewer &&
        (isCompanyAdmin || can({ permissions: [PERMISSIONS.LEAVE.MANAGE] })),
      canManageEmployeeOps:
        !isReadOnlyViewer &&
        (isCompanyAdmin ||
          can({
            permissions: [
              PERMISSIONS.EMPLOYEE.MANAGE,
              PERMISSIONS.OPERATION.EMPLOYEE_ASSIGN,
            ],
          })),
      canVerifyDocuments:
        !isReadOnlyViewer &&
        (isCompanyAdmin || can({ permissions: [PERMISSIONS.EMPLOYEE.MANAGE] })),
      canUpdateCompliance:
        !isReadOnlyViewer &&
        (isCompanyAdmin || ops.has("LABOUR_RECORD_CREATE")),
      canViewSensitive: isCompanyAdmin || ops.has("LABOUR_SENSITIVE_VIEW"),
    };
  }, [user, roles, assignments, can]);
}
