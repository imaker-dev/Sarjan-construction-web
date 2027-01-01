export const MEASUREMENT_METHOD_OPTIONS = [
  { value: "DIP_ROD", label: "Dip Rod" },
  { value: "GAUGE", label: "Gauge" },
  { value: "FLOWMETER", label: "Flowmeter" },
  { value: "MANUAL_ESTIMATE", label: "Manual Estimate" },
];

export const RECEIPT_STATUS_OPTIONS = [
  { value: "ALL", label: "All Statuses" },
  { value: "DRAFT", label: "Draft" },
  { value: "POSTED", label: "Posted" },
  { value: "DISCARDED", label: "Discarded" },
];

export const RECEIPT_STATUS_TONES = {
  DRAFT: "amber",
  POSTED: "emerald",
  DISCARDED: "slate",
};

export const ALERT_STATUS_OPTIONS = [
  { value: "OPEN", label: "Open" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "ALL", label: "All" },
];

export const ALERT_STATUS_TONES = {
  OPEN: "rose",
  RESOLVED: "emerald",
};

export const LEDGER_ENTRY_TYPE_OPTIONS = [
  { value: "ALL", label: "All Entry Types" },
  { value: "OPENING_BALANCE", label: "Opening Balance" },
  { value: "RECEIPT", label: "Receipt" },
  { value: "ISSUE_MACHINE", label: "Issue to Machine" },
  { value: "RETURN_FROM_MACHINE", label: "Return from Machine" },
  { value: "SUPPLIER_RETURN", label: "Supplier Return" },
  { value: "TRANSFER_OUT", label: "Transfer Out" },
  { value: "TRANSFER_IN", label: "Transfer In" },
  { value: "ADJUSTMENT_GAIN", label: "Adjustment Gain" },
  { value: "ADJUSTMENT_LOSS", label: "Adjustment Loss" },
  { value: "REVERSAL", label: "Reversal" },
];

export const LEDGER_ENTRY_TYPE_TONES = {
  OPENING_BALANCE: "indigo",
  RECEIPT: "emerald",
  ISSUE_MACHINE: "amber",
  RETURN_FROM_MACHINE: "sky",
  SUPPLIER_RETURN: "rose",
  TRANSFER_OUT: "amber",
  TRANSFER_IN: "sky",
  ADJUSTMENT_GAIN: "emerald",
  ADJUSTMENT_LOSS: "rose",
  REVERSAL: "violet",
};

export const FUEL_ERROR_HINTS = {
  MACHINE_FUEL_VERSION_CONFLICT:
    "This record was updated by someone else. Please reload and try again.",
  MACHINE_FUEL_IDEMPOTENCY_CONFLICT:
    "Duplicate request with different values detected. Refresh and submit again.",
  MACHINE_FUEL_TRANSIENT_TX_CONFLICT:
    "Temporary database contention. Safe to retry now.",
  MACHINE_FUEL_INSUFFICIENT_STOCK:
    "Insufficient fuel stock for this operation.",
  MACHINE_FUEL_ALREADY_INITIALIZED:
    "Opening balance has already been initialized for this storage.",
  MACHINE_FUEL_RECEIPT_ALREADY_POSTED:
    "This receipt has already been posted.",
  MACHINE_FUEL_PRICE_MISMATCH:
    "Unit price × actual quantity must match total price within ±1.00 INR.",
  MACHINE_FUEL_SELF_DECISION_DENIED:
    "Separation of duties: you cannot decide a record you proposed or recorded.",
  MACHINE_FUEL_OFFLINE_SYNC_STOCK_SHORT:
    "Stock is insufficient for this offline-captured issue. Open a reconciliation case instead.",
  MACHINE_FUEL_DOCUMENT_INVALID:
    "One or more evidence documents are unavailable or outside this site's scope.",
  MACHINE_FUEL_DIRECT_ISSUE_DISABLED:
    "Direct issues are disabled in Fuel Settings. Link an approved fuel request instead.",
  MACHINE_FUEL_REQUEST_BALANCE_EXCEEDED:
    "Issued quantity exceeds the remaining approved request balance.",
  MACHINE_FUEL_DUPLICATE_DISPENSE:
    "This slip/voucher number was already used for this machine.",
  MACHINE_FUEL_TOTALIZER_MISMATCH:
    "Totalizer closing minus opening must match the dispensed quantity.",
  MACHINE_FUEL_TANK_CAPACITY_EXCEEDED:
    "Measured post-fill level exceeds the machine's tank capacity.",
  MACHINE_FUEL_METER_INVALID:
    "Meter reading cannot be lower than the previous recorded reading.",
  MACHINE_FUEL_ISSUE_ACK_STATE:
    "This issue has already been acknowledged or disputed.",
  MACHINE_FUEL_TRANSFER_OUTSTANDING:
    "Cannot close transfer while unexplained fuel remains outstanding.",
};

export const FUEL_REQUEST_STATUS_OPTIONS = [
  { value: "ALL", label: "All Statuses" },
  { value: "DRAFT", label: "Draft" },
  { value: "SUBMITTED", label: "Submitted" },
  { value: "APPROVED", label: "Approved" },
  { value: "PARTIALLY_APPROVED", label: "Partially Approved" },
  { value: "PARTIALLY_ISSUED", label: "Partially Issued" },
  { value: "FULFILLED", label: "Fulfilled" },
  { value: "REJECTED", label: "Rejected" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "CLOSED", label: "Closed" },
];

export const FUEL_REQUEST_STATUS_TONES = {
  DRAFT: "slate",
  SUBMITTED: "amber",
  APPROVED: "emerald",
  PARTIALLY_APPROVED: "sky",
  PARTIALLY_ISSUED: "cyan",
  FULFILLED: "indigo",
  REJECTED: "rose",
  CANCELLED: "slate",
  CLOSED: "slate",
};

export const FUEL_ACK_TONES = {
  PENDING: "amber",
  CONFIRMED: "emerald",
  DISPUTED: "rose",
  WAIVED: "indigo",
};

export const FUEL_TRANSFER_STATUS_TONES = {
  DRAFT: "slate",
  IN_TRANSIT: "amber",
  RECEIVED: "emerald",
  DISPUTED: "rose",
  RETURNED_TO_SOURCE: "sky",
  CLOSED: "indigo",
  CANCELLED: "slate",
};

export const FUEL_DISPUTE_STATUS_TONES = {
  OPEN: "rose",
  RESOLVED: "emerald",
};

export const FUEL_RETURN_KIND_OPTIONS = [
  { value: "MACHINE_RETURN", label: "Machine Return (Inflow)" },
  { value: "SUPPLIER_RETURN", label: "Supplier Return (Outflow)" },
];

export const FUEL_DISPUTE_RESOLUTION_OPTIONS = [
  { value: "RETURN_LINKED", label: "Linked Physical Return" },
  { value: "ADJUSTMENT_LINKED", label: "Linked Approved Adjustment" },
  { value: "REVERSAL_LINKED", label: "Linked Approved Reversal" },
  { value: "NO_STOCK_MOVEMENT", label: "No Stock Movement (Accepted)" },
];

export const FUEL_DECISION_OPTIONS = [
  { value: "APPROVE", label: "Approve Full" },
  { value: "PARTIALLY_APPROVE", label: "Partially Approve" },
  { value: "REJECT", label: "Reject" },
];

export const FUEL_ACK_OUTCOME_OPTIONS = [
  { value: "CONFIRMED", label: "Confirm Receipt" },
  { value: "DISPUTED", label: "Dispute Quantity" },
  { value: "WAIVED", label: "Waive (Witnessed Only)" },
];

export function formatLitres(value, { unit = true } = {}) {
  if (value === null || value === undefined || value === "") return "—";
  const num = Number(value);
  if (Number.isNaN(num)) return String(value);
  const formatted = num.toLocaleString("en-IN", {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });
  return unit ? `${formatted} L` : formatted;
}

export function formatFuelInr(value) {
  if (value === null || value === undefined || value === "") return "—";
  const num = Number(value);
  if (Number.isNaN(num)) return String(value);
  return `₹ ${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function newIdemKey(prefix = "fuel") {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function stripEmpty(obj) {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== "")
  );
}
