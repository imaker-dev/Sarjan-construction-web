import {
  IconFileText,
  IconGauge,
  IconHistory,
  IconPlus,
  IconSettings,
} from "@tabler/icons-react";
import StatusBadge from "@components/ui/StatusBadge";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";

const formatCurrency = (amount, currency = "INR") => {
  if (amount === null || amount === undefined || amount === "") return null;
  const n = Number(amount);
  const formatted = Number.isNaN(n) ? String(amount) : n.toLocaleString("en-IN");
  return currency === "INR" ? `₹ ${formatted}` : `${formatted} ${currency}`;
};

function KeyValueCard({ icon: Icon, title, rows, children }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536]">
      <h3 className="mb-3 flex items-center gap-2 text-[15px] font-semibold text-slate-800 dark:text-white">
        <Icon size={17} className="text-primary-500" />
        <span>{title}</span>
      </h3>
      {children}
      {rows?.length > 0 && (
        <dl className="divide-y divide-slate-100 text-sm dark:divide-slate-700/60">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 py-2.5">
              <dt className="shrink-0 text-slate-500 dark:text-slate-400">{k}</dt>
              <dd className="min-w-0 wrap-anywhere text-right font-medium text-slate-800 tabular-nums dark:text-slate-100">
                {v}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

export default function MachineOverviewTab({
  machine: m,
  canManage,
  isDraftOrReturned,
  onOpenEvidenceTab,
  onOpenPhotoModal,
}) {
  const owned = m.owned || {};
  const rented = m.rented || {};
  const provided = m.provided || {};

  const commercialRows = [
    ["Purchase Date", (owned.purchaseDate ?? m.purchaseDate) ? formatDate(owned.purchaseDate ?? m.purchaseDate) : null],
    ["Invoice Number", owned.invoiceNumber ?? m.invoiceNumber],
    ["Purchase Amount", formatCurrency(owned.purchaseAmount ?? m.purchaseAmount, owned.purchaseCurrency ?? m.purchaseCurrency ?? "INR")],
    ["Supplier", owned.supplierName ?? m.supplier?.name],
    ["Asset Accounting Ref", owned.assetAccountingRef ?? m.assetAccountingRef],
    ["Warranty Start", (owned.warrantyStart ?? m.warrantyStart) ? formatDate(owned.warrantyStart ?? m.warrantyStart) : null],
    ["Warranty End", (owned.warrantyEnd ?? m.warrantyEnd) ? formatDate(owned.warrantyEnd ?? m.warrantyEnd) : null],
    ["Service Contact", owned.serviceContact ?? m.serviceContact],
    ["Rental Vendor", rented.rentalVendorName ?? m.rentalVendor?.name],
    ["Agreement Ref", rented.agreementReference ?? m.agreementReference],
    ["Agreement Start", (rented.agreementStart ?? m.agreementStart) ? formatDate(rented.agreementStart ?? m.agreementStart) : null],
    ["Agreement End", (rented.agreementEnd ?? m.agreementEnd) ? formatDate(rented.agreementEnd ?? m.agreementEnd) : null],
    ["Rental Rate", formatCurrency(rented.rateAmount ?? m.rateAmount, rented.rateCurrency ?? m.rateCurrency ?? "INR")],
    ["Billing Basis", (rented.billingBasis ?? m.billingBasis) ? formatText(rented.billingBasis ?? m.billingBasis) : null],
    [
      "Minimum Billing",
      (rented.minimumBillingQuantity ?? m.minimumBillingQuantity) != null
        ? `${rented.minimumBillingQuantity ?? m.minimumBillingQuantity} ${rented.minimumBillingUnit ?? m.minimumBillingUnit ?? ""}`.trim()
        : null,
    ],
    ["Overtime Terms", rented.overtimeTerms ?? m.overtimeTerms],
    ["Mobilization Charge", formatCurrency(rented.mobilizationCharge ?? m.mobilizationCharge, rented.rateCurrency ?? m.rateCurrency ?? "INR")],
    ["Demobilization Charge", formatCurrency(rented.demobilizationCharge ?? m.demobilizationCharge, rented.rateCurrency ?? m.rateCurrency ?? "INR")],
    ["Security Deposit", formatCurrency(rented.depositAmount ?? m.depositAmount, rented.rateCurrency ?? m.rateCurrency ?? "INR")],
    ["Fuel Responsibility", (rented.fuelResponsibility ?? m.fuelResponsibility) ? formatText(rented.fuelResponsibility ?? m.fuelResponsibility) : null],
    ["Operator Responsibility", (rented.operatorResponsibility ?? m.operatorResponsibility) ? formatText(rented.operatorResponsibility ?? m.operatorResponsibility) : null],
    ["Maintenance Responsibility", (rented.maintenanceResponsibility ?? m.maintenanceResponsibility) ? formatText(rented.maintenanceResponsibility ?? m.maintenanceResponsibility) : null],
    ["Transport Responsibility", (rented.transportResponsibility ?? m.transportResponsibility) ? formatText(rented.transportResponsibility ?? m.transportResponsibility) : null],
    ["Operating Limits", rented.includedOperatingLimits ?? m.includedOperatingLimits],
    ["Providing Vendor", provided.providingVendorName ?? m.providingVendor?.name],
    ["Providing Contractor", provided.providingContractorName ?? m.providingContractor?.name],
    ["Authorization Ref", provided.authorizationReference ?? m.authorizationReference],
    ["Available From", (provided.availabilityStart ?? m.availabilityStart) ? formatDate(provided.availabilityStart ?? m.availabilityStart) : null],
    ["Available Until", (provided.availabilityEnd ?? m.availabilityEnd) ? formatDate(provided.availabilityEnd ?? m.availabilityEnd) : null],
    ["Ownership Note", provided.provenanceExplanation ?? m.provenanceExplanation],
  ]
    .filter(([, val]) => val !== null && val !== undefined && val !== "")
    .map(([k, v]) => [k, String(v)]);

  const specEntries =
    m.specifications && typeof m.specifications === "object"
      ? Object.entries(m.specifications).filter(
          ([, val]) => val !== null && val !== undefined && val !== "",
        )
      : [];

  const identityRows = [
    ["Code", m.code],
    ["Ownership Type", formatText(m.ownershipType)],
    ...(m.subcategory ? [["Subcategory", formatText(m.subcategory)]] : []),
    ["Category Revision", `v${m.categoryRevision ?? m.categoryVersionPinned ?? 1}`],
    ["Manufacturer", m.manufacturer || "—"],
    ["Model", m.model || "—"],
    ["Year", m.manufacturingYear || "—"],
    ["Serial Number", m.serialNumber || "—"],
    ...(m.registrationNumber ? [["Registration No", m.registrationNumber]] : []),
    ...(m.engineNumber ? [["Engine Number", m.engineNumber]] : []),
    ...(m.chassisNumber ? [["Chassis Number", m.chassisNumber]] : []),
    ...(m.vendorEquipmentRef ? [["Vendor Equipment Ref", m.vendorEquipmentRef]] : []),
    ["Energy Type", formatText(m.energyType || "—")],
    ...(m.capacityValue ? [["Capacity", `${m.capacityValue} ${m.capacityUnit || ""}`]] : []),
    ...(m.ratedPowerValue ? [["Rated Power", `${m.ratedPowerValue} ${m.ratedPowerUnit || ""}`]] : []),
    ...specEntries.map(([k, v]) => [
      formatText(k),
      Array.isArray(v) ? v.join(", ") : typeof v === "boolean" ? (v ? "Yes" : "No") : String(v),
    ]),
  ];

  const meterRows = [
    [
      "Hour Meter",
      m.initialHourMeterReading != null && m.initialHourMeterReading !== ""
        ? `${Number(m.initialHourMeterReading).toLocaleString()} hrs`
        : "—",
    ],
    ...(m.hasOdometer
      ? [
          [
            "Odometer",
            m.initialOdometerReading != null && m.initialOdometerReading !== ""
              ? `${Number(m.initialOdometerReading).toLocaleString()} km`
              : "—",
          ],
        ]
      : []),
    ...(m.readingAt ? [["Meter Reading Date", formatDate(m.readingAt)]] : []),
    ["Tank Capacity", m.tankCapacityLitres ? `${m.tankCapacityLitres} L` : "—"],
    ...(m.plannedArrivalAt ? [["Planned Arrival", formatDate(m.plannedArrivalAt)]] : []),
    ["Received Date", m.receivedAt ? formatDate(m.receivedAt) : "—"],
    ["Receipt Source", formatText(m.receiptSource || "—")],
    ...(m.receiptReference ? [["Receipt Reference", m.receiptReference]] : []),
    ...(m.receivedByEmployee?.displayName ? [["Received By", m.receivedByEmployee.displayName]] : []),
    ...(m.project?.name ? [["Project", m.project.name]] : []),
    [
      "Initial Condition",
      m.initialCondition ? (
        <StatusBadge
          label={formatText(m.initialCondition)}
          tone={
            m.initialCondition === "NEW" || m.initialCondition === "GOOD"
              ? "emerald"
              : m.initialCondition === "FAIR"
                ? "amber"
                : "rose"
          }
          size="xs"
        />
      ) : (
        "—"
      ),
    ],
    ...(m.observedDamage ? [["Observed Damage", m.observedDamage]] : []),
    ...(m.conditionRemarks ? [["Condition Remarks", m.conditionRemarks]] : []),
    ...(m.workArea || m.zone
      ? [["Work Area / Zone", [m.workArea, m.zone].filter(Boolean).join(" • ")]]
      : []),
    ...(m.storageLocation ? [["Storage Location", m.storageLocation]] : []),
  ];

  const historyRows = [
    ["Status", formatText(m.status || "DRAFT")],
    ...(m.registerState
      ? [
          [
            "Register State",
            m.registerState === "ACTIVE_ENTRY"
              ? "Active in Fleet"
              : m.registerState === "DEACTIVATED_ENTRY"
                ? "Deactivated"
                : formatText(m.registerState),
          ],
        ]
      : []),
    ["Submission Revision", `Rev ${m.latestSubmissionRevision ?? 0}`],
    ["Record Version", `v${m.version ?? 0}`],
    ...(m.returnCount > 0 ? [["Return Count", `${m.returnCount}×`]] : []),
    ...(m.returnReason ? [["Last Return Reason", m.returnReason]] : []),
    ...(m.createdAt ? [["Created", formatDate(m.createdAt)]] : []),
    ...(m.updatedAt ? [["Last Updated", formatDate(m.updatedAt)]] : []),
  ];

  const galleryItems = m.photos?.length
    ? m.photos
    : (m.photoUrls || []).map((url, idx) => ({
        id: idx,
        url,
        isPrimary: url === m.primaryPhotoUrl,
      }));

  return (
    <div className="space-y-6">
      {(m.primaryPhotoUrl || m.photos?.length > 0) && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
              Machine Gallery ({m.photos?.length || m.photoUrls?.length || 1})
            </h3>
            <button
              type="button"
              onClick={onOpenEvidenceTab}
              className="text-xs font-semibold text-primary-600 hover:underline dark:text-primary-400"
            >
              Manage Photos &amp; Documents →
            </button>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-1">
            {galleryItems.map((p) => (
              <a
                key={p.id}
                href={p.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative shrink-0 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700"
              >
                <img
                  src={p.url}
                  alt={p.caption || m.name}
                  className="h-28 w-40 object-cover transition-transform group-hover:scale-105"
                />
                {p.isPrimary && (
                  <span className="absolute left-1.5 top-1.5 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    Primary
                  </span>
                )}
              </a>
            ))}
            {canManage && isDraftOrReturned && (
              <button
                type="button"
                onClick={onOpenPhotoModal}
                className="flex h-28 w-36 shrink-0 flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-primary-200 bg-primary-50/40 text-xs font-medium text-primary-600 hover:bg-primary-50 dark:border-primary-500/30 dark:bg-primary-500/10 dark:text-primary-300"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary-100 dark:bg-primary-500/20">
                  <IconPlus size={15} />
                </span>
                <span className="text-center leading-tight">
                  Add Photo
                  <br />
                  or Document
                </span>
              </button>
            )}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <KeyValueCard icon={IconSettings} title="Identity & Technical Specs" rows={identityRows}>
          {m.description && (
            <p className="mb-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-600 wrap-anywhere dark:bg-slate-800/50 dark:text-slate-300">
              {m.description}
            </p>
          )}
        </KeyValueCard>

        <div className="space-y-6">
          <KeyValueCard
            icon={IconGauge}
            title="Meters, Receipt & Site Placement"
            rows={meterRows}
          />

          <KeyValueCard
            icon={IconFileText}
            title="Commercial & Ownership Terms"
            rows={commercialRows}
          >
            {!commercialRows.length && (
              <div className="rounded-lg bg-amber-50 p-4 text-xs text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                Financial and ownership details are either not entered yet or restricted to authorized commercial reviewers.
              </div>
            )}
          </KeyValueCard>

          <KeyValueCard
            icon={IconHistory}
            title="Workflow & Record History"
            rows={historyRows}
          />
        </div>
      </div>
    </div>
  );
}
