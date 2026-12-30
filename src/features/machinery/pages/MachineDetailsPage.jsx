import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  IconBuilding,
  IconCalendarEvent,
  IconCheck,
  IconEdit,
  IconGauge,
  IconHeartbeat,
  IconHistory,
  IconMapPin,
  IconPhoto,
  IconPower,
  IconQrcode,
  IconRefresh,
  IconSend,
  IconShieldLock,
  IconTag,
  IconTool,
  IconTractor,
} from "@tabler/icons-react";
import { toast } from "sonner";
import Breadcrumbs from "@components/ui/Breadcrumbs";
import SlidingTabs from "@components/ui/SlidingTabs";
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
import MachineEvidenceTab from "../components/MachineEvidenceTab";
import MachineOverviewTab from "../components/MachineOverviewTab";
import MachineQrTab from "../components/MachineQrTab";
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
      <section className="overflow-hidden rounded-2xl border border-primary-100 bg-gradient-to-r from-primary-50/80 via-white to-secondary-50/70 dark:border-slate-700/60 dark:from-[#1E273B] dark:via-[#1C2536] dark:to-primary-950/40">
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
                  <span className="rounded-full bg-primary-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-primary-700 dark:bg-primary-500/20 dark:text-primary-300">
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
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-600 dark:bg-primary-500/15 dark:text-primary-400">
              <IconShieldLock size={15} />
            </span>
            <div className="min-w-0">
              <span className="block text-[10px] text-slate-400">Ownership</span>
              <span className="block wrap-anywhere font-semibold text-slate-800 dark:text-slate-100">
                {formatText(m.ownershipType || "COMPANY_OWNED")}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 px-4 py-3 text-xs">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary-50 text-secondary-600 dark:bg-secondary-500/15 dark:text-secondary-400">
              <IconMapPin size={15} />
            </span>
            <div className="min-w-0">
              <span className="block text-[10px] text-slate-400">Site</span>
              {m.siteId ? (
                <EntityLink type="site" id={m.siteId} className="block wrap-anywhere font-semibold">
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
                <EntityLink type="department" id={m.departmentId} className="block wrap-anywhere font-semibold">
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
                  className="block wrap-anywhere font-semibold"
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
      <SlidingTabs
        variant="underline"
        ariaLabel="Machine details sections"
        value={tab}
        onChange={setTab}
        tabs={tabs.map((t) => ({
          value: t.key,
          label: t.label,
          icon: t.icon,
        }))}
      />

      {tab === "overview" && (
        <MachineOverviewTab
          machine={m}
          canManage={canManage}
          isDraftOrReturned={isDraftOrReturned}
          onOpenEvidenceTab={() => setTab("evidence")}
          onOpenPhotoModal={() => setPhotoModal({ open: true, files: [], caption: "" })}
        />
      )}

      {tab === "evidence" && (
        <MachineEvidenceTab
          machine={m}
          canManage={canManage}
          canReview={canReview}
          isDraftOrReturned={isDraftOrReturned}
          onRunAction={runAction}
          onOpenPhotoModal={() => setPhotoModal({ open: true, files: [], caption: "" })}
          onOpenDocModal={() => setDocModal({ ...EMPTY_DOC_MODAL, open: true })}
          onSelectPhotoDelete={setPhotoDeleteTarget}
          onOpenActionModal={setActionModal}
        />
      )}

      {tab === "fuel" && <MachineFuelTab machineId={m.id} />}

      {tab === "qr" && (
        <MachineQrTab
          machine={m}
          canManage={canManage}
          onRunAction={runAction}
          onOpenQrPrint={handleOpenQrPrint}
          onOpenActionModal={setActionModal}
        />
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
                    className="rounded-lg bg-slate-50/70 dark:bg-slate-800/35 p-3"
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
                    className="rounded-lg bg-slate-50/70 dark:bg-slate-800/35 p-3"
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
