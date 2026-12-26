export const AVAILABILITY_STATE_TONES = {
  AVAILABLE: "emerald",
  RESERVED_NOW: "blue",
  HANDED_OVER: "indigo",
  IN_USE: "indigo",
  AWAITING_RETURN_CONFIRM: "amber",
  LATE_RETURN: "rose",
  SAFETY_HOLD: "rose",
  IN_GARAGE: "amber",
  NOT_READY: "amber",
  UNAVAILABLE: "slate",
};

export const AVAILABILITY_STATE_LABELS = {
  AVAILABLE: "Available",
  RESERVED_NOW: "Reserved Currently",
  HANDED_OVER: "Checked Out",
  IN_USE: "In Use on Site",
  AWAITING_RETURN_CONFIRM: "Awaiting Return Confirmation",
  LATE_RETURN: "Overdue Return",
  SAFETY_HOLD: "Safety Hold",
  IN_GARAGE: "In Workshop / Garage",
  NOT_READY: "Not Ready",
  UNAVAILABLE: "Unavailable",
};

export const TIMELINE_WINDOW_COLORS = {
  RESERVED: "bg-blue-500/80 border-blue-600 text-white",
  HANDED_OVER: "bg-indigo-500/85 border-indigo-600 text-white",
  IN_USE: "bg-violet-500/85 border-violet-600 text-white",
  HOLD: "bg-rose-500/85 border-rose-600 text-white",
  SAFETY_HOLD: "bg-rose-500/85 border-rose-600 text-white",
  MAINTENANCE: "bg-amber-500/85 border-amber-600 text-white",
  IN_GARAGE: "bg-amber-500/85 border-amber-600 text-white",
  INSPECTION: "bg-cyan-500/85 border-cyan-600 text-white",
  DEFAULT: "bg-slate-500/80 border-slate-600 text-white",
};

export const REQUEST_STATUS_TONES = {
  DRAFT: "slate",
  SUBMITTED: "blue",
  UNDER_REVIEW: "indigo",
  ON_HOLD: "amber",
  CLARIFICATION_REQUIRED: "amber",
  ALTERNATIVE_PROPOSED: "purple",
  ACCEPTED: "emerald",
  REJECTED: "rose",
  CANCELLED: "slate",
  EXPIRED: "slate",
};

export const REQUEST_STATUS_LABELS = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under Review",
  ON_HOLD: "On Hold",
  CLARIFICATION_REQUIRED: "Needs Clarification",
  ALTERNATIVE_PROPOSED: "Alternative Suggested",
  ACCEPTED: "Approved",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
};

export const ALLOCATION_STATUS_TONES = {
  RESERVED: "blue",
  HANDED_OVER: "indigo",
  IN_USE: "violet",
  COMPLETED: "emerald",
  RELEASED: "slate",
  NO_SHOW: "amber",
  CANCELLED: "slate",
};

export const ALLOCATION_STATUS_LABELS = {
  RESERVED: "Reserved",
  HANDED_OVER: "Checked Out",
  IN_USE: "In Use on Site",
  COMPLETED: "Returned & Completed",
  RELEASED: "Released Early",
  NO_SHOW: "Marked as No-Show",
  CANCELLED: "Cancelled",
};

export const BOOKING_OWNERSHIP_OPTIONS = [
  { value: "COMPANY_OWNED", label: "Company Owned" },
  { value: "RENTED", label: "Rented" },
  { value: "CLIENT_PROVIDED", label: "Client Provided" },
  { value: "SUBCONTRACTOR_PROVIDED", label: "Subcontractor Provided" },
];

export const BOOKING_CONDITION_OPTIONS = [
  { value: "NEW", label: "New" },
  { value: "GOOD", label: "Good" },
  { value: "FAIR", label: "Fair" },
  { value: "POOR", label: "Poor" },
  { value: "DAMAGED", label: "Damaged" },
];

export const REQUEST_PURPOSE_OPTIONS = [
  { value: "FOUNDATION_WORK", label: "Foundation Work" },
  { value: "EARTHWORK", label: "Earthwork" },
  { value: "MATERIAL_HANDLING", label: "Material Handling" },
  { value: "LIFTING", label: "Lifting" },
  { value: "TRANSPORT", label: "Transport" },
  { value: "CONCRETE_WORK", label: "Concrete Work" },
  { value: "MAINTENANCE_SUPPORT", label: "Maintenance Support" },
  { value: "OTHER", label: "Other" },
];

export const REQUEST_PURPOSE_LABELS = Object.fromEntries(
  REQUEST_PURPOSE_OPTIONS.map((o) => [o.value, o.label])
);

export const REQUEST_PRIORITY_OPTIONS = [
  { value: "LOW", label: "Low" },
  { value: "NORMAL", label: "Normal" },
  { value: "HIGH", label: "High" },
  { value: "URGENT", label: "Urgent" },
];

export const REQUEST_PRIORITY_TONES = {
  LOW: "slate",
  NORMAL: "blue",
  HIGH: "amber",
  URGENT: "rose",
};

export const REQUEST_STATUS_OPTIONS = [
  { value: "ALL", label: "All Statuses" },
  { value: "DRAFT", label: "Draft" },
  { value: "SUBMITTED", label: "Submitted" },
  { value: "UNDER_REVIEW", label: "Under Review" },
  { value: "ON_HOLD", label: "On Hold" },
  { value: "CLARIFICATION_REQUIRED", label: "Needs Clarification" },
  { value: "ALTERNATIVE_PROPOSED", label: "Alternative Suggested" },
  { value: "ACCEPTED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "EXPIRED", label: "Expired" },
];

export const makeBookingIdempotencyKey = (prefix = "bk") =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

/**
 * Formats an ISO date/time consistently across all booking screens:
 * e.g. "25 Dec 2026, 4:30 PM"
 */
export function formatBookingDateTime(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * Formats a start/end booking window consistently.
 */
export function formatBookingWindow(start, end) {
  if (!start) return "—";
  const s = formatBookingDateTime(start);
  if (!end) return s;
  return `${s} → ${formatBookingDateTime(end)}`;
}

/**
 * Converts a local YYYY-MM-DD date input to a UTC ISO boundary without day-drift.
 */
export function toLocalIsoBoundary(dateStr, endOfDay = false) {
  if (!dateStr) return undefined;
  const parts = String(dateStr).split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return undefined;
  const [y, m, d] = parts;
  const dt = endOfDay
    ? new Date(y, m - 1, d, 23, 59, 59, 999)
    : new Date(y, m - 1, d, 0, 0, 0, 0);
  return dt.toISOString();
}

/**
 * Formats an employee display string without empty "()" when employeeCode is absent.
 */
export function formatEmployeeLabel(emp) {
  if (!emp) return "Unknown Employee";
  const name = emp.displayName || emp.name || emp.employeeCode || "Employee";
  return emp.employeeCode && emp.employeeCode !== name
    ? `${name} (${emp.employeeCode})`
    : name;
}

const REQUESTING_DEPARTMENT_CATEGORIES = new Set(["SAFETY", "MACHINERY"]);

/**
 * Checks whether the current user belongs to an active department allowed
 * to submit machine requests (SAFETY or MACHINERY) — strictly department &
 * operation based with zero hardcoded role-name checks.
 */
export function isInRequestingDepartment(user) {
  if (!user) return false;
  const primaryCat = user.primaryDepartment?.category;
  if (primaryCat && REQUESTING_DEPARTMENT_CATEGORIES.has(String(primaryCat).toUpperCase())) {
    return true;
  }
  const depts = Array.isArray(user.departments) ? user.departments : [];
  return depts.some((d) =>
    REQUESTING_DEPARTMENT_CATEGORIES.has(String(d?.category || "").toUpperCase())
  );
}

/**
 * Strictly department + operation based check matching the business rule:
 * only members of SAFETY or MACHINERY departments holding the live
 * MACHINERY_REQUEST_CREATE operation can create machine requests.
 */
export function canCreateMachineRequest(user) {
  if (!isInRequestingDepartment(user)) return false;
  const ops = Array.isArray(user.operations) ? user.operations : [];
  return ops.includes("MACHINERY_REQUEST_CREATE");
}

/**
 * Formats an error with plain-English booking conflict context when available.
 */
export function formatBookingErrorMessage(
  err,
  fallback = "Something went wrong. Please refresh and try again."
) {
  const apiErr = err?.response?.data?.error || err?.error || err;
  const code = apiErr?.code;
  const message = apiErr?.message || err?.message || fallback;
  if (code === "MACHINE_SLOT_CONFLICT") {
    const details = apiErr?.details || {};
    const ref = details.conflictingAllocationCode
      ? ` with reservation ${details.conflictingAllocationCode}`
      : "";
    return `Schedule conflict${ref}: ${message}`;
  }
  if (code === "SELF_DECISION_DENIED") {
    return "You cannot approve or confirm a request or return you submitted yourself. Ask another team member to review it.";
  }
  return message;
}

/**
 * Checks whether the current user holds a specific live department operation.
 * Strictly operation-based with zero hardcoded PI/PD role-name checks.
 */
export function hasMachineryOperation(user, operationKey) {
  if (!user || !operationKey) return false;
  const ops = Array.isArray(user.operations) ? user.operations : [];
  return ops.includes(operationKey);
}

export const OVERSIGHT_ACTIVITY_KINDS = [
  { value: "custody", label: "Custody" },
  { value: "booking", label: "Bookings" },
  { value: "report", label: "Work Reports" },
  { value: "review", label: "Completion Review" },
  { value: "operator", label: "Operators" },
  { value: "damage", label: "Damage" },
  { value: "hold", label: "Safety Holds" },
  { value: "maintenance", label: "Maintenance" },
  { value: "adjustment", label: "Adjustments" },
  { value: "document", label: "Documents" },
  { value: "registration", label: "Registration" },
];

export const SCHEDULE_CELL_COLORS = {
  available: "bg-emerald-100/80 border-emerald-300 text-emerald-800 dark:bg-emerald-900/30 dark:border-emerald-700/60 dark:text-emerald-300",
  reserved: "bg-blue-500/85 border-blue-600 text-white",
  handed_over: "bg-indigo-500/85 border-indigo-600 text-white",
  in_use: "bg-violet-500/90 border-violet-600 text-white",
  overdue: "bg-rose-600 border-rose-700 text-white",
  awaiting_return_confirmation: "bg-amber-500/90 border-amber-600 text-white",
  awaiting_requester_review: "bg-amber-400/90 border-amber-500 text-slate-900",
  safety_hold: "bg-rose-500/85 border-rose-600 text-white",
  garage: "bg-orange-500/85 border-orange-600 text-white",
  maintenance: "bg-amber-600/85 border-amber-700 text-white",
  not_ready: "bg-slate-400/85 border-slate-500 text-white",
  unavailable: "bg-slate-200 border-slate-300 text-slate-500 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-400",
};

export const SCHEDULE_CELL_LABELS = {
  available: "Available",
  reserved: "Reserved",
  handed_over: "Checked Out",
  in_use: "In Use",
  overdue: "Overdue Return",
  awaiting_return_confirmation: "Confirm Return",
  awaiting_requester_review: "Pending Review",
  safety_hold: "Safety Hold",
  garage: "In Workshop",
  maintenance: "Maintenance",
  not_ready: "Not Ready",
  unavailable: "Unavailable",
};
