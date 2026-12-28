export const MACHINE_STATUS_TONES = {
  DRAFT: "slate",
  SUBMITTED: "indigo",
  UNDER_REVIEW: "amber",
  RETURNED: "rose",
  REGISTERED: "emerald",
  CANCELLED: "slate",
};

export const REGISTER_STATE_TONES = {
  ACTIVE_ENTRY: "emerald",
  DEACTIVATED_ENTRY: "rose",
};

export const CATEGORY_STATUS_TONES = {
  DRAFT: "slate",
  PUBLISHED: "emerald",
  ARCHIVED: "amber",
};

export const PROVIDER_ROLE_OPTIONS = [
  { value: "SUPPLIER", label: "Supplier" },
  { value: "RENTAL_VENDOR", label: "Rental Vendor" },
  { value: "CLIENT", label: "Client" },
  { value: "OTHER_PROVIDER", label: "Other Provider" },
];

export const OWNERSHIP_TYPE_OPTIONS = [
  { value: "COMPANY_OWNED", label: "Company Owned" },
  { value: "RENTED", label: "Rented" },
  { value: "CLIENT_PROVIDED", label: "Client Provided" },
  { value: "SUBCONTRACTOR_PROVIDED", label: "Subcontractor Provided" },
];

export const RECEIPT_SOURCE_OPTIONS = [
  { value: "PURCHASE", label: "Purchase" },
  { value: "RENTAL_START", label: "Rental Start" },
  { value: "CLIENT_HANDOVER", label: "Client Handover" },
  { value: "TRANSFER_IN", label: "Transfer In" },
  { value: "EXISTING_ASSET", label: "Existing / Previously Owned Asset" },
  { value: "OTHER", label: "Other" },
];

export const ENERGY_TYPE_OPTIONS = [
  { value: "DIESEL", label: "Diesel" },
  { value: "ELECTRIC", label: "Electric" },
  { value: "PETROL", label: "Petrol" },
  { value: "CNG", label: "CNG" },
  { value: "HYBRID", label: "Hybrid" },
  { value: "MANUAL", label: "Manual" },
  { value: "NONE", label: "None" },
  { value: "OTHER", label: "Other" },
];

export const CONDITION_OPTIONS = [
  { value: "NEW", label: "New" },
  { value: "GOOD", label: "Good" },
  { value: "FAIR", label: "Fair" },
  { value: "POOR", label: "Poor" },
  { value: "DAMAGED", label: "Damaged" },
];

export const BILLING_BASIS_OPTIONS = [
  { value: "HOURLY", label: "Hourly" },
  { value: "DAILY", label: "Daily" },
  { value: "WEEKLY", label: "Weekly" },
  { value: "MONTHLY", label: "Monthly" },
  { value: "PER_KM", label: "Per KM" },
  { value: "PER_TRIP", label: "Per Trip" },
  { value: "LUMPSUM", label: "Lump Sum" },
];

export const RESPONSIBILITY_OPTIONS = [
  { value: "OWNER", label: "Company (Owner)" },
  { value: "VENDOR", label: "Vendor / Provider" },
  { value: "SHARED", label: "Shared" },
  { value: "NA", label: "Not Applicable" },
];

/** Energy types that use a liquid fuel tank (`tankCapacityLitres`). */
export const FUEL_TANK_ENERGY_TYPES = ["DIESEL", "PETROL", "HYBRID"];

/** Energy types without a combustion engine (`engineNumber` not applicable). */
export const NON_ENGINE_ENERGY_TYPES = ["ELECTRIC", "MANUAL", "NONE"];

/**
 * Fallback defaults for starter categories whose backend `descriptor.applicability`
 * is empty (`{}`). Explicit `category.descriptor.applicability` always takes priority.
 */
export const CATEGORY_DEFAULTS_BY_KEY = {
  "small-power-tools": {
    energyType: "ELECTRIC",
    hasFuelTank: false,
    hasHourMeter: false,
    hasOdometer: false,
  },
  "welding-cutting": {
    energyType: "ELECTRIC",
    hasFuelTank: false,
    hasHourMeter: false,
    hasOdometer: false,
  },
  "rebar-fabrication": {
    energyType: "ELECTRIC",
    hasFuelTank: false,
    hasHourMeter: false,
    hasOdometer: false,
  },
  "concrete-finishing": {
    energyType: "ELECTRIC",
    hasFuelTank: false,
    hasHourMeter: false,
    hasOdometer: false,
  },
  "lifting-accessory": {
    energyType: "NONE",
    hasFuelTank: false,
    hasHourMeter: false,
    hasOdometer: false,
  },
  "transport-haulage": {
    energyType: "DIESEL",
    hasFuelTank: true,
    hasHourMeter: false,
    hasOdometer: true,
  },
  "tanker-service": {
    energyType: "DIESEL",
    hasFuelTank: true,
    hasHourMeter: false,
    hasOdometer: true,
  },
  earthmoving: {
    energyType: "DIESEL",
    hasFuelTank: true,
    hasHourMeter: true,
    hasOdometer: false,
  },
  excavator: {
    energyType: "DIESEL",
    hasFuelTank: true,
    hasHourMeter: true,
    hasOdometer: false,
  },
  "grading-compaction": {
    energyType: "DIESEL",
    hasFuelTank: true,
    hasHourMeter: true,
    hasOdometer: false,
  },
  "mobile-lifting": {
    energyType: "DIESEL",
    hasFuelTank: true,
    hasHourMeter: true,
    hasOdometer: false,
  },
  "tower-crane": {
    energyType: "DIESEL",
    hasFuelTank: true,
    hasHourMeter: true,
    hasOdometer: false,
  },
  "material-handling": {
    energyType: "DIESEL",
    hasFuelTank: true,
    hasHourMeter: true,
    hasOdometer: false,
  },
  "crushing-screening": {
    energyType: "DIESEL",
    hasFuelTank: true,
    hasHourMeter: true,
    hasOdometer: false,
  },
  "compressor-pneumatic": {
    energyType: "DIESEL",
    hasFuelTank: true,
    hasHourMeter: true,
    hasOdometer: false,
  },
  "power-generation": {
    energyType: "DIESEL",
    hasFuelTank: true,
    hasHourMeter: true,
    hasOdometer: false,
  },
  "piling-drilling": {
    energyType: "DIESEL",
    hasFuelTank: true,
    hasHourMeter: true,
    hasOdometer: false,
  },
  roadwork: {
    energyType: "DIESEL",
    hasFuelTank: true,
    hasHourMeter: true,
    hasOdometer: false,
  },
};

const FALLBACK_APPLICABILITY = {
  energyType: "DIESEL",
  hasFuelTank: true,
  hasHourMeter: true,
  hasOdometer: false,
};

/**
 * Resolves effective applicability flags & default energyType for a machinery category.
 * Always prioritizes explicit backend `descriptor.applicability` over key-based fallbacks.
 */
export function resolveCategoryApplicability(category) {
  const key = category?.key ? String(category.key).toLowerCase() : "";
  const byKey = CATEGORY_DEFAULTS_BY_KEY[key] || FALLBACK_APPLICABILITY;
  const raw = category?.descriptor?.applicability;
  if (!raw || typeof raw !== "object" || Object.keys(raw).length === 0) {
    return { ...byKey, source: CATEGORY_DEFAULTS_BY_KEY[key] ? "preset" : "fallback" };
  }
  return {
    energyType: raw.energyType || byKey.energyType,
    hasFuelTank: raw.hasFuelTank ?? raw.tank ?? byKey.hasFuelTank,
    hasHourMeter: raw.hasHourMeter ?? raw.hourMeter ?? byKey.hasHourMeter,
    hasOdometer: raw.hasOdometer ?? raw.odometer ?? byKey.hasOdometer,
    source: "descriptor",
  };
}
