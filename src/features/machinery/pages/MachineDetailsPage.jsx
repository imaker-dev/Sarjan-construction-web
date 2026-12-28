import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  IconBuilding,
  IconCalendarEvent,
  IconCheck,
  IconEdit,
  IconFileText,
  IconGauge,
  IconHeartbeat,
  IconHistory,
  IconMapPin,
  IconPhoto,
  IconPlus,
  IconPower,
  IconQrcode,
  IconRefresh,
  IconRotateClockwise,
  IconSend,
  IconSettings,
  IconShieldLock,
  IconStar,
  IconTag,
  IconTool,
  IconTractor,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import { toast } from "sonner";
import Breadcrumbs from "@components/ui/Breadcrumbs";
import StatusBadge from "@components/ui/StatusBadge";
import EntityLink from "@components/ui/EntityLink";
import ModalBasic from "@components/ui/ModalBasic";
import DragDropUploader from "@components/fields/DragDropUploader";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import MachineQrPrintModal from "../components/MachineQrPrintModal";
import MachineryActionConfirmModal from "../components/MachineryActionConfirmModal";
import MachineHealthPreviewTab from "../health/MachineHealthPreviewTab";
import MachineInspectionsHoldsTab from "../components/MachineInspectionsHoldsTab";
import MachineMaintenanceClearanceTab from "../components/MachineMaintenanceClearanceTab";
import MachineAvailabilityScheduleTab from "../booking/components/MachineAvailabilityScheduleTab";
import MachineFuelTab from "../fuel/components/MachineFuelTab";
import {
  getMachineDetails,
  listMachineEvents,
  listMachineSubmissions,
  listMachineryDocumentTypes,
  performMachineAction,
} from "@store/slices/machinery.slice";
import machineryApi from "@store/api/machinery.api";
import siteApi from "@store/api/site.api";
import useAccess from "@hooks/useAccess";
import { PERMISSIONS } from "@constants/permissions";
import { ROUTES } from "@constants/routes";
import { MACHINE_STATUS_TONES, REGISTER_STATE_TONES } from "../machinery.constants";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";
import { extractApiError } from "@utils/error.handlers";

const ACTION_MODAL_TITLES = {
  cancel: "Cancel Machine Draft",
  return: "Return Submission for Changes",
  accept: "Accept & Register Machine",
  deactivate: "Deactivate Machine",
  activate: "Reactivate Machine",
  rejectDoc: "Reject Document",
  revokeQr: "Revoke QR Card",
};

const EMPTY_DOC_MODAL = {
  open: false,
  files: [],
  documentTypeId: "",
  documentNumber: "",
  issuingAuthority: "",
  issueDate: "",
  expiryDate: "",
  remarks: "",
};

export default function MachineDetailsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const machineId = searchParams.get("machineId");
  const { can } = useAccess();

  const canManage = can({ permissions: [PERMISSIONS.MACHINERY.MACHINE_MANAGE] });
  const canReview = can({ permissions: [PERMISSIONS.MACHINERY.MACHINE_REVIEW] });
  const [photoDeleteTarget, setPhotoDeleteTarget] = useState(null);

  const {
    machineDetails: m,
    isLoadingMachineDetails,
    submissions,
    events,
    documentTypes,
    isMutating,
  } = useSelector((state) => state.machinery);

  const [tab, setTab] = useState("overview");
  const [actionModal, setActionModal] = useState({ type: null, text: "", targetId: null });
  const [qrPrintModal, setQrPrintModal] = useState({ open: false, data: null });
  const [photoModal, setPhotoModal] = useState({ open: false, files: [], caption: "" });
  const [docModal, setDocModal] = useState({
    open: false,
    files: [],
    documentTypeId: "",
    documentNumber: "",
    issuingAuthority: "",
    issueDate: "",
    expiryDate: "",
    remarks: "",
  });
  const [uploadingEvidence, setUploadingEvidence] = useState(false);

  const loadAll = useCallback(() => {
    if (!machineId) return;
    dispatch(getMachineDetails(machineId));
    dispatch(listMachineSubmissions(machineId));
    dispatch(listMachineEvents(machineId));
    dispatch(listMachineryDocumentTypes());
  }, [dispatch, machineId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (isLoadingMachineDetails && !m) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-500 border-t-transparent" />
      </div>
    );
  }

  if (!m) {
    return (
      <div className="p-8 text-center text-sm text-slate-500">
        Machine not found or outside your access scope.
      </div>
    );
  }

  const runAction = async (fn, payload, successMessage) => {
    try {
      await dispatch(performMachineAction({ fn, payload, successMessage })).unwrap();
      setActionModal({ type: null, text: "", targetId: null });
      loadAll();
    } catch {
      // handled in slice
    }
  };

  const handleOpenQrPrint = async () => {
    try {
      const res = await machineryApi.getQrPrintApi(m.id);
      setQrPrintModal({ open: true, data: res.data });
    } catch (err) {
      toast.error(extractApiError(err, "Failed to load QR print data"));
    }
  };

  const handleUploadPhoto = async (e) => {
    e.preventDefault();
    if (!photoModal.files.length || !m.siteId) return;
    setUploadingEvidence(true);
    try {
      const formData = new FormData();
      formData.append("file", photoModal.files[0]);
      formData.append("documentType", "SITE_PHOTO");
      formData.append("title", photoModal.caption.trim() || photoModal.files[0].name);
      const upRes = await siteApi.uploadSiteDocumentApi({ id: m.siteId, formData });
      const documentId = upRes.data?.documentId || upRes.data?.id;

      await machineryApi.attachPhotoApi({
        id: m.id,
        values: {
          documentId,
          caption: photoModal.caption.trim() || undefined,
          sortOrder: m.photos?.length || 0,
        },
      });
      toast.success("Photo uploaded & attached");
      setPhotoModal({ open: false, files: [], caption: "" });
      loadAll();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to upload photo"));
    } finally {
      setUploadingEvidence(false);
    }
  };

  const handleUploadDocument = async (e) => {
    e.preventDefault();
    if (!docModal.files.length || !docModal.documentTypeId || !m.siteId) return;
    setUploadingEvidence(true);
    try {
      const formData = new FormData();
      formData.append("file", docModal.files[0]);
      formData.append("documentType", "OTHER");
      formData.append("title", docModal.documentNumber.trim() || docModal.files[0].name);
      const upRes = await siteApi.uploadSiteDocumentApi({ id: m.siteId, formData });
      const documentId = upRes.data?.documentId || upRes.data?.id;

      await machineryApi.attachDocumentApi({
        id: m.id,
        values: {
          documentId,
          documentTypeId: docModal.documentTypeId,
          ...(docModal.documentNumber.trim()
            ? { documentNumber: docModal.documentNumber.trim() }
            : {}),
          ...(docModal.issuingAuthority.trim()
            ? { issuingAuthority: docModal.issuingAuthority.trim() }
            : {}),
          ...(docModal.issueDate ? { issueDate: docModal.issueDate } : {}),
          ...(docModal.expiryDate ? { expiryDate: docModal.expiryDate } : {}),
          ...(docModal.remarks.trim() ? { remarks: docModal.remarks.trim() } : {}),
        },
      });
      toast.success("Document uploaded & attached");
      setDocModal({
        open: false,
        files: [],
        documentTypeId: "",
        documentNumber: "",
        issuingAuthority: "",
        issueDate: "",
        expiryDate: "",
        remarks: "",
      });
      loadAll();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to attach document"));
    } finally {
      setUploadingEvidence(false);
    }
  };

  const handleModalSubmit = (e) => {
    e.preventDefault();
    const t = actionModal.type;
    if (t === "return") {
      runAction(
        machineryApi.returnMachineApi,
        { id: m.id, expectedVersion: m.version, returnReason: actionModal.text.trim() },
        "Machine submission returned for corrections"
      );
    } else if (t === "accept") {
      runAction(
        machineryApi.acceptMachineApi,
        { id: m.id, expectedVersion: m.version, reviewNotes: actionModal.text.trim() || undefined },
        "Machine accepted & registered"
      );
    } else if (t === "cancel") {
      runAction(
        machineryApi.cancelMachineApi,
        { id: m.id, expectedVersion: m.version, reason: actionModal.text.trim() },
        "Machine draft cancelled"
      );
    } else if (t === "deactivate" || t === "activate") {
      runAction(
        machineryApi.updateRegisterStateApi,
        {
          id: m.id,
          expectedVersion: m.version,
          registerState: t === "deactivate" ? "DEACTIVATED_ENTRY" : "ACTIVE_ENTRY",
          reason: actionModal.text.trim(),
        },
        `Register entry ${t === "deactivate" ? "deactivated" : "activated"}`
      );
    } else if (t === "rejectDoc") {
      runAction(
        machineryApi.rejectDocumentApi,
        {
          id: m.id,
          docId: actionModal.targetId,
          expectedVersion: actionModal.docVersion ?? 0,
          rejectionReason: actionModal.text.trim(),
        },
        "Document rejected"
      );
    } else if (t === "reissueQr") {
      runAction(
        machineryApi.reissueQrApi,
        { id: m.id, reason: actionModal.text.trim() },
        "QR card reissued"
      );
    } else if (t === "revokeQr") {
      runAction(
        machineryApi.revokeQrApi,
        { id: m.id, reason: actionModal.text.trim() },
        "QR card revoked"
      );
    }
  };

  const tabs = [
    { key: "overview", label: "Overview & Ownership", icon: IconShieldLock },
    { key: "evidence", label: `Photos & Docs (${(m.photos?.length || 0) + (m.documents?.length || 0)})`, icon: IconPhoto },
    { key: "qr", label: "QR Identification", icon: IconQrcode },
    { key: "health", label: "Health & Compliance", icon: IconHeartbeat },
    { key: "inspections", label: "Inspections & Holds", icon: IconCheck },
    { key: "clearance", label: "Maintenance & Clearance", icon: IconTool },
    { key: "schedule", label: "Availability & Schedule", icon: IconCalendarEvent },
    { key: "fuel", label: "Fuel & Diesel", icon: IconGauge },
    { key: "history", label: "Submissions & Events", icon: IconHistory },
  ];

  const isDraftOrReturned = m.status === "DRAFT" || m.status === "RETURNED";

  const primaryPhoto =
    m.primaryPhotoUrl || m.photos?.find((p) => p.isPrimary)?.url || m.photos?.[0]?.url || null;

  return (
    <div className="space-y-5 pb-12">
      <Breadcrumbs
        items={[
          { label: "Machinery", to: "/machinery" },
          ...(m.categoryId
            ? [
                {
                  label: m.category?.name || "Equipment Category",
                  to: `/machinery/setup/categories/${m.categoryId}`,
                },
              ]
            : []),
          { label: m.code || m.name || "Details" },
        ]}
      />

      {/* Hero Header Card */}
      <section className="overflow-hidden rounded-2xl border border-indigo-100 bg-gradient-to-r from-indigo-50/80 via-white to-violet-50/70 dark:border-slate-700/60 dark:from-[#1E273B] dark:via-[#1C2536] dark:to-[#221F3B]">
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center min-w-0">
            {primaryPhoto ? (
              <img
                src={primaryPhoto}
                alt={m.name}
                className="h-24 w-36 shrink-0 rounded-xl border border-slate-200 bg-white object-cover dark:border-slate-700"
              />
            ) : (
              <div className="flex h-24 w-36 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-700 dark:bg-slate-800">
                <IconTractor size={34} />
              </div>
            )}

            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900 dark:text-white truncate">
                  {m.name}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {m.code && (
                  <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                    {m.code}
                  </span>
                )}
                <StatusBadge
                  label={formatText(m.status || "DRAFT")}
                  tone={MACHINE_STATUS_TONES[m.status] || "slate"}
                  size="sm"
                />
                {m.registerState && (
                  <StatusBadge
                    label={
                      m.registerState === "ACTIVE_ENTRY"
                        ? "Active in Fleet"
                        : m.registerState === "DEACTIVATED_ENTRY"
                        ? "Deactivated"
                        : formatText(m.registerState)
                    }
                    tone={REGISTER_STATE_TONES[m.registerState] || "slate"}
                    size="sm"
                  />
                )}
              </div>

              {(m.manufacturer || m.model || m.manufacturingYear) && (
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {[
                    [m.manufacturer, m.model].filter(Boolean).join(" "),
                    m.manufacturingYear ? `Year: ${m.manufacturingYear}` : null,
                    m.project?.name ? `Project: ${m.project.name}` : null,
                  ]
                    .filter(Boolean)
                    .join(" • ")}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canManage && isDraftOrReturned && (
              <>
                <button
                  type="button"
                  onClick={() => navigate(`${ROUTES.MACHINERY.EDIT}?machineId=${m.id}`)}
                  className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
                >
                  <IconEdit size={14} />
                  <span>Edit Machine</span>
                </button>
                {m.status === "DRAFT" && (
                  <button
                    type="button"
                    onClick={() =>
                      runAction(
                        machineryApi.repinCategoryApi,
                        { id: m.id, expectedVersion: m.version },
                        "Category version re-pinned"
                      )
                    }
                    disabled={isMutating}
                    className="btn btn-outline btn-sm inline-flex items-center gap-1.5 bg-white dark:bg-[#1C2536]"
                  >
                    <IconRefresh size={14} />
                    <span>Sync Rules</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    runAction(
                      m.status === "RETURNED"
                        ? machineryApi.resubmitMachineApi
                        : machineryApi.submitMachineApi,
                      { id: m.id, expectedVersion: m.version },
                      "Machine submitted for review"
                    )
                  }
                  disabled={isMutating}
                  className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
                >
                  <IconSend size={14} />
                  <span>{m.status === "RETURNED" ? "Resubmit" : "Submit"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActionModal({ type: "cancel", text: "" })}
                  className="btn btn-outline btn-sm bg-white text-rose-500 border-rose-200 hover:bg-rose-50 dark:bg-[#1C2536]"
                >
                  Cancel Draft
                </button>
              </>
            )}

            {canReview && m.status === "SUBMITTED" && (
              <button
                type="button"
                onClick={() =>
                  runAction(
                    machineryApi.reviewStartApi,
                    { id: m.id, expectedVersion: m.version },
                    "Review started"
                  )
                }
                disabled={isMutating}
                className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
              >
                <IconHeartbeat size={14} />
                <span>Start Review</span>
              </button>
            )}

            {canReview && (m.status === "SUBMITTED" || m.status === "UNDER_REVIEW") && (
              <>
                <button
                  type="button"
                  onClick={() => setActionModal({ type: "return", text: "" })}
                  className="btn btn-outline btn-sm bg-white text-amber-600 border-amber-200 hover:bg-amber-50 dark:bg-[#1C2536]"
                >
                  Return
                </button>
                <button
                  type="button"
                  onClick={() => setActionModal({ type: "accept", text: "" })}
                  className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
                >
                  <IconCheck size={14} />
                  <span>Accept & Register</span>
                </button>
              </>
            )}

            {canManage && m.status === "REGISTERED" && (
              <button
                type="button"
                onClick={() =>
                  setActionModal({
                    type: m.registerState === "ACTIVE_ENTRY" ? "deactivate" : "activate",
                    text: "",
                  })
                }
                className="btn btn-outline btn-sm bg-white inline-flex items-center gap-1.5 dark:bg-[#1C2536]"
              >
                <IconPower size={14} />
                <span>
                  {m.registerState === "ACTIVE_ENTRY" ? "Deactivate Machine" : "Reactivate Machine"}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* 4-Column Metadata Strip */}
        <div className="grid grid-cols-1 divide-y divide-slate-200/70 border-t border-slate-200/70 bg-white/60 sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0 dark:divide-slate-700/60 dark:border-slate-700/60 dark:bg-[#1C2536]/60">
          <div className="flex items-center gap-2.5 px-4 py-3 text-xs">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              <IconShieldLock size={15} />
            </span>
            <div className="min-w-0">
              <span className="block text-[10px] text-slate-400">Ownership</span>
              <span className="block truncate font-semibold text-slate-800 dark:text-slate-100">
                {formatText(m.ownershipType || "COMPANY_OWNED")}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 px-4 py-3 text-xs">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400">
              <IconMapPin size={15} />
            </span>
            <div className="min-w-0">
              <span className="block text-[10px] text-slate-400">Site</span>
              {m.siteId ? (
                <EntityLink type="site" id={m.siteId} className="block truncate font-semibold">
                  {m.site?.name || "Assigned Site"}
                </EntityLink>
              ) : (
                <span className="font-semibold text-slate-500">—</span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 px-4 py-3 text-xs">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400">
              <IconBuilding size={15} />
            </span>
            <div className="min-w-0">
              <span className="block text-[10px] text-slate-400">Department</span>
              {m.departmentId ? (
                <EntityLink type="department" id={m.departmentId} className="block truncate font-semibold">
                  {m.department?.name || "Machinery Department"}
                </EntityLink>
              ) : (
                <span className="font-semibold text-slate-500">—</span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 px-4 py-3 text-xs">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <IconTag size={15} />
            </span>
            <div className="min-w-0">
              <span className="block text-[10px] text-slate-400">Category</span>
              {m.categoryId ? (
                <EntityLink
                  type="machineryCategory"
                  id={m.categoryId}
                  className="block truncate font-semibold"
                >
                  {m.category?.name || "Equipment Category"}
                </EntityLink>
              ) : (
                <span className="font-semibold text-slate-500">—</span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Underline Tab Bar */}
      <div
        role="tablist"
        aria-label="Machine details sections"
        className="flex max-w-full items-center gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-700/60"
      >
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.key)}
              className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                active
                  ? "border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400"
                  : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <Icon size={15} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === "overview" && (() => {
        const formatCurrency = (amount, currency = "INR") => {
          if (amount === null || amount === undefined || amount === "") return null;
          const n = Number(amount);
          const formatted = Number.isNaN(n) ? String(amount) : n.toLocaleString("en-IN");
          return currency === "INR" ? `₹ ${formatted}` : `${formatted} ${currency}`;
        };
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
        ].filter(([, val]) => val !== null && val !== undefined && val !== "");

        const specEntries =
          m.specifications && typeof m.specifications === "object"
            ? Object.entries(m.specifications).filter(
                ([, val]) => val !== null && val !== undefined && val !== ""
              )
            : [];

        return (
          <div className="space-y-6">
            {(m.primaryPhotoUrl || m.photos?.length > 0) && (
              <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536]">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                    Machine Gallery ({m.photos?.length || m.photoUrls?.length || 1})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setTab("evidence")}
                    className="text-xs font-semibold text-primary-600 hover:underline dark:text-primary-400"
                  >
                    Manage Photos & Documents →
                  </button>
                </div>
                <div className="flex gap-3 overflow-x-auto pb-1">
                  {(m.photos?.length ? m.photos : (m.photoUrls || []).map((url, idx) => ({ id: idx, url, isPrimary: url === m.primaryPhotoUrl }))).map((p) => (
                    <a
                      key={p.id}
                      href={p.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="relative shrink-0 group rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700"
                    >
                      <img
                        src={p.url}
                        alt={p.caption || m.name}
                        className="h-28 w-40 object-cover transition-transform group-hover:scale-105"
                      />
                      {p.isPrimary && (
                        <span className="absolute top-1.5 left-1.5 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                          Primary
                        </span>
                      )}
                    </a>
                  ))}
                  {canManage && isDraftOrReturned && (
                    <button
                      type="button"
                      onClick={() => setPhotoModal({ open: true, files: [], caption: "" })}
                      className="flex h-28 w-36 shrink-0 flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-indigo-200 bg-indigo-50/40 text-xs font-medium text-indigo-600 hover:bg-indigo-50 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300"
                    >
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 dark:bg-indigo-500/20">
                        <IconPlus size={15} />
                      </span>
                      <span className="text-center leading-tight">Add Photo<br />or Document</span>
                    </button>
                  )}
                </div>
              </section>
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536]">
                <h3 className="flex items-center gap-2 text-[15px] font-semibold text-slate-800 dark:text-white mb-3">
                  <IconSettings size={17} className="text-indigo-500" />
                  <span>Identity & Technical Specs</span>
                </h3>
                {m.description && (
                  <p className="mb-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
                    {m.description}
                  </p>
                )}
                <dl className="divide-y divide-slate-100 dark:divide-slate-700/60 text-sm">
                  {[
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
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between py-2.5 gap-4">
                      <dt className="text-slate-500 dark:text-slate-400">{k}</dt>
                      <dd className="font-medium text-right text-slate-800 dark:text-slate-100 tabular-nums">
                        {v}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>

              <div className="space-y-6">
                <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536]">
                  <h3 className="flex items-center gap-2 text-[15px] font-semibold text-slate-800 dark:text-white mb-3">
                    <IconGauge size={17} className="text-indigo-500" />
                    <span>Meters, Receipt & Site Placement</span>
                  </h3>
                  <dl className="divide-y divide-slate-100 dark:divide-slate-700/60 text-sm">
                    {[
                      ["Hour Meter", m.initialHourMeterReading != null && m.initialHourMeterReading !== "" ? `${Number(m.initialHourMeterReading).toLocaleString()} hrs` : "—"],
                      ...(m.hasOdometer ? [["Odometer", m.initialOdometerReading != null && m.initialOdometerReading !== "" ? `${Number(m.initialOdometerReading).toLocaleString()} km` : "—"]] : []),
                      ...(m.readingAt ? [["Meter Reading Date", formatDate(m.readingAt)]] : []),
                      ["Tank Capacity", m.tankCapacityLitres ? `${m.tankCapacityLitres} L` : "—"],
                      ...(m.plannedArrivalAt ? [["Planned Arrival", formatDate(m.plannedArrivalAt)]] : []),
                      ["Received Date", m.receivedAt ? formatDate(m.receivedAt) : "—"],
                      ["Receipt Source", formatText(m.receiptSource || "—")],
                      ...(m.receiptReference ? [["Receipt Reference", m.receiptReference]] : []),
                      ...(m.receivedByEmployee?.displayName
                        ? [["Received By", m.receivedByEmployee.displayName]]
                        : []),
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
                      ...(m.workArea || m.zone ? [["Work Area / Zone", [m.workArea, m.zone].filter(Boolean).join(" • ")]] : []),
                      ...(m.storageLocation ? [["Storage Location", m.storageLocation]] : []),
                    ].map(([k, v]) => (
                      <div key={k} className="flex justify-between py-2.5 gap-4">
                        <dt className="text-slate-500 dark:text-slate-400">{k}</dt>
                        <dd className="font-medium text-right text-slate-800 dark:text-slate-100 tabular-nums">
                          {v}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>

                <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536]">
                  <h3 className="flex items-center gap-2 text-[15px] font-semibold text-slate-800 dark:text-white mb-3">
                    <IconFileText size={17} className="text-indigo-500" />
                    <span>Commercial & Ownership Terms</span>
                  </h3>
                  {!commercialRows.length ? (
                    <div className="rounded-lg bg-amber-50 p-4 text-xs text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                      Financial and ownership details are either not entered yet or restricted to authorized commercial reviewers.
                    </div>
                  ) : (
                    <dl className="divide-y divide-slate-100 dark:divide-slate-700/60 text-sm">
                      {commercialRows.map(([k, v]) => (
                        <div key={k} className="flex justify-between py-2.5 gap-4">
                          <dt className="text-slate-500 dark:text-slate-400">{k}</dt>
                          <dd className="font-medium text-right text-slate-800 dark:text-slate-100 tabular-nums">
                            {String(v)}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </section>

                <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536]">
                  <h3 className="flex items-center gap-2 text-[15px] font-semibold text-slate-800 dark:text-white mb-3">
                    <IconHistory size={17} className="text-indigo-500" />
                    <span>Workflow & Record History</span>
                  </h3>
                  <dl className="divide-y divide-slate-100 dark:divide-slate-700/60 text-sm">
                    {[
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
                    ].map(([k, v]) => (
                      <div key={k} className="flex justify-between py-2.5 gap-4">
                        <dt className="text-slate-500 dark:text-slate-400">{k}</dt>
                        <dd className="font-medium text-right text-slate-800 dark:text-slate-100 tabular-nums">
                          {v}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              </div>
            </div>
          </div>
        );
      })()}

      {tab === "evidence" && (
        <div className="space-y-6">
          {/* Photos */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                Machine Photos
              </h3>
              {canManage && isDraftOrReturned && (
                <button
                  type="button"
                  onClick={() => setPhotoModal({ open: true, files: [], caption: "" })}
                  className="btn btn-primary btn-xs inline-flex items-center gap-1"
                >
                  <IconPlus size={14} />
                  <span>Upload Photo</span>
                </button>
              )}
            </div>
            {!m.photos?.length ? (
              <p className="text-xs text-slate-400">No photos attached yet.</p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {m.photos.map((p) => (
                  <div
                    key={p.id}
                    className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700/60 bg-slate-50/40 dark:bg-slate-800/30 text-xs"
                  >
                    {p.url && (
                      <a
                        href={p.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block relative group"
                      >
                        <img
                          src={p.url}
                          alt={p.caption || "Machine Photo"}
                          className="h-44 w-full object-cover transition-transform group-hover:scale-[1.02]"
                        />
                        {p.isPrimary && (
                          <span className="absolute top-2 left-2 rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white shadow">
                            Primary
                          </span>
                        )}
                      </a>
                    )}
                    <div className="p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-semibold block truncate">
                          {p.caption || "Machine Photo"}
                        </span>
                        <span className="text-[11px] text-slate-400 block">
                          {p.attachedAt ? formatDate(p.attachedAt) : "—"}
                        </span>
                      </div>
                      {canManage && isDraftOrReturned && (
                        <div className="flex items-center gap-1 shrink-0">
                          {!p.isPrimary && (
                            <button
                              type="button"
                              title="Set as primary photo"
                              aria-label="Set as primary photo"
                              onClick={() =>
                                runAction(
                                  machineryApi.setPrimaryPhotoApi,
                                  { id: m.id, photoId: p.id },
                                  "Primary photo updated"
                                )
                              }
                              className="p-1.5 text-amber-500 hover:bg-amber-50 rounded"
                            >
                              <IconStar size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            title="Remove photo"
                            aria-label="Remove photo"
                            onClick={() => setPhotoDeleteTarget(p)}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 rounded"
                          >
                            <IconTrash size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Documents */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                Compliance & Ownership Documents
              </h3>
              {canManage && isDraftOrReturned && (
                <button
                  type="button"
                  onClick={() => setDocModal({ ...EMPTY_DOC_MODAL, open: true })}
                  className="btn btn-primary btn-xs inline-flex items-center gap-1"
                >
                  <IconPlus size={14} />
                  <span>Upload Document</span>
                </button>
              )}
            </div>
            {!m.documents?.length ? (
              <p className="text-xs text-slate-400">No documents attached yet.</p>
            ) : (
              <div className="space-y-2.5">
                {m.documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-700/60 p-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <IconFileText size={18} className="text-indigo-500" />
                      <div>
                        <span className="font-semibold block">
                          {doc.documentType?.name ||
                            (doc.documentTypeKey ? formatText(doc.documentTypeKey) : "Compliance Document")}
                        </span>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                          {doc.documentNumber && (
                            <span className="font-mono">No: {doc.documentNumber}</span>
                          )}
                          {doc.issueDate && <span>Issued: {formatDate(doc.issueDate)}</span>}
                          {doc.expiryDate && <span>Expires: {formatDate(doc.expiryDate)}</span>}
                          {doc.remarks && <span>• {doc.remarks}</span>}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {doc.url && (
                        <a
                          href={doc.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-outline btn-xs"
                        >
                          View
                        </a>
                      )}
                      <StatusBadge
                        label={formatText(doc.verificationStatus || "PENDING")}
                        tone={
                          doc.verificationStatus === "VERIFIED"
                            ? "emerald"
                            : doc.verificationStatus === "REJECTED"
                            ? "rose"
                            : "amber"
                        }
                        size="xs"
                      />
                      {canReview && doc.verificationStatus !== "VERIFIED" && (
                        <>
                          <button
                            type="button"
                            title="Verify document"
                            aria-label="Verify document"
                            onClick={() =>
                              runAction(
                                machineryApi.verifyDocumentApi,
                                { id: m.id, docId: doc.id, expectedVersion: doc.version ?? 0 },
                                "Document verified"
                              )
                            }
                            className="btn btn-outline btn-xs text-emerald-600"
                          >
                            <IconCheck size={13} />
                          </button>
                          <button
                            type="button"
                            title="Reject document"
                            aria-label="Reject document"
                            onClick={() =>
                              setActionModal({
                                type: "rejectDoc",
                                targetId: doc.id,
                                docVersion: doc.version ?? 0,
                                text: "",
                              })
                            }
                            className="btn btn-outline btn-xs text-rose-500"
                          >
                            <IconX size={13} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === "fuel" && <MachineFuelTab machineId={m.id} />}

      {tab === "qr" && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                Machine QR Card
              </h3>
              <p className="text-xs text-slate-400">
                QR labels can only be issued once this machine is approved and registered.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {m.status === "REGISTERED" && canManage && (
                <button
                  type="button"
                  onClick={() =>
                    runAction(machineryApi.issueQrApi, m.id, "QR code issued")
                  }
                  className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
                >
                  <IconQrcode size={15} />
                  <span>Issue QR</span>
                </button>
              )}
              {m.status === "REGISTERED" && (
                <button
                  type="button"
                  onClick={handleOpenQrPrint}
                  className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
                >
                  <IconQrcode size={15} />
                  <span>Print QR Label</span>
                </button>
              )}
              {m.status === "REGISTERED" && canManage && (
                <>
                  <button
                    type="button"
                    onClick={() => setActionModal({ type: "reissueQr", text: "" })}
                    className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
                  >
                    <IconRotateClockwise size={15} />
                    <span>Reissue</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActionModal({ type: "revokeQr", text: "" })}
                    className="btn btn-outline btn-sm text-rose-500"
                  >
                    Revoke
                  </button>
                </>
              )}
            </div>
          </div>

          {(m.qrStatus || m.qrCodeValue || m.qrIssuedAt) && (
            <dl className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-700/60 dark:bg-slate-800/40">
              {m.qrStatus && (
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">QR Status</dt>
                  <dd className="mt-0.5 font-semibold">
                    <StatusBadge
                      label={formatText(m.qrStatus)}
                      tone={m.qrStatus === "ACTIVE" ? "emerald" : m.qrStatus === "REVOKED" ? "rose" : "slate"}
                      size="xs"
                    />
                  </dd>
                </div>
              )}
              {m.qrCodeValue && (
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">QR Value</dt>
                  <dd className="mt-0.5 font-mono font-medium break-all">{m.qrCodeValue}</dd>
                </div>
              )}
              {m.qrIssuedAt && (
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Issued On</dt>
                  <dd className="mt-0.5 font-medium">{formatDate(m.qrIssuedAt)}</dd>
                </div>
              )}
              {m.qrRevokedAt && (
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Revoked On</dt>
                  <dd className="mt-0.5 font-medium text-rose-600">
                    {formatDate(m.qrRevokedAt)}
                    {m.qrRevokeReason ? ` (${m.qrRevokeReason})` : ""}
                  </dd>
                </div>
              )}
            </dl>
          )}
        </section>
      )}

      {tab === "health" && <MachineHealthPreviewTab machineId={m.id} />}

      {tab === "inspections" && <MachineInspectionsHoldsTab machineId={m.id} />}

      {tab === "clearance" && <MachineMaintenanceClearanceTab machineId={m.id} />}

      {tab === "schedule" && <MachineAvailabilityScheduleTab machineId={m.id} />}

      {tab === "history" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536]">
            <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white mb-3">
              Submission Revisions ({submissions.length})
            </h3>
            {!submissions.length ? (
              <p className="text-xs text-slate-400">No submissions yet.</p>
            ) : (
              <div className="space-y-2.5 text-xs">
                {submissions.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-700/60 p-3"
                  >
                    <div className="flex justify-between font-semibold">
                      <span>Revision #{s.revisionNumber ?? s.revision}</span>
                      <StatusBadge label={formatText(s.outcome || s.status)} tone="indigo" size="xs" />
                    </div>
                    <p className="mt-1 text-slate-400">{formatDate(s.submittedAt || s.createdAt)}</p>
                    {(s.decisionReason || s.returnReason) && (
                      <p className="mt-1 text-rose-500">
                        Reason: {s.decisionReason || s.returnReason}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536]">
            <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white mb-3">
              Lifecycle Events ({events.length})
            </h3>
            {!events.length ? (
              <p className="text-xs text-slate-400">No events recorded yet.</p>
            ) : (
              <div className="space-y-2.5 text-xs">
                {events.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-700/60 p-3"
                  >
                    <div className="flex justify-between font-semibold">
                      <span>{formatText(ev.type || ev.eventType || ev.action)}</span>
                      <span className="text-slate-400">{formatDate(ev.occurredAt || ev.createdAt)}</span>
                    </div>
                    {(ev.reason || ev.payload?.reason) && (
                      <p className="mt-1 text-slate-400">{ev.reason || ev.payload?.reason}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Generic Reason/Notes Action Modal */}
      <ModalBasic
        isOpen={Boolean(actionModal.type)}
        onClose={() => setActionModal({ type: null, text: "", targetId: null })}
        title={ACTION_MODAL_TITLES[actionModal.type] || "Confirm Action"}
        size="sm"
      >
        <form onSubmit={handleModalSubmit} className="p-6 space-y-4">
          <TextareaField
            id="actionReason"
            name="actionReason"
            label={actionModal.type === "accept" ? "Review Notes (Optional)" : "Reason / Notes"}
            required={actionModal.type !== "accept"}
            rows={3}
            value={actionModal.text}
            onChange={(e) => setActionModal((prev) => ({ ...prev, text: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setActionModal({ type: null, text: "", targetId: null })}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={isMutating}>
              {isMutating ? "Processing..." : "Confirm"}
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Photo Upload Modal */}
      <ModalBasic
        isOpen={photoModal.open}
        onClose={() => setPhotoModal({ open: false, files: [], caption: "" })}
        title="Upload & Attach Machine Photo"
        size="md"
      >
        <form onSubmit={handleUploadPhoto} className="p-6 space-y-4">
          <DragDropUploader
            value={photoModal.files}
            onChange={(files) => setPhotoModal((p) => ({ ...p, files }))}
            multiple={false}
            accept="image/jpeg,image/png,image/webp,image/avif"
            maxFiles={1}
            maxSize={10 * 1024 * 1024}
          />
          <InputField
            id="photoCaption"
            name="photoCaption"
            label="Caption (Optional)"
            placeholder="e.g. Left side view"
            value={photoModal.caption}
            onChange={(e) => setPhotoModal((p) => ({ ...p, caption: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPhotoModal({ open: false, files: [], caption: "" })}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploadingEvidence || !photoModal.files.length}
              className="btn btn-primary btn-sm"
            >
              {uploadingEvidence ? "Uploading..." : "Upload & Attach"}
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Document Upload Modal */}
      <ModalBasic
        isOpen={docModal.open}
        onClose={() =>
          setDocModal({
            open: false,
            files: [],
            documentTypeId: "",
            documentNumber: "",
            issuingAuthority: "",
            issueDate: "",
            expiryDate: "",
            remarks: "",
          })
        }
        title="Upload & Attach Machine Document"
        size="md"
      >
        <form onSubmit={handleUploadDocument} className="p-6 space-y-4">
          <SelectField
            id="documentTypeId"
            name="documentTypeId"
            label="Document Type"
            required
            options={documentTypes.map((dt) => ({ value: dt.id, label: dt.name }))}
            value={docModal.documentTypeId}
            onChange={(e) => setDocModal((p) => ({ ...p, documentTypeId: e.target.value }))}
          />
          <DragDropUploader
            value={docModal.files}
            onChange={(files) => setDocModal((p) => ({ ...p, files }))}
            multiple={false}
            accept="application/pdf,image/jpeg,image/png"
            maxFiles={1}
            maxSize={10 * 1024 * 1024}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              id="documentNumber"
              name="documentNumber"
              label="Document Number"
              value={docModal.documentNumber}
              onChange={(e) => setDocModal((p) => ({ ...p, documentNumber: e.target.value }))}
            />
            <InputField
              id="issuingAuthority"
              name="issuingAuthority"
              label="Issuing Authority"
              value={docModal.issuingAuthority}
              onChange={(e) => setDocModal((p) => ({ ...p, issuingAuthority: e.target.value }))}
            />
            <InputField
              id="issueDate"
              name="issueDate"
              type="date"
              label="Issue Date"
              value={docModal.issueDate}
              onChange={(e) => setDocModal((p) => ({ ...p, issueDate: e.target.value }))}
            />
            <InputField
              id="expiryDate"
              name="expiryDate"
              type="date"
              label="Expiry Date"
              value={docModal.expiryDate}
              onChange={(e) => setDocModal((p) => ({ ...p, expiryDate: e.target.value }))}
            />
          </div>
          <TextareaField
            id="docRemarks"
            name="docRemarks"
            label="Remarks"
            rows={2}
            value={docModal.remarks}
            onChange={(e) => setDocModal((p) => ({ ...p, remarks: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDocModal(EMPTY_DOC_MODAL)}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploadingEvidence || !docModal.files.length || !docModal.documentTypeId}
              className="btn btn-primary btn-sm"
            >
              {uploadingEvidence ? "Uploading..." : "Upload & Attach"}
            </button>
          </div>
        </form>
      </ModalBasic>

      <MachineQrPrintModal
        isOpen={qrPrintModal.open}
        onClose={() => setQrPrintModal({ open: false, data: null })}
        printData={qrPrintModal.data}
      />

      <MachineryActionConfirmModal
        isOpen={Boolean(photoDeleteTarget)}
        onClose={() => setPhotoDeleteTarget(null)}
        onConfirm={async () => {
          if (!photoDeleteTarget) return;
          await runAction(
            machineryApi.removePhotoApi,
            { id: m.id, photoId: photoDeleteTarget.id },
            "Photo removed"
          );
          setPhotoDeleteTarget(null);
        }}
        title="Remove Machine Photo"
        description={`Remove "${photoDeleteTarget?.caption || "this photo"}" from the machine record?`}
        confirmLabel="Remove Photo"
        tone="danger"
        loading={isMutating}
      />
    </div>
  );
}
