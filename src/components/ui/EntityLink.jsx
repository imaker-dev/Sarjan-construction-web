import { Link } from "react-router-dom";
import { PERMISSIONS } from "@constants/permissions";
import { ROUTES } from "@constants/routes";
import { useAccess } from "@hooks/useAccess";

const ENTITY_LINK_CONFIG = {
  site: {
    buildTo: (id) => `${ROUTES.SITES.DETAILS}?siteId=${id}`,
    permissions: [PERMISSIONS.SITE.READ],
  },
  project: {
    buildTo: (id) => `${ROUTES.PROJECTS.DETAILS}?projectId=${id}`,
    permissions: [PERMISSIONS.PROJECT.READ],
  },
  department: {
    buildTo: (id) => `${ROUTES.DEPARTMENTS.DETAILS}?departmentId=${id}`,
    permissions: [PERMISSIONS.DEPARTMENT.READ],
  },
  labour: {
    buildTo: (id) => `${ROUTES.LABOUR.DETAILS}?employeeId=${id}`,
    permissions: [
      PERMISSIONS.EMPLOYEE.READ,
      PERMISSIONS.SITE.READ,
      PERMISSIONS.EMPLOYEE_RECORDS.DIRECTORY_VIEW,
    ],
  },
  contractor: {
    buildTo: (id) => `${ROUTES.LABOUR.CONTRACTOR_DETAILS}?contractorId=${id}`,
    permissions: [
      PERMISSIONS.EMPLOYEE.MANAGE,
      PERMISSIONS.COMPANY.UPDATE,
      PERMISSIONS.LABOUR.CONTRACTOR_VIEW,
      PERMISSIONS.LABOUR.FINANCE_CONTRACTOR_READ,
      PERMISSIONS.EMPLOYEE_RECORDS.DIRECTORY_VIEW,
      PERMISSIONS.PROJECT.READ,
      PERMISSIONS.SITE.READ,
      PERMISSIONS.EMPLOYEE.READ,
    ],
  },
  employee: {
    buildTo: (id) =>
      ROUTES.EMPLOYEES.DETAILS.replace(":id", encodeURIComponent(id)),
    permissions: [PERMISSIONS.EMPLOYEE.READ],
  },
  tvtSession: {
    buildTo: (id) => `${ROUTES.TVT.SESSION_DETAILS}?sessionId=${id}`,
    permissions: [PERMISSIONS.TVT.SESSION_READ, PERMISSIONS.ATTENDANCE.READ],
  },
  machine: {
    buildTo: (id) => `${ROUTES.MACHINERY.DETAILS}?machineId=${id}`,
    permissions: [PERMISSIONS.MACHINERY.MACHINE_READ],
  },
  machineryCategory: {
    buildTo: (id) =>
      ROUTES.MACHINERY.CATEGORY_DETAILS.replace(":id", encodeURIComponent(id)),
    permissions: [PERMISSIONS.MACHINERY.CATEGORY_READ],
  },
};

export default function EntityLink({
  type,
  id,
  children,
  className = "",
  stopPropagation = true,
}) {
  const { can } = useAccess();
  const config = ENTITY_LINK_CONFIG[type];

  if (!id || !config || !can({ permissions: config.permissions })) {
    return <span className={className}>{children}</span>;
  }

  return (
    <Link
      to={config.buildTo(id)}
      onClick={(e) => {
        if (stopPropagation) e.stopPropagation();
      }}
      className={`transition-colors hover:text-indigo-600 hover:underline dark:hover:text-indigo-400 ${className}`}
    >
      {children}
    </Link>
  );
}
