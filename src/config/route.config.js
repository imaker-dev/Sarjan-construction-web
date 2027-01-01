import { PERMISSIONS } from "@constants/permissions";
import { ROLES } from "@constants/roles";
import { ROUTES } from "@constants/routes";
import { lazyLoad } from "@utils/lazy.utils";


/* -------------------------------------------------------------------------- */
/*  Public pages                                                              */
/* -------------------------------------------------------------------------- */
const LoginPage = lazyLoad(() => import("@features/auth/pages/LoginPage"));
const VerifyCompanyPage = lazyLoad(() => import("@features/companies/pages/VerifyCompanyPage"));
const PrivacyPolicyPage = lazyLoad(() => import("@features/legal/pages/PrivacyPolicyPage"));
const TermsAndConditionsPage = lazyLoad(() => import("@features/legal/pages/TermsAndConditionsPage"));
const AccountDeletionPage = lazyLoad(() => import("@features/legal/pages/AccountDeletionPage"));
const VerifyEmployeePage = lazyLoad(() => import("@features/employees/pages/VerifyEmployeePage"));


/* -------------------------------------------------------------------------- */
/*  Authenticated pages                                                       */
/* -------------------------------------------------------------------------- */
const DashboardPage = lazyLoad(() => import("@features/dashboard/pages/DashboardPage"));
const AllDepartmentsPage = lazyLoad(() => import("@features/departments/pages/AllDepartmentsPage"));
const CreateDepartmentPage = lazyLoad(() => import("@features/departments/pages/CreateDepartmentPage"));
const DepartmentOperationsPage = lazyLoad(() => import("@features/departments/pages/DepartmentOperationsPage"));
const AllEmployeesPage = lazyLoad(() => import("@features/employees/pages/AllEmployeesPage"));
const CreateEmployeePage = lazyLoad(() => import("@features/employees/pages/CreateEmployeePage"));
const ThemeSelectionPage = lazyLoad(() => import("@features/theme/pages/ThemeSelectionPage"));
const CompaniesListPage = lazyLoad(() => import("@features/platform/pages/CompaniesListPage"));
const CompanyDetailsPage = lazyLoad(() => import("@features/platform/pages/CompanyDetailsPage"));
const MasterOperationsPage = lazyLoad(() => import("@features/platform/pages/MasterOperationsPage"));
const AllOperationsPage = lazyLoad(() => import("@features/operations/pages/AllOperationsPage"));
const AllCompaniesPage = lazyLoad(() => import("@features/companies/pages/AllCompaniesPage"));
const CreateCompanyPage = lazyLoad(() => import("@features/companies/pages/CreateCompanyPage"));
const CompanyDelegationsPage = lazyLoad(() => import("@features/companies/pages/CompanyDelegationsPage"));
const CompanySettingsPage = lazyLoad(() => import("@features/companies/pages/CompanySettingsPage"));
const SequenceManagerPage = lazyLoad(() => import("@features/sequences/pages/SequenceManagerPage"));
const SafetyHazardsPage = lazyLoad(() => import("@features/safety/pages/SafetyHazardsPage"));
const HazardDetailsPage = lazyLoad(() => import("@features/safety/pages/HazardDetailsPage"));
const SafetyRecordsPage = lazyLoad(() => import("@features/safety/pages/SafetyRecordsPage"));
const SafetyRecordsDayPage = lazyLoad(() => import("@features/safety/pages/SafetyRecordsDayPage"));
const SafetyRecordDetailsPage = lazyLoad(() => import("@features/safety/pages/SafetyRecordDetailsPage"));
const AllHeadOfficesPage = lazyLoad(() => import("@features/head-offices/pages/AllHeadOfficesPage"));
const CreateHeadOfficePage = lazyLoad(() => import("@features/head-offices/pages/CreateHeadOfficePage"));
const AllProjectsPage = lazyLoad(() => import("@features/projects/pages/AllProjectsPage"));
const CreateProjectPage = lazyLoad(() => import("@features/projects/pages/CreateProjectPage"));
const ProjectDetailsPage = lazyLoad(() => import("@features/projects/pages/ProjectDetailsPage"));
const AllSitesPage = lazyLoad(() => import("@features/sites/pages/AllSitesPage"));
const CreateSitePage = lazyLoad(() => import("@features/sites/pages/CreateSitePage"));
const SiteDetailsPage = lazyLoad(() => import("@features/sites/pages/SiteDetailsPage"));
const DepartmentDetailsPage = lazyLoad(() => import("@features/departments/pages/DepartmentDetailsPage"));
const EmployeeMembershipPage = lazyLoad(() => import("@features/employees/pages/EmployeeMembershipPage"));
const EmployeeRoleAssignmentPage = lazyLoad(() => import("@features/employees/pages/EmployeeRoleAssignmentPage"));
const EmployeeOperationsPage = lazyLoad(() => import("@features/employees/pages/EmployeeOperationsPage"));
const MyProfilePage = lazyLoad(() => import("@features/profile/pages/MyProfilePage"));
const NotificationPage = lazyLoad(() => import("@features/notification/pages/NotificationPage"));
const AttendancePage = lazyLoad(() => import("@features/attendance/pages/AttendancePage"));
const MonthlyAttendanceReportPage = lazyLoad(() => import("@features/attendance/pages/MonthlyAttendanceReportPage"));
const AllAttendancePoliciesPage = lazyLoad(() => import("@features/attendance/pages/AllAttendancePoliciesPage"));
const AttendancePolicyDetailsPage = lazyLoad(() => import("@features/attendance/pages/AttendancePolicyDetailsPage"));
const CreateAttendancePolicyPage = lazyLoad(() => import("@features/attendance/pages/CreateAttendancePolicyPage"));
const TvtManagementPage = lazyLoad(() => import("@features/tvt/pages/TvtManagementPage"));
const TvtSessionDetailsPage = lazyLoad(() => import("@features/tvt/pages/TvtSessionDetailsPage"));
const DailyReportsListPage = lazyLoad(() => import("@features/daily-reports/pages/DailyReportsListPage"));
const DailyReportDetailsPage = lazyLoad(() => import("@features/daily-reports/pages/DailyReportDetailsPage"));
const EmployeeDocumentsPage = lazyLoad(() => import("@features/employees/pages/EmployeeDocumentsPage"));
const EmployeeDetailsPage = lazyLoad(() => import("@features/employees/pages/EmployeeDetailsPage"));
const AllSchedulesPage = lazyLoad(() => import("@features/schedules/pages/AllSchedulesPage"));
const CreateSchedulePage = lazyLoad(() => import("@features/schedules/pages/CreateSchedulePage"));
const ScheduleDetailsPage = lazyLoad(() => import("@features/schedules/pages/ScheduleDetailsPage"));
const LeavePage = lazyLoad(() => import("@features/leave/pages/LeavePage"));
const SiteWalletPage = lazyLoad(() => import("@features/wallet/pages/SiteWalletPage"));
const FinanceWalletsPage = lazyLoad(() => import("@features/wallet/pages/FinanceWalletsPage"));
const AllLaboursPage = lazyLoad(() => import("@features/labour/pages/AllLaboursPage"));
const LabourDetailsPage = lazyLoad(() => import("@features/labour/pages/LabourDetailsPage"));
const ContractorsListPage = lazyLoad(() => import("@features/labour/pages/ContractorsListPage"));
const ContractorDetailsPage = lazyLoad(() => import("@features/labour/pages/ContractorDetailsPage"));
import { withMachineryHub } from "@features/machinery/components/withMachineryHub";
const MachinesListPage = withMachineryHub("fleet", lazyLoad(() => import("@features/machinery/pages/MachinesListPage")));
const CreateEditMachinePage = lazyLoad(() => import("@features/machinery/pages/CreateEditMachinePage"));
const MachineDetailsPage = lazyLoad(() => import("@features/machinery/pages/MachineDetailsPage"));
const MachinerySetupPage = withMachineryHub("health", lazyLoad(() => import("@features/machinery/pages/MachinerySetupPage")));
const MachineryCategoryDetailsPage = lazyLoad(() => import("@features/machinery/pages/MachineryCategoryDetailsPage"));
const MachineryProvidersPage = withMachineryHub("fleet", lazyLoad(() => import("@features/machinery/pages/MachineryProvidersPage")));
const MachineHealthPage = withMachineryHub("health", lazyLoad(() => import("@features/machinery/health/MachineHealthPage")));
const InspectionsPlansPage = withMachineryHub("health", lazyLoad(() => import("@features/machinery/pages/InspectionsPlansPage")));
const CompetencyClearancePage = withMachineryHub("health", lazyLoad(() => import("@features/machinery/pages/CompetencyClearancePage")));
const FleetAvailabilityPage = withMachineryHub("booking", lazyLoad(() => import("@features/machinery/booking/pages/FleetAvailabilityPage")));
const MachineRequestsPage = withMachineryHub("booking", lazyLoad(() => import("@features/machinery/booking/pages/MachineRequestsPage")));
const MachineRequestDetailsPage = lazyLoad(() => import("@features/machinery/booking/pages/MachineRequestDetailsPage"));
const AllocationsCustodyPage = withMachineryHub("booking", lazyLoad(() => import("@features/machinery/booking/pages/AllocationsCustodyPage")));
const AllocationDetailsPage = lazyLoad(() => import("@features/machinery/booking/pages/AllocationDetailsPage"));
const FleetOversightPage = withMachineryHub("booking", lazyLoad(() => import("@features/machinery/booking/pages/FleetOversightPage")));
const WeeklyScheduleGridPage = withMachineryHub("booking", lazyLoad(() => import("@features/machinery/booking/pages/WeeklyScheduleGridPage")));
const MachineryBookingSettingsPage = withMachineryHub("booking", lazyLoad(() => import("@features/machinery/booking/pages/MachineryBookingSettingsPage")));
const MachineryOperatorsPage = withMachineryHub("fleet", lazyLoad(() => import("@features/machinery/booking/pages/MachineryOperatorsPage")));
const MachineryOperatorDetailsPage = lazyLoad(() => import("@features/machinery/booking/pages/MachineryOperatorDetailsPage"));
const FuelStoragesPage = withMachineryHub("fuel", lazyLoad(() => import("@features/machinery/fuel/pages/FuelStoragesPage")));
const FuelStorageDetailsPage = lazyLoad(() => import("@features/machinery/fuel/pages/FuelStorageDetailsPage"));
const FuelReceiptsTransfersPage = withMachineryHub("fuel", lazyLoad(() => import("@features/machinery/fuel/pages/FuelReceiptsTransfersPage")));
const FuelRequestsDispensePage = withMachineryHub("fuel", lazyLoad(() => import("@features/machinery/fuel/pages/FuelRequestsDispensePage")));
const FuelReconciliationPage = withMachineryHub("fuel", lazyLoad(() => import("@features/machinery/fuel/pages/FuelReconciliationPage")));
const FuelConsumptionPage = withMachineryHub("fuel", lazyLoad(() => import("@features/machinery/fuel/pages/FuelConsumptionPage")));
const FuelSettingsPage = withMachineryHub("fuel", lazyLoad(() => import("@features/machinery/fuel/pages/FuelSettingsPage")));


/* -------------------------------------------------------------------------- */
/*  PUBLIC ROUTES (outside the app layout)                                    */
/*                                                                            */
/*  guestOnly: true  -> logged-in users are redirected to home (e.g. login)   */
/*  guestOnly: false -> reachable with or without login (default)             */
/* -------------------------------------------------------------------------- */
export const publicRouteConfig = [
  // Open to everyone
  { path: ROUTES.COMPANIES.VERIFY, element: VerifyCompanyPage },
  { path: ROUTES.EMPLOYEES.VERIFY, element: VerifyEmployeePage },
  { path: ROUTES.LEGAL.PRIVACY_POLICY, element: PrivacyPolicyPage },
  { path: ROUTES.LEGAL.TERMS, element: TermsAndConditionsPage },
  { path: ROUTES.LEGAL.ACCOUNT_DELETION, element: AccountDeletionPage },

  // Guests only
  { path: ROUTES.AUTH.ROOT, element: LoginPage, guestOnly: true },
];


export const privateRouteConfig = [
  {
    path: ROUTES.HOME.ROOT,
    element: DashboardPage,
    // roles: [ROLES.MASTER, ROLES.SUPER_ADMIN],
    // permissions: [PERMISSIONS.VIEW_DASHBOARD],
    // public: true
  },
  { path: ROUTES.THEME.ROOT, element: ThemeSelectionPage },

  //Profile Routes
  { path: ROUTES.PROFILE.ROOT, element: MyProfilePage },

  // platform admin Routes
  { path: ROUTES.PLATFORM.COMPANIES, element: CompaniesListPage, roles: [ROLES.PLATFORM_ADMIN] },
  // { path: ROUTES.PLATFORM.COMPANY_CREATE, element: CreateCompanyPage },
  { path: ROUTES.PLATFORM.COMPANY_DETAILS, element: CompanyDetailsPage, roles: [ROLES.PLATFORM_ADMIN] },
  { path: ROUTES.PLATFORM.OPERATIONS, element: MasterOperationsPage, roles: [ROLES.PLATFORM_ADMIN] },

  // Company Routes
  { path: ROUTES.COMPANIES.ROOT, element: AllCompaniesPage, roles: [ROLES.PLATFORM_ADMIN], },
  { path: ROUTES.COMPANIES.CREATE, element: CreateCompanyPage, roles: [ROLES.PLATFORM_ADMIN], },
  { path: ROUTES.COMPANIES.DELEGATIONS, element: CompanyDelegationsPage, permissions: [PERMISSIONS.COMPANY.UPDATE] },
  { path: ROUTES.COMPANIES.SETTINGS, element: CompanySettingsPage, permissions: [PERMISSIONS.COMPANY.UPDATE] },
  { path: ROUTES.COMPANIES.SEQUENCES, element: SequenceManagerPage, permissions: [PERMISSIONS.COMPANY.UPDATE] },

  // Operations Routes
  { path: ROUTES.OPERATIONS.ROOT, element: AllOperationsPage, roles: [ROLES.PLATFORM_ADMIN] },

  // Head Offices Routes
  { path: ROUTES.HEAD_OFFICES.ROOT, element: AllHeadOfficesPage, permissions: [PERMISSIONS.HEAD_OFFICE.READ], },
  { path: ROUTES.HEAD_OFFICES.CREATE, element: CreateHeadOfficePage, permissions: [PERMISSIONS.HEAD_OFFICE.CREATE] },

  //Projects Routes
  { path: ROUTES.PROJECTS.ROOT, element: AllProjectsPage, permissions: [PERMISSIONS.PROJECT.READ] },
  { path: ROUTES.PROJECTS.CREATE, element: CreateProjectPage, permissions: [PERMISSIONS.PROJECT.CREATE] },
  { path: ROUTES.PROJECTS.DETAILS, element: ProjectDetailsPage, permissions: [PERMISSIONS.PROJECT.READ] },

  //Sites Routes
  { path: ROUTES.SITES.ROOT, element: AllSitesPage, permissions: [PERMISSIONS.SITE.READ] },
  { path: ROUTES.SITES.CREATE, element: CreateSitePage, permissions: [PERMISSIONS.SITE.CREATE] },
  { path: ROUTES.SITES.DETAILS, element: SiteDetailsPage, permissions: [PERMISSIONS.SITE.READ] },

  // Departments Routes
  { path: ROUTES.DEPARTMENTS.ROOT, element: AllDepartmentsPage, permissions: [PERMISSIONS.DEPARTMENT.READ] },
  { path: ROUTES.DEPARTMENTS.CREATE, element: CreateDepartmentPage, permissions: [PERMISSIONS.DEPARTMENT.CONFIGURE] },
  { path: ROUTES.DEPARTMENTS.DETAILS, element: DepartmentDetailsPage, permissions: [PERMISSIONS.DEPARTMENT.READ] },
  { path: ROUTES.DEPARTMENTS.OPERATIONS, element: DepartmentOperationsPage, permissions: [PERMISSIONS.DEPARTMENT.CONFIGURE, PERMISSIONS.OPERATION.CONFIGURE, PERMISSIONS.DEPARTMENT.READ] },

  // Work Schedules Routes
  { path: ROUTES.SCHEDULES.ROOT, element: AllSchedulesPage, permissions: [PERMISSIONS.WORK_SCHEDULE.READ] },
  { path: ROUTES.SCHEDULES.CREATE, element: CreateSchedulePage, permissions: [PERMISSIONS.WORK_SCHEDULE.MANAGE] },
  { path: ROUTES.SCHEDULES.DETAILS, element: ScheduleDetailsPage, permissions: [PERMISSIONS.WORK_SCHEDULE.READ] },

  // Employees Routes
  { path: ROUTES.EMPLOYEES.ROOT, element: AllEmployeesPage, permissions: [PERMISSIONS.EMPLOYEE.READ] },
  { path: ROUTES.EMPLOYEES.CREATE, element: CreateEmployeePage, permissions: [PERMISSIONS.EMPLOYEE.INVITE] },
  { path: ROUTES.EMPLOYEES.MEMBERSHIPS, element: EmployeeMembershipPage, permissions: [PERMISSIONS.EMPLOYEE.MANAGE] },
  { path: ROUTES.EMPLOYEES.ROLES, element: EmployeeRoleAssignmentPage, permissions: [PERMISSIONS.EMPLOYEE.MANAGE] },
  { path: ROUTES.EMPLOYEES.OPERATIONS, element: EmployeeOperationsPage, permissions: [PERMISSIONS.EMPLOYEE.MANAGE, PERMISSIONS.OPERATION.EMPLOYEE_ASSIGN, PERMISSIONS.EMPLOYEE.READ] },
  { path: ROUTES.EMPLOYEES.DOCUMENTS, element: EmployeeDocumentsPage, permissions: [PERMISSIONS.EMPLOYEE.READ] },
  { path: ROUTES.EMPLOYEES.DETAILS, element: EmployeeDetailsPage, permissions: [PERMISSIONS.EMPLOYEE.READ] },

  // Attendance Routes
  { path: ROUTES.ATTENDANCE.ROOT, element: AttendancePage, permissions: [PERMISSIONS.ATTENDANCE.READ], },
  { path: ROUTES.ATTENDANCE.MONTHLY_REPORT, element: MonthlyAttendanceReportPage, permissions: [PERMISSIONS.ATTENDANCE.READ] },

  // Attendance Policy Routes
  { path: ROUTES.ATTENDANCE.POLICIES, element: AllAttendancePoliciesPage, permissions: [PERMISSIONS.ATTENDANCE.MANAGE] },
  { path: ROUTES.ATTENDANCE.POLICY_DETAILS, element: AttendancePolicyDetailsPage, permissions: [PERMISSIONS.ATTENDANCE.MANAGE] },
  { path: ROUTES.ATTENDANCE.CREATE_POLICY, element: CreateAttendancePolicyPage, permissions: [PERMISSIONS.ATTENDANCE.MANAGE] },
  {
    path: ROUTES.TVT.ROOT,
    element: TvtManagementPage,
    permissions: [PERMISSIONS.TVT.SESSION_READ, PERMISSIONS.ATTENDANCE.READ],
  },
  {
    path: ROUTES.TVT.SESSION_DETAILS,
    element: TvtSessionDetailsPage,
    permissions: [PERMISSIONS.TVT.SESSION_READ, PERMISSIONS.ATTENDANCE.READ],
  },
  {
    path: ROUTES.SAFETY.HAZARDS,
    element: SafetyHazardsPage,
    permissions: [PERMISSIONS.SAFETY.HAZARD_READ, PERMISSIONS.SITE.READ, PERMISSIONS.PROJECT.READ],
  },
  {
    path: ROUTES.SAFETY.HAZARD_DETAILS,
    element: HazardDetailsPage,
    permissions: [PERMISSIONS.SAFETY.HAZARD_READ, PERMISSIONS.SITE.READ, PERMISSIONS.PROJECT.READ],
  },
  {
    path: ROUTES.SAFETY.RECORDS,
    element: SafetyRecordsPage,
    permissions: [
      PERMISSIONS.SAFETY.RECORD_READ,
      PERMISSIONS.SAFETY.HAZARD_READ,
      PERMISSIONS.SITE.READ,
    ],
  },
  {
    path: ROUTES.SAFETY.RECORD_DAY,
    element: SafetyRecordsDayPage,
    permissions: [
      PERMISSIONS.SAFETY.RECORD_READ,
      PERMISSIONS.SAFETY.HAZARD_READ,
      PERMISSIONS.SITE.READ,
    ],
  },
  {
    path: ROUTES.SAFETY.RECORD_DETAILS,
    element: SafetyRecordDetailsPage,
    permissions: [
      PERMISSIONS.SAFETY.RECORD_READ,
      PERMISSIONS.SAFETY.HAZARD_READ,
      PERMISSIONS.SITE.READ,
    ],
  },

  // Leave Routes
  { path: ROUTES.LEAVE.ROOT, element: LeavePage, permissions: [PERMISSIONS.LEAVE.READ, PERMISSIONS.LEAVE.APPLY] },

  // Daily Reports & Settlement Routes (Separate Feature)
  { path: ROUTES.DAILY_REPORTS.ROOT, element: DailyReportsListPage, permissions: [PERMISSIONS.ATTENDANCE.READ] },
  { path: ROUTES.DAILY_REPORTS.DETAILS, element: DailyReportDetailsPage, permissions: [PERMISSIONS.ATTENDANCE.READ] },

  // Notifications Routes
  { path: ROUTES.NOTIFICATIONS.ROOT, element: NotificationPage },

  // Site Wallet & Finance Routes
  { path: ROUTES.WALLET.SITE, element: SiteWalletPage, permissions: [PERMISSIONS.WALLET.SITE_VIEW] },
  { path: ROUTES.WALLET.FINANCE, element: FinanceWalletsPage, permissions: [PERMISSIONS.WALLET.FINANCE_READ] },

  // Labour Module Routes (Admin, PI & Finance records/reports)
  { path: ROUTES.LABOUR.ROOT, element: AllLaboursPage, permissions: [PERMISSIONS.EMPLOYEE.READ, PERMISSIONS.SITE.READ, PERMISSIONS.EMPLOYEE_RECORDS.DIRECTORY_VIEW] },
  { path: ROUTES.LABOUR.DETAILS, element: LabourDetailsPage, permissions: [PERMISSIONS.EMPLOYEE.READ, PERMISSIONS.SITE.READ, PERMISSIONS.EMPLOYEE_RECORDS.DIRECTORY_VIEW] },
  { path: ROUTES.LABOUR.CONTRACTORS, element: ContractorsListPage, permissions: [PERMISSIONS.EMPLOYEE.MANAGE, PERMISSIONS.COMPANY.UPDATE, PERMISSIONS.LABOUR.CONTRACTOR_VIEW, PERMISSIONS.LABOUR.FINANCE_CONTRACTOR_READ, PERMISSIONS.EMPLOYEE_RECORDS.DIRECTORY_VIEW, PERMISSIONS.PROJECT.READ, PERMISSIONS.SITE.READ, PERMISSIONS.EMPLOYEE.READ] },
  { path: ROUTES.LABOUR.CONTRACTOR_DETAILS, element: ContractorDetailsPage, permissions: [PERMISSIONS.EMPLOYEE.MANAGE, PERMISSIONS.COMPANY.UPDATE, PERMISSIONS.LABOUR.CONTRACTOR_VIEW, PERMISSIONS.LABOUR.FINANCE_CONTRACTOR_READ, PERMISSIONS.EMPLOYEE_RECORDS.DIRECTORY_VIEW, PERMISSIONS.PROJECT.READ, PERMISSIONS.SITE.READ, PERMISSIONS.EMPLOYEE.READ] },

  // Machinery & Machine Health Routes
  { path: ROUTES.MACHINERY.ROOT, element: MachinesListPage, permissions: [PERMISSIONS.MACHINERY.MACHINE_READ] },
  { path: ROUTES.MACHINERY.CREATE, element: CreateEditMachinePage, permissions: [PERMISSIONS.MACHINERY.MACHINE_CREATE] },
  { path: ROUTES.MACHINERY.EDIT, element: CreateEditMachinePage, permissions: [PERMISSIONS.MACHINERY.MACHINE_MANAGE] },
  { path: ROUTES.MACHINERY.DETAILS, element: MachineDetailsPage, permissions: [PERMISSIONS.MACHINERY.MACHINE_READ] },
  { path: ROUTES.MACHINERY.CATEGORIES, element: MachinerySetupPage, permissions: [PERMISSIONS.MACHINERY.CATEGORY_READ, PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE] },
  { path: ROUTES.MACHINERY.CATEGORY_DETAILS, element: MachineryCategoryDetailsPage, permissions: [PERMISSIONS.MACHINERY.CATEGORY_READ, PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE, PERMISSIONS.MACHINERY.MACHINE_READ] },
  { path: ROUTES.MACHINERY.PROVIDERS, element: MachineryProvidersPage, permissions: [PERMISSIONS.MACHINERY.PROVIDER_READ, PERMISSIONS.MACHINERY.PROVIDER_MANAGE] },
  { path: ROUTES.MACHINERY.HEALTH, element: MachineHealthPage, permissions: [PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE, PERMISSIONS.MACHINERY.MACHINE_READ] },
  { path: ROUTES.MACHINERY.INSPECTIONS, element: InspectionsPlansPage, permissions: [PERMISSIONS.MACHINERY.MACHINE_READ, PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE] },
  { path: ROUTES.MACHINERY.COMPETENCY_CLEARANCE, element: CompetencyClearancePage, permissions: [PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE, PERMISSIONS.MACHINERY.MACHINE_READ] },
  { path: ROUTES.MACHINERY.AVAILABILITY, element: FleetAvailabilityPage, permissions: [PERMISSIONS.MACHINERY.REQUEST_PORTAL, PERMISSIONS.MACHINERY.MACHINE_READ] },
  { path: ROUTES.MACHINERY.REQUESTS, element: MachineRequestsPage, permissions: [PERMISSIONS.MACHINERY.REQUEST_PORTAL, PERMISSIONS.MACHINERY.MACHINE_READ] },
  { path: ROUTES.MACHINERY.REQUEST_DETAILS, element: MachineRequestDetailsPage, permissions: [PERMISSIONS.MACHINERY.REQUEST_PORTAL, PERMISSIONS.MACHINERY.MACHINE_READ] },
  { path: ROUTES.MACHINERY.ALLOCATIONS, element: AllocationsCustodyPage, permissions: [PERMISSIONS.MACHINERY.REQUEST_PORTAL, PERMISSIONS.MACHINERY.MACHINE_READ] },
  { path: ROUTES.MACHINERY.ALLOCATION_DETAILS, element: AllocationDetailsPage, permissions: [PERMISSIONS.MACHINERY.REQUEST_PORTAL, PERMISSIONS.MACHINERY.MACHINE_READ] },
  { path: ROUTES.MACHINERY.OVERSIGHT, element: FleetOversightPage, permissions: [PERMISSIONS.MACHINERY.REQUEST_PORTAL, PERMISSIONS.MACHINERY.MACHINE_READ] },
  { path: ROUTES.MACHINERY.SCHEDULE_WEEK, element: WeeklyScheduleGridPage, permissions: [PERMISSIONS.MACHINERY.REQUEST_PORTAL, PERMISSIONS.MACHINERY.MACHINE_READ] },
  { path: ROUTES.MACHINERY.BOOKING_SETTINGS, element: MachineryBookingSettingsPage, permissions: [PERMISSIONS.MACHINERY.REQUEST_PORTAL] },
  { path: ROUTES.MACHINERY.OPERATORS, element: MachineryOperatorsPage, permissions: [PERMISSIONS.MACHINERY.REQUEST_PORTAL, PERMISSIONS.MACHINERY.MACHINE_READ] },
  { path: ROUTES.MACHINERY.OPERATOR_DETAILS, element: MachineryOperatorDetailsPage, permissions: [PERMISSIONS.MACHINERY.REQUEST_PORTAL, PERMISSIONS.MACHINERY.MACHINE_READ] },

  // Fuel & Diesel Module Routes
  { path: ROUTES.MACHINERY.FUEL_STORAGES, element: FuelStoragesPage, permissions: [PERMISSIONS.MACHINERY.FUEL_READ, PERMISSIONS.MACHINERY.FUEL_MANAGE] },
  { path: ROUTES.MACHINERY.FUEL_STORAGE_DETAILS, element: FuelStorageDetailsPage, permissions: [PERMISSIONS.MACHINERY.FUEL_READ, PERMISSIONS.MACHINERY.FUEL_MANAGE] },
  { path: ROUTES.MACHINERY.FUEL_RECEIPTS_TRANSFERS, element: FuelReceiptsTransfersPage, permissions: [PERMISSIONS.MACHINERY.FUEL_READ, PERMISSIONS.MACHINERY.FUEL_MANAGE] },
  { path: ROUTES.MACHINERY.FUEL_REQUESTS_DISPENSE, element: FuelRequestsDispensePage, permissions: [PERMISSIONS.MACHINERY.FUEL_READ, PERMISSIONS.MACHINERY.FUEL_MANAGE] },
  { path: ROUTES.MACHINERY.FUEL_RECONCILIATION, element: FuelReconciliationPage, permissions: [PERMISSIONS.MACHINERY.FUEL_READ, PERMISSIONS.MACHINERY.FUEL_MANAGE] },
  { path: ROUTES.MACHINERY.FUEL_CONSUMPTION, element: FuelConsumptionPage, permissions: [PERMISSIONS.MACHINERY.FUEL_READ, PERMISSIONS.MACHINERY.FUEL_MANAGE] },
  { path: ROUTES.MACHINERY.FUEL_SETTINGS, element: FuelSettingsPage, permissions: [PERMISSIONS.MACHINERY.FUEL_READ, PERMISSIONS.MACHINERY.FUEL_MANAGE] },

];
