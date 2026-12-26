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
