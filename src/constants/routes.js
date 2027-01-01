export const ROUTES = {
  // =========================
  // HOME
  // =========================
  HOME: {
    ROOT: "/",
    ANALYTICAL: "/analytical",
  },

  PROFILE: {
    ROOT: "/my-profile",
  },

  // =========================
  // COMPANIES
  // =========================
  COMPANIES: {
    ROOT: "/companies",
    CREATE: "/companies/create",
    DETAILS: "/companies/:id",
    EDIT: "/companies/:id/edit",
    VERIFY: "/verify-company",
    DELEGATIONS: "/company/delegations",
    SETTINGS: "/company-settings",
    SEQUENCES: "/sequences",
  },

  // =========================
  // HEAD OFFICES
  // =========================
  HEAD_OFFICES: {
    ROOT: "/head-offices",
    CREATE: "/head-offices/create",
    DETAILS: "/head-offices/:id",
    EDIT: "/head-offices/create",
  },

  // =========================
  // PROJECTS
  // =========================
  PROJECTS: {
    ROOT: "/projects",
    CREATE: "/projects/create",
    DETAILS: "/projects/details",
    EDIT: "/projects/create",
  },

  // =========================
  // SITES
  // =========================
  SITES: {
    ROOT: "/sites",
    CREATE: "/sites/create",
    DETAILS: "/sites/details",
    EDIT: "/sites/:id/edit",
  },

  // =========================
  // OPERATIONS
  // =========================
  OPERATIONS: {
    ROOT: "/operations",
    CREATE: "/operations/create",
    DETAILS: "/operations/:id",
    EDIT: "/operations/:id/edit",
  },

  DEPARTMENTS: {
    ROOT: "/departments",
    CREATE: "/departments/create",
    DETAILS: "/departments/details",
    EDIT: "/departments/create",
    OPERATIONS: "/departments/operations",
  },

  SCHEDULES: {
    ROOT: "/schedules",
    CREATE: "/schedules/create",
    DETAILS: "/schedules/details",
  },

  // =========================
  // EMPLOYEES
  // =========================
  EMPLOYEES: {
    ROOT: "/employees",
    CREATE: "/employees/create",
    DETAILS: "/employees/:id",
    EDIT: "/employees/:id/edit",
    MEMBERSHIPS: "/employees/membership",
    ROLES: "/employees/role-assignments",
    OPERATIONS: "/employees/operations",
    DOCUMENTS: "/employees/documents",
    VERIFY: "/verify-employee",
  },

  // =========================
  // APPS
  // =========================
  APPS: {
    CHAT: "/chat",
    CALENDAR: "/calendar",
    EMAIL: "/email",
    KANBAN: "/kanban",

    USER_PROFILE: {
      ROOT: "/user-profile",
      PROFILE: "/user-profile",
      SETTINGS: "/user-profile/settings",
    },

    ECOMMERCE: {
      ROOT: "/ecommerce",
      PRODUCTS: "/ecommerce/products",
      PRODUCT_DETAILS: (id) => `/ecommerce/products/${id}`,
      ORDERS: "/ecommerce/orders",
    },

    CONTACTS: "/contacts",
    COURSES: "/courses",
    EMPLOYEE: "/employee",
    NOTES: "/notes",
    TICKETS: "/tickets",
    CONTACT_LIST: "/contact-list",
    INVOICE: "/invoice",
    TODO: "/todo",
  },

  // =========================
  // AUTH
  // =========================
  AUTH: {
    ROOT: "/auth",
    LOGIN: "/auth/login",
    REGISTER: "/auth/register",
    FORGOT_PASSWORD: "/auth/forgot-password",
    RESET_PASSWORD: "/auth/reset-password",
  },

  THEME: {
    ROOT: "/themes",
  },

  // =========================
  // PLATFORM ADMIN
  // =========================
  PLATFORM: {
    ROOT: "/platform",
    COMPANIES: "/platform/companies",
    COMPANY_CREATE: "/platform/companies/create",
    COMPANY_DETAILS: "/platform/companies/:companyId",
    OPERATIONS: "/platform/operations",
  },

  // =========================
  // ATTENDANCE
  // =========================
  ATTENDANCE: {
    ROOT: "/attendance",
    MONTHLY_REPORT: "/attendance/monthly-report",
    POLICIES: "/policies",
    POLICY_DETAILS: "/policies/policy",
    CREATE_POLICY: "/policies/create",
    UPDATE_POLICY: "/policies/create",
    DAILY_REPORTS: "/daily-reports",
    DAILY_REPORT_DETAILS: "/daily-reports/:id",
    MUSTER_ROLL: "/daily-reports?tab=muster-roll",
  },

  // =========================
  // DAILY REPORTS (CENTRAL FINANCE & SITE AUDIT)
  // =========================
  DAILY_REPORTS: {
    ROOT: "/daily-reports",
    DETAILS: "/daily-reports/:id",
    MUSTER_ROLL: "/daily-reports?tab=muster-roll",
  },

  // =========================
  // LEAVE
  // =========================
  LEAVE: {
    ROOT: "/leave",
  },

  // =========================
  // NOTIFICATION
  // =========================
  NOTIFICATIONS: {
    ROOT: "/notifications",
  },

  // =========================
  // SITE WALLET & FINANCE
  // =========================
  WALLET: {
    SITE: "/site-wallet",
    FINANCE: "/finance/wallets",
  },

  // =========================
  // LABOUR MODULE
  // =========================
  LABOUR: {
    ROOT: "/labour",
    DETAILS: "/labour-details",
    CONTRACTORS: "/contractors",
    CONTRACTOR_DETAILS: "/contractors/details",
  },

  // =========================
  // TVT (TOOLBOX TALK) SESSIONS
  // =========================
  TVT: {
    ROOT: "/tvt",
    SESSION_DETAILS: "/tvt/sessions/details",
  },

  // =========================
  // SAFETY HAZARDS & CAPA
  // =========================
  SAFETY: {
    HAZARDS: "/safety/hazards",
    HAZARD_DETAILS: "/safety/hazards/details",
    RECORDS: "/safety/records",
    RECORD_DAY: "/safety/records/day",
    RECORD_DETAILS: "/safety/records/details",
  },

  // =========================
  // MACHINERY & HEALTH
  // =========================
  MACHINERY: {
    ROOT: "/machinery",
    CREATE: "/machinery/create",
    DETAILS: "/machinery/details",
    EDIT: "/machinery/edit",
    CATEGORIES: "/machinery-categories",
    CATEGORY_DETAILS: "/machinery/setup/categories/:id",
    PROVIDERS: "/machinery-providers",
    HEALTH: "/machinery-health",
    INSPECTIONS: "/machinery/inspections",
    COMPETENCY_CLEARANCE: "/machinery/competency-clearance",
    AVAILABILITY: "/machinery/availability",
    REQUESTS: "/machinery/requests",
    REQUEST_DETAILS: "/machinery/requests/:id",
    ALLOCATIONS: "/machinery/allocations",
    ALLOCATION_DETAILS: "/machinery/allocations/:id",
    OVERSIGHT: "/machinery/oversight",
    SCHEDULE_WEEK: "/machinery/schedule-week",
    BOOKING_SETTINGS: "/machinery/booking-settings",
    OPERATORS: "/machinery-operators",
    OPERATOR_DETAILS: "/machinery-operators/:employeeId",
    FUEL_STORAGES: "/machinery/fuel/storages",
    FUEL_STORAGE_DETAILS: "/machinery/fuel/storages/:storageId",
    FUEL_RECEIPTS_TRANSFERS: "/machinery/fuel/receipts-transfers",
    FUEL_REQUESTS_DISPENSE: "/machinery/fuel/requests-dispense",
    FUEL_RECONCILIATION: "/machinery/fuel/reconciliation",
    FUEL_CONSUMPTION: "/machinery/fuel/consumption",
    FUEL_SETTINGS: "/machinery/fuel/settings",
  },

  // =========================
  // PUBLIC LEGAL PAGES (Play Store / App Store)
  // =========================
  LEGAL: {
    PRIVACY_POLICY: "/privacy-policy",
    TERMS: "/terms-and-conditions",
    ACCOUNT_DELETION: "/account-deletion",
  },
};
