import { PERMISSIONS } from "@constants/permissions";
import { ROUTES } from "@constants/routes";

export const MACHINERY_HUBS = {
  fleet: {
    title: "Machines & Team",
    breadcrumbs: [{ label: "Machinery" }, { label: "Machines & Team" }],
    tabs: [
      {
        label: "Machines",
        to: ROUTES.MACHINERY.ROOT,
        permissions: [PERMISSIONS.MACHINERY.MACHINE_READ],
      },
      {
        label: "Providers",
        to: ROUTES.MACHINERY.PROVIDERS,
        permissions: [
          PERMISSIONS.MACHINERY.PROVIDER_READ,
          PERMISSIONS.MACHINERY.PROVIDER_MANAGE,
        ],
      },
      {
        label: "Operators",
        to: ROUTES.MACHINERY.OPERATORS,
        permissions: [
          PERMISSIONS.MACHINERY.REQUEST_PORTAL,
          PERMISSIONS.MACHINERY.MACHINE_READ,
        ],
      },
    ],
  },
  booking: {
    title: "Booking & Custody",
    breadcrumbs: [{ label: "Machinery" }, { label: "Booking & Custody" }],
    tabs: [
      {
        label: "Availability",
        to: ROUTES.MACHINERY.AVAILABILITY,
        permissions: [
          PERMISSIONS.MACHINERY.REQUEST_PORTAL,
          PERMISSIONS.MACHINERY.MACHINE_READ,
        ],
      },
      {
        label: "7-Day Schedule",
        to: ROUTES.MACHINERY.SCHEDULE_WEEK,
        permissions: [
          PERMISSIONS.MACHINERY.REQUEST_PORTAL,
          PERMISSIONS.MACHINERY.MACHINE_READ,
        ],
      },
      {
        label: "Requests",
        to: ROUTES.MACHINERY.REQUESTS,
        permissions: [
          PERMISSIONS.MACHINERY.REQUEST_PORTAL,
          PERMISSIONS.MACHINERY.MACHINE_READ,
        ],
      },
      {
        label: "Bookings",
        to: ROUTES.MACHINERY.ALLOCATIONS,
        permissions: [
          PERMISSIONS.MACHINERY.REQUEST_PORTAL,
          PERMISSIONS.MACHINERY.MACHINE_READ,
        ],
      },
      {
        label: "Fleet Oversight",
        to: ROUTES.MACHINERY.OVERSIGHT,
        permissions: [
          PERMISSIONS.MACHINERY.REQUEST_PORTAL,
          PERMISSIONS.MACHINERY.MACHINE_READ,
        ],
      },
      {
        label: "Booking Settings",
        to: ROUTES.MACHINERY.BOOKING_SETTINGS,
        permissions: [PERMISSIONS.MACHINERY.REQUEST_PORTAL],
      },
    ],
  },
  health: {
    title: "Health & Setup",
    breadcrumbs: [{ label: "Machinery" }, { label: "Health & Setup" }],
    tabs: [
      {
        label: "Inspections",
        to: ROUTES.MACHINERY.INSPECTIONS,
        permissions: [
          PERMISSIONS.MACHINERY.MACHINE_READ,
          PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE,
        ],
      },
      {
        label: "Health Checklists",
        to: ROUTES.MACHINERY.HEALTH,
        permissions: [
          PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE,
          PERMISSIONS.MACHINERY.MACHINE_READ,
        ],
      },
      {
        label: "Competency",
        to: ROUTES.MACHINERY.COMPETENCY_CLEARANCE,
        permissions: [
          PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE,
          PERMISSIONS.MACHINERY.MACHINE_READ,
        ],
      },
      {
        label: "Categories & Docs",
        to: ROUTES.MACHINERY.CATEGORIES,
        permissions: [
          PERMISSIONS.MACHINERY.CATEGORY_READ,
          PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE,
        ],
      },
    ],
  },
  fuel: {
    title: "Fuel & Diesel",
    breadcrumbs: [{ label: "Machinery" }, { label: "Fuel & Diesel" }],
    tabs: [
      {
        label: "Storages",
        to: ROUTES.MACHINERY.FUEL_STORAGES,
        permissions: [
          PERMISSIONS.MACHINERY.FUEL_READ,
          PERMISSIONS.MACHINERY.FUEL_MANAGE,
        ],
      },
      {
        label: "Receipts & Transfers",
        to: ROUTES.MACHINERY.FUEL_RECEIPTS_TRANSFERS,
        permissions: [
          PERMISSIONS.MACHINERY.FUEL_READ,
          PERMISSIONS.MACHINERY.FUEL_MANAGE,
        ],
      },
      {
        label: "Requests & Dispense",
        to: ROUTES.MACHINERY.FUEL_REQUESTS_DISPENSE,
        permissions: [
          PERMISSIONS.MACHINERY.FUEL_READ,
          PERMISSIONS.MACHINERY.FUEL_MANAGE,
        ],
      },
      {
        label: "Consumption",
        to: ROUTES.MACHINERY.FUEL_CONSUMPTION,
        permissions: [
          PERMISSIONS.MACHINERY.FUEL_READ,
          PERMISSIONS.MACHINERY.FUEL_MANAGE,
        ],
      },
      {
        label: "Alerts & Recon",
        to: ROUTES.MACHINERY.FUEL_RECONCILIATION,
        permissions: [
          PERMISSIONS.MACHINERY.FUEL_READ,
          PERMISSIONS.MACHINERY.FUEL_MANAGE,
        ],
      },
      {
        label: "Settings",
        to: ROUTES.MACHINERY.FUEL_SETTINGS,
        permissions: [
          PERMISSIONS.MACHINERY.FUEL_READ,
          PERMISSIONS.MACHINERY.FUEL_MANAGE,
        ],
      },
    ],
  },
};
