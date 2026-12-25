import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  IconArrowLeft,
  IconCheck,
  IconEdit,
  IconFileText,
  IconHeartbeat,
  IconHistory,
  IconPhoto,
  IconPlus,
  IconQrcode,
  IconRefresh,
  IconRotateClockwise,
  IconSend,
  IconShieldLock,
  IconStar,
  IconTool,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import { toast } from "sonner";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import StatusBadge from "@components/ui/StatusBadge";
import ModalBasic from "@components/ui/ModalBasic";
import DragDropUploader from "@components/fields/DragDropUploader";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import MachineQrPrintModal from "../components/MachineQrPrintModal";
import MachineHealthPreviewTab from "../health/MachineHealthPreviewTab";
import MachineInspectionsHoldsTab from "../components/MachineInspectionsHoldsTab";
import MachineMaintenanceClearanceTab from "../components/MachineMaintenanceClearanceTab";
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

export default function MachineDetailsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const machineId = searchParams.get("machineId");
  const { can } = useAccess();

  const canManage = can({ permissions: [PERMISSIONS.MACHINERY.MACHINE_MANAGE] });
  const canReview = can({ permissions: [PERMISSIONS.MACHINERY.MACHINE_REVIEW] });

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
    { key: "history", label: "Submissions & Events", icon: IconHistory },
  ];

  const isDraftOrReturned = m.status === "DRAFT" || m.status === "RETURNED";

  return (
    <div className="space-y-6 pb-12">
      <button
        type="button"
        onClick={() => navigate(ROUTES.MACHINERY.ROOT)}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
      >
        <IconArrowLeft size={16} />
        <span>Back to Machines</span>
      </button>

      <PageHeaderBanner
        title={m.name}
        description={`${m.code} • ${[m.manufacturer, m.model].filter(Boolean).join(" ") || "Equipment"}`}
        extra={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              label={formatText(m.status || "DRAFT")}
              tone={MACHINE_STATUS_TONES[m.status] || "slate"}
              size="md"
            />
            {m.registerState && (
              <StatusBadge
                label={formatText(m.registerState)}
                tone={REGISTER_STATE_TONES[m.registerState] || "slate"}
                size="md"
              />
            )}
          </div>
        }
      />

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700/60 dark:bg-[#1C2536]">
        <div className="text-xs text-slate-500 dark:text-slate-400">
          Pinned Category Version:{" "}
          <strong className="font-mono">v{m.categoryRevision ?? m.categoryVersionPinned ?? 1}</strong> •
          Record Version: <strong className="font-mono">v{m.version ?? 0}</strong>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManage && isDraftOrReturned && (
            <>
              <button
                type="button"
                onClick={() => navigate(`${ROUTES.MACHINERY.EDIT}?machineId=${m.id}`)}
                className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
              >
                <IconEdit size={14} />
                <span>Edit Draft</span>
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
                  className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
                >
                  <IconRefresh size={14} />
                  <span>Re-pin Category</span>
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  runAction(
                    m.status === "RETURNED" ? machineryApi.resubmitMachineApi : machineryApi.submitMachineApi,
                    { id: m.id, expectedVersion: m.version },
                    "Machine submitted for review"
                  )
                }
                disabled={isMutating}
                className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
              >
                <IconSend size={14} />
                <span>{m.status === "RETURNED" ? "Resubmit" : "Submit for Review"}</span>
              </button>
              <button
                type="button"
                onClick={() => setActionModal({ type: "cancel", text: "" })}
                className="btn btn-outline btn-sm text-rose-500 border-rose-200 hover:bg-rose-50"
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
                className="btn btn-outline btn-sm text-amber-600 border-amber-200 hover:bg-amber-50"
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
              className="btn btn-outline btn-sm"
            >
              {m.registerState === "ACTIVE_ENTRY" ? "Deactivate Entry" : "Reactivate Entry"}
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/60">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all ${
                active
                  ? "bg-white text-slate-800 shadow-sm dark:bg-[#1C2536] dark:text-white"
                  : "text-slate-500 hover:text-slate-700 dark:text-slate-400"
              }`}
            >
              <Icon size={15} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === "overview" && (() => {
        const commercialTerms = m.owned || m.rented || m.provided || {
          ...(m.purchaseDate ? { purchaseDate: formatDate(m.purchaseDate) } : {}),
          ...(m.invoiceNumber ? { invoiceNumber: m.invoiceNumber } : {}),
          ...(m.purchaseAmount ? { purchaseAmount: `₹ ${m.purchaseAmount} ${m.purchaseCurrency || "INR"}` } : {}),
          ...(m.supplierId ? { supplierId: m.supplierId } : {}),
          ...(m.assetAccountingRef ? { assetAccountingRef: m.assetAccountingRef } : {}),
          ...(m.warrantyStart ? { warrantyStart: formatDate(m.warrantyStart) } : {}),
          ...(m.warrantyEnd ? { warrantyEnd: formatDate(m.warrantyEnd) } : {}),
          ...(m.serviceContact ? { serviceContact: m.serviceContact } : {}),
          ...(m.agreementReference ? { agreementReference: m.agreementReference } : {}),
          ...(m.agreementStart ? { agreementStart: formatDate(m.agreementStart) } : {}),
          ...(m.agreementEnd ? { agreementEnd: formatDate(m.agreementEnd) } : {}),
          ...(m.rateAmount ? { rateAmount: `₹ ${m.rateAmount} ${m.rateCurrency || "INR"}` } : {}),
          ...(m.billingBasis ? { billingBasis: formatText(m.billingBasis) } : {}),
          ...(m.fuelResponsibility ? { fuelResponsibility: formatText(m.fuelResponsibility) } : {}),
          ...(m.operatorResponsibility ? { operatorResponsibility: formatText(m.operatorResponsibility) } : {}),
          ...(m.maintenanceResponsibility ? { maintenanceResponsibility: formatText(m.maintenanceResponsibility) } : {}),
          ...(m.transportResponsibility ? { transportResponsibility: formatText(m.transportResponsibility) } : {}),
          ...(m.authorizationReference ? { authorizationReference: m.authorizationReference } : {}),
          ...(m.availabilityStart ? { availabilityStart: formatDate(m.availabilityStart) } : {}),
          ...(m.availabilityEnd ? { availabilityEnd: formatDate(m.availabilityEnd) } : {}),
          ...(m.provenanceExplanation ? { provenanceExplanation: m.provenanceExplanation } : {}),
        };
        const commercialEntries = Object.entries(commercialTerms);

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
                </div>
              </section>
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536]">
                <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white mb-3">
                  Machine Specifications
                </h3>
                <dl className="divide-y divide-slate-100 dark:divide-slate-700/60 text-sm">
                  {[
                    ["Code", m.code],
                    ["Ownership Type", formatText(m.ownershipType)],
                    ["Category Revision", `v${m.categoryRevision ?? m.categoryVersionPinned ?? 1}`],
                    ["Manufacturer", m.manufacturer || "—"],
                    ["Model", m.model || "—"],
                    ["Year", m.manufacturingYear || "—"],
                    ["Serial Number", m.serialNumber || "—"],
                    ...(m.registrationNumber ? [["Registration No", m.registrationNumber]] : []),
                    ...(m.engineNumber ? [["Engine Number", m.engineNumber]] : []),
                    ...(m.chassisNumber ? [["Chassis Number", m.chassisNumber]] : []),
                    ["Energy Type", formatText(m.energyType || "—")],
                    ...(m.capacityValue ? [["Capacity", `${m.capacityValue} ${m.capacityUnit || ""}`]] : []),
                    ...(m.ratedPowerValue ? [["Rated Power", `${m.ratedPowerValue} ${m.ratedPowerUnit || ""}`]] : []),
                    ["Hour Meter", m.initialHourMeterReading ?? "—"],
                    ...(m.hasOdometer ? [["Odometer", m.initialOdometerReading ?? "—"]] : []),
                    ["Tank Capacity", m.tankCapacityLitres ? `${m.tankCapacityLitres} L` : "—"],
                    ["Received Date", m.receivedAt ? formatDate(m.receivedAt) : "—"],
                    ["Receipt Source", formatText(m.receiptSource || "—")],
                    ["Initial Condition", formatText(m.initialCondition || "—")],
                    ...(m.workArea || m.zone ? [["Location / Zone", [m.workArea, m.zone].filter(Boolean).join(" • ")]] : []),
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
                <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white mb-3">
                  Commercial & Ownership Terms
                </h3>
                {!commercialEntries.length ? (
                  <div className="rounded-lg bg-amber-50 p-4 text-xs text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                    Financial/ownership details are either not entered yet or restricted (requires{" "}
                    <code className="font-mono">MACHINERY_OWNERSHIP_VIEW</code> /{" "}
                    <code className="font-mono">MACHINERY_PURCHASE_DETAILS_VIEW</code> /{" "}
                    <code className="font-mono">MACHINERY_RENTAL_COST_VIEW</code>).
                  </div>
                ) : (
                  <dl className="divide-y divide-slate-100 dark:divide-slate-700/60 text-sm">
                    {commercialEntries.map(([k, v]) => (
                      <div key={k} className="flex justify-between py-2.5 gap-4">
                        <dt className="text-slate-500 dark:text-slate-400">{formatText(k)}</dt>
                        <dd className="font-medium text-right text-slate-800 dark:text-slate-100 tabular-nums">
                          {v === null || v === undefined ? "—" : String(v)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </section>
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
                              title="Set Primary"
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
                            title="Remove Photo"
                            onClick={() =>
                              runAction(
                                machineryApi.removePhotoApi,
                                { id: m.id, photoId: p.id },
                                "Photo removed"
                              )
                            }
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
                  onClick={() =>
                    setDocModal({
                      open: true,
                      files: [],
                      documentTypeId: "",
                      documentNumber: "",
                      issueDate: "",
                      remarks: "",
                    })
                  }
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
                            (doc.documentTypeKey ? formatText(doc.documentTypeKey) : doc.documentTypeId)}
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

      {tab === "qr" && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                Machine QR Card
              </h3>
              <p className="text-xs text-slate-400">
                Opaque QR cards can only be issued for REGISTERED machines.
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
        </section>
      )}

      {tab === "health" && <MachineHealthPreviewTab machineId={m.id} />}

      {tab === "inspections" && <MachineInspectionsHoldsTab machineId={m.id} />}

      {tab === "clearance" && <MachineMaintenanceClearanceTab machineId={m.id} />}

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
        title={`Confirm ${formatText(actionModal.type || "")}`}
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
              onClick={() =>
                setDocModal({
                  open: false,
                  files: [],
                  documentTypeId: "",
                  documentNumber: "",
                  issueDate: "",
                  remarks: "",
                })
              }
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
    </div>
  );
}
