import { PERMISSIONS } from "@constants/permissions";
import { ROLES } from "@constants/roles";
import { ROUTES } from "@constants/routes";

import {
  IconLayoutDashboard,
  IconChartBar,
  IconUsers,
  IconListCheck,
  IconBuilding,
  IconBuildingSkyscraper,
  IconBriefcase,
  IconMapPin,
  IconHierarchy2,
  IconSettings,
  IconClockCheck,
  IconReportAnalytics,
  IconClipboardList,
  IconCalendarTime,
  IconBellRinging,
  IconWallet,
  IconBuildingBank,
  IconUsersGroup,
  IconAlertTriangle,
  IconTractor,
  IconCalendarEvent,
  IconHeartbeat,
  IconHelmet,
  IconGasStation,
} from "@tabler/icons-react";

export const NAV_CONFIG = [
  {
    section: "HOME",
    items: [
      {
        title: "Dashboard",
        icon: IconLayoutDashboard,
        path: ROUTES.HOME.ROOT,
      },
      {
        title: "Analytical",
        icon: IconChartBar,
        path: ROUTES.HOME.ANALYTICAL,
      },
    ],
  },

  {
    section: "PLATFORM",
    items: [
      {
        title: "Companies",
        icon: IconBuilding,
        path: ROUTES.COMPANIES.ROOT,
        roles: [ROLES.PLATFORM_ADMIN],
      },
      {
        title: "Master Operations",
        icon: IconListCheck,
        path: ROUTES.OPERATIONS.ROOT,
        roles: [ROLES.PLATFORM_ADMIN],
      },
    ],
  },

  {
    section: "ORGANIZATION",
    items: [
      {
        title: "Head Offices",
        icon: IconBuildingSkyscraper,
        path: ROUTES.HEAD_OFFICES.ROOT,
        permissions: [PERMISSIONS.HEAD_OFFICE.READ],
      },
      {
        title: "Projects",
        icon: IconBriefcase,
        path: ROUTES.PROJECTS.ROOT,
        permissions: [PERMISSIONS.PROJECT.READ],
      },
      {
        title: "Sites",
        icon: IconMapPin,
        path: ROUTES.SITES.ROOT,
        permissions: [PERMISSIONS.SITE.READ],
      },
      {
        title: "Departments",
        icon: IconHierarchy2,
        path: ROUTES.DEPARTMENTS.ROOT,
        permissions: [PERMISSIONS.DEPARTMENT.READ],
      },
      {
        title: "Employees",
        icon: IconUsers,
        path: ROUTES.EMPLOYEES.ROOT,
        permissions: [PERMISSIONS.EMPLOYEE.READ],
      },
      {
        title: "Work Schedules",
        icon: IconCalendarTime,
        path: ROUTES.SCHEDULES.ROOT,
        permissions: [PERMISSIONS.WORK_SCHEDULE.READ],
      },
      {
        title: "Settings",
        icon: IconSettings,
        children: [
          {
            title: "Company Settings",
            path: ROUTES.COMPANIES.SETTINGS,
            permissions: [PERMISSIONS.COMPANY.UPDATE],
          },
          {
            title: "Delegation Settings",
            path: ROUTES.COMPANIES.DELEGATIONS,
            permissions: [PERMISSIONS.COMPANY.UPDATE],
          },
          {
            title: "Sequence Manager",
            path: ROUTES.COMPANIES.SEQUENCES,
            permissions: [PERMISSIONS.COMPANY.UPDATE],
          },
          {
            title: "Theme & Appearance",
            path: ROUTES.THEME.ROOT,
          },
        ],
      },
    ],
  },

  {
    section: "ATTENDANCE & LEAVE",
    items: [
      {
        title: "Attendance",
        icon: IconClockCheck,
        permissions: [PERMISSIONS.ATTENDANCE.READ, PERMISSIONS.ATTENDANCE.MANAGE],
        children: [
          {
            title: "Attendance Log",
            path: ROUTES.ATTENDANCE.ROOT,
            permissions: [PERMISSIONS.ATTENDANCE.READ],
          },
          {
            title: "Monthly Report",
            path: ROUTES.ATTENDANCE.MONTHLY_REPORT,
            permissions: [PERMISSIONS.ATTENDANCE.READ],
          },
          {
            title: "Attendance Policies",
            path: ROUTES.ATTENDANCE.POLICIES,
            permissions: [PERMISSIONS.ATTENDANCE.MANAGE],
          },
        ],
      },
      {
        title: "Daily Reports",
        icon: IconReportAnalytics,
        path: ROUTES.DAILY_REPORTS.ROOT,
        permissions: [PERMISSIONS.ATTENDANCE.READ],
      },
      {
        title: "Leave",
        icon: IconClipboardList,
        path: ROUTES.LEAVE.ROOT,
        permissions: [PERMISSIONS.LEAVE.READ, PERMISSIONS.LEAVE.APPLY],
      },
    ],
  },

  {
    section: "SAFETY",
    items: [
      {
        title: "Safety Hazards",
        icon: IconAlertTriangle,
        path: ROUTES.SAFETY.HAZARDS,
        permissions: [
          PERMISSIONS.SAFETY.HAZARD_READ,
          PERMISSIONS.SITE.READ,
          PERMISSIONS.PROJECT.READ,
        ],
      },
      {
        title: "Safety Reports",
        icon: IconClipboardList,
        path: ROUTES.SAFETY.RECORDS,
        permissions: [
          PERMISSIONS.SAFETY.RECORD_READ,
          PERMISSIONS.SAFETY.HAZARD_READ,
          PERMISSIONS.SITE.READ,
        ],
      },
      {
        title: "TBT Sessions",
        icon: IconBellRinging,
        path: ROUTES.TVT.ROOT,
        permissions: [PERMISSIONS.TVT.SESSION_READ, PERMISSIONS.ATTENDANCE.READ],
      },
    ],
  },

  {
    section: "FINANCE & WALLET",
    items: [
      {
        title: "Site Wallet",
        icon: IconWallet,
        path: ROUTES.WALLET.SITE,
        permissions: [PERMISSIONS.WALLET.SITE_VIEW],
      },
      {
        title: "Finance Wallets",
        icon: IconBuildingBank,
        path: ROUTES.WALLET.FINANCE,
        permissions: [PERMISSIONS.WALLET.FINANCE_READ],
      },
    ],
  },

  {
    section: "LABOUR & WORKFORCE",
    items: [
      {
        title: "Labour Directory",
        icon: IconUsersGroup,
        path: ROUTES.LABOUR.ROOT,
        permissions: [
          PERMISSIONS.EMPLOYEE.READ,
          PERMISSIONS.SITE.READ,
          PERMISSIONS.EMPLOYEE_RECORDS.DIRECTORY_VIEW,
        ],
      },
      {
        title: "Contractors",
        icon: IconHelmet,
        path: ROUTES.LABOUR.CONTRACTORS,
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
    ],
  },

  {
    section: "MACHINERY",
    items: [
      {
        title: "Machines & Team",
        icon: IconTractor,
        path: ROUTES.MACHINERY.ROOT,
        matchPrefixes: [
          ROUTES.MACHINERY.ROOT,
          ROUTES.MACHINERY.CREATE,
          ROUTES.MACHINERY.EDIT,
          ROUTES.MACHINERY.DETAILS,
          ROUTES.MACHINERY.PROVIDERS,
          ROUTES.MACHINERY.OPERATORS,
        ],
        permissions: [
          PERMISSIONS.MACHINERY.MACHINE_READ,
          PERMISSIONS.MACHINERY.PROVIDER_READ,
          PERMISSIONS.MACHINERY.PROVIDER_MANAGE,
        ],
      },
      {
        title: "Booking & Custody",
        icon: IconCalendarEvent,
        path: ROUTES.MACHINERY.AVAILABILITY,
        matchPrefixes: [
          ROUTES.MACHINERY.AVAILABILITY,
          ROUTES.MACHINERY.SCHEDULE_WEEK,
          ROUTES.MACHINERY.REQUESTS,
          ROUTES.MACHINERY.ALLOCATIONS,
          ROUTES.MACHINERY.OVERSIGHT,
        ],
        permissions: [
          PERMISSIONS.MACHINERY.REQUEST_PORTAL,
          PERMISSIONS.MACHINERY.MACHINE_READ,
        ],
      },
      {
        title: "Health & Setup",
        icon: IconHeartbeat,
        path: ROUTES.MACHINERY.INSPECTIONS,
        matchPrefixes: [
          ROUTES.MACHINERY.INSPECTIONS,
          ROUTES.MACHINERY.HEALTH,
          ROUTES.MACHINERY.COMPETENCY_CLEARANCE,
          ROUTES.MACHINERY.CATEGORIES,
          "/machinery/setup/categories",
        ],
        permissions: [
          PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE,
          PERMISSIONS.MACHINERY.CATEGORY_READ,
          PERMISSIONS.MACHINERY.MACHINE_READ,
        ],
      },
      {
        title: "Fuel & Diesel",
        icon: IconGasStation,
        path: ROUTES.MACHINERY.FUEL_STORAGES,
        matchPrefixes: [
          "/machinery/fuel",
        ],
        permissions: [
          PERMISSIONS.MACHINERY.FUEL_READ,
          PERMISSIONS.MACHINERY.FUEL_MANAGE,
        ],
      },
    ],
  },
];
