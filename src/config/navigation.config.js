import { PERMISSIONS } from "@constants/permissions";
import { ROLES } from "@constants/roles";
import { ROUTES } from "@constants/routes";

import {
  IconLayoutDashboard,
  IconUsers,
  IconListCheck,
  IconBuilding,
  IconBuildingSkyscraper,
  IconBriefcase,
  IconMapPin,
  IconClockCheck,
  IconReportAnalytics,
  IconClipboardList,
  IconShieldCog,
  IconCalendarTime,
  IconShieldCheck,
  IconBellRinging,
  IconWallet,
  IconBuildingBank,
  IconUsersGroup,
  IconAlertTriangle,
  IconTractor,
  IconCategory,
  IconTruckDelivery,
  IconHeartbeat,
  IconCalendarEvent,
  IconCertificate,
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
        icon: IconLayoutDashboard,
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
        icon: IconBuilding,
        path: ROUTES.DEPARTMENTS.ROOT,
        permissions: [PERMISSIONS.DEPARTMENT.READ],
      },
      {
        title: "Employees",
        icon: IconUsers,
        path: ROUTES.EMPLOYEES.ROOT,
        permissions: [PERMISSIONS.EMPLOYEE.READ],
        //  badge: {
        //   text: "New",
        //   color: "primary",
        // },
      },
      {
        title: "Work Schedules",
        icon: IconCalendarTime,
        path: ROUTES.SCHEDULES.ROOT,
        permissions: [PERMISSIONS.WORK_SCHEDULE.READ],
      },
      {
        title: "Company Settings",
        icon: IconBuilding,
        path: ROUTES.COMPANIES.SETTINGS,
        permissions: [PERMISSIONS.COMPANY.UPDATE],
      },
      {
        title: "Delegation Settings",
        icon: IconShieldCog,
        path: ROUTES.COMPANIES.DELEGATIONS,
        permissions: [PERMISSIONS.COMPANY.UPDATE],
      },
      {
        title: "Sequence Manager",
        icon: IconListCheck,
        path: ROUTES.COMPANIES.SEQUENCES,
        permissions: [PERMISSIONS.COMPANY.UPDATE],
      },
    ],
  },
  {
    section: "ATTENDANCE & REPORTING",
    items: [
      {
        title: "Attendance",
        icon: IconClockCheck,
        path: ROUTES.ATTENDANCE.ROOT,
        permissions: [PERMISSIONS.ATTENDANCE.READ],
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
      {
        title: "Attendance Policies",
        icon: IconShieldCheck,
        path: ROUTES.ATTENDANCE.POLICIES,
        permissions: [PERMISSIONS.ATTENDANCE.MANAGE],
      },
      {
        title: "TVT Sessions",
        icon: IconBellRinging,
        path: ROUTES.TVT.ROOT,
        permissions: [PERMISSIONS.TVT.SESSION_READ, PERMISSIONS.ATTENDANCE.READ],
      },
      {
        title: "Safety Hazards",
        icon: IconAlertTriangle,
        path: ROUTES.SAFETY.HAZARDS,
        permissions: [PERMISSIONS.SAFETY.HAZARD_READ, PERMISSIONS.SITE.READ, PERMISSIONS.PROJECT.READ],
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
        icon: IconUsers,
        path: ROUTES.LABOUR.ROOT,
        permissions: [
          PERMISSIONS.EMPLOYEE.READ,
          PERMISSIONS.SITE.READ,
          PERMISSIONS.EMPLOYEE_RECORDS.DIRECTORY_VIEW,
        ],
      },
      {
        title: "Contractors",
        icon: IconUsersGroup,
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
        title: "Machines",
        icon: IconTractor,
        path: ROUTES.MACHINERY.ROOT,
        permissions: [PERMISSIONS.MACHINERY.MACHINE_READ],
      },
      {
        title: "Providers",
        icon: IconTruckDelivery,
        path: ROUTES.MACHINERY.PROVIDERS,
        permissions: [PERMISSIONS.MACHINERY.PROVIDER_READ, PERMISSIONS.MACHINERY.PROVIDER_MANAGE],
      },
      {
        title: "Categories & Doc Types",
        icon: IconCategory,
        path: ROUTES.MACHINERY.CATEGORIES,
        permissions: [PERMISSIONS.MACHINERY.CATEGORY_READ, PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE],
      },
      {
        title: "Machine Health",
        icon: IconHeartbeat,
        path: ROUTES.MACHINERY.HEALTH,
        permissions: [
          PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE,
          PERMISSIONS.MACHINERY.MACHINE_READ,
        ],
      },
      {
        title: "Inspections & Plans",
        icon: IconCalendarEvent,
        path: ROUTES.MACHINERY.INSPECTIONS,
        permissions: [
          PERMISSIONS.MACHINERY.MACHINE_READ,
          PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE,
        ],
      },
      {
        title: "Competency & Clearance",
        icon: IconCertificate,
        path: ROUTES.MACHINERY.COMPETENCY_CLEARANCE,
        permissions: [
          PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE,
          PERMISSIONS.MACHINERY.MACHINE_READ,
        ],
      },
    ],
  },
];
