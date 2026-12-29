import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import {
  IconArrowLeft,
  IconBan,
  IconCheck,
  IconEdit,
  IconPlus,
  IconShieldLock,
  IconUserCheck,
  IconX,
} from "@tabler/icons-react";
import { toast } from "sonner";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import SlidingTabs from "@components/ui/SlidingTabs";
import RefreshButton from "@components/ui/RefreshButton";
import StatusBadge from "@components/ui/StatusBadge";
import ModalBasic from "@components/ui/ModalBasic";
import PermissionLock from "@components/ui/PermissionLock";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import machineryBookingApi from "@store/api/machineryBooking.api";
import { listSites } from "@store/slices/site.slice";
import { listDepartments } from "@store/slices/department.slice";
import { listMachines, listMachineryProviders } from "@store/slices/machinery.slice";
import { listLabourContractors } from "@store/slices/labour.slice";
import useAccess from "@hooks/useAccess";
import { extractList } from "@utils/api.utils";
import { ROUTES } from "@constants/routes";
import { formatText } from "@utils/text.utils";
import { formatDate } from "@utils/date.utils";
import {
  formatBookingErrorMessage,
  hasMachineryOperation,
} from "../booking.constants";

const SOURCE_KIND_OPTIONS = [
  { value: "COMPANY_EMPLOYED", label: "Company Employed" },
  { value: "INDEPENDENT_HIRE", label: "Independent Hire" },
  { value: "CONTRACTOR_SUPPLIED", label: "Contractor Supplied" },
  { value: "MACHINE_SUPPLIED", label: "Machine Supplied" },
];

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "engagements", label: "Engagements" },
  { key: "history", label: "Assignment History" },
  { key: "work-history", label: "Work History" },
  { key: "work-summary", label: "Work Summary" },
];

export default function MachineryOperatorDetailsPage() {
  const { employeeId } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useAccess();

  const canUpdate = hasMachineryOperation(user, "MACHINERY_OPERATOR_UPDATE");
  const canSuspend = hasMachineryOperation(user, "MACHINERY_OPERATOR_SITE_SUSPEND");
  const canReinstate = hasMachineryOperation(user, "MACHINERY_OPERATOR_SITE_REINSTATE");
  const canHistory = hasMachineryOperation(user, "MACHINERY_OPERATOR_HISTORY_VIEW");

  const { sitesData } = useSelector((state) => state.site);
  const { departmentsData } = useSelector((state) => state.department);
  const { machines, providers } = useSelector((state) => state.machinery);
  const { contractorsData } = useSelector((state) => state.labour || {});

  const sites = useMemo(() => extractList(sitesData), [sitesData]);
  const departments = useMemo(() => extractList(departmentsData), [departmentsData]);
  const contractors = useMemo(() => extractList(contractorsData, "contractors"), [contractorsData]);
  const machineryDepartments = useMemo(
    () => departments.filter((d) => d.category === "MACHINERY" && d.status === "ACTIVE"),
    [departments]
  );

  const [activeTab, setActiveTab] = useState("overview");
  const [operator, setOperator] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [engagements, setEngagements] = useState([]);
  const [loadingEngagements, setLoadingEngagements] = useState(false);

  // Modals
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [eligOpen, setEligOpen] = useState(false);
  const [eligTarget, setEligTarget] = useState("INACTIVE");
  const [eligReason, setEligReason] = useState("");
  const [siteModal, setSiteModal] = useState(null); // "suspend" | "reinstate" | null
  const [siteId, setSiteId] = useState("");
  const [siteReason, setSiteReason] = useState("");
  const [engModal, setEngModal] = useState(false);
  const [engForm, setEngForm] = useState({
    sourceKind: "COMPANY_EMPLOYED",
    siteId: "",
    managingDepartmentId: "",
    contractorId: "",
    providerId: "",
    machineId: "",
    engagementStartDate: "",
    engagementEndDate: "",
    supersedeReason: "",
    remarks: "",
  });
  const [closeEng, setCloseEng] = useState(null);
  const [closeReason, setCloseReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadOperator = useCallback(async () => {
    if (!employeeId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await machineryBookingApi.getMachineryOperatorApi(employeeId);
      setOperator(res.data || null);
    } catch (err) {
      setError(formatBookingErrorMessage(err, "Failed to load operator details"));
    } finally {
      setLoading(false);
    }
  }, [employeeId]);

  const loadEngagements = useCallback(async () => {
    if (!employeeId || !canHistory) return;
    setLoadingEngagements(true);
    try {
      const res = await machineryBookingApi.listOperatorEngagementsApi(employeeId, { limit: 50 });
      setEngagements(extractList(res.data, "items"));
    } catch (err) {
      toast.error(formatBookingErrorMessage(err, "Failed to load engagements"));
    } finally {
      setLoadingEngagements(false);
    }
  }, [employeeId, canHistory]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadOperator();
    });
    return () => {
      active = false;
    };
  }, [loadOperator]);

  useEffect(() => {
    if (activeTab !== "engagements") return undefined;
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadEngagements();
    });
    return () => {
      active = false;
    };
  }, [activeTab, loadEngagements]);

  useEffect(() => {
    if (!sites.length) dispatch(listSites());
    if (!departments.length) dispatch(listDepartments());
    if (!machines.length) dispatch(listMachines({ limit: 100 }));
    if (!providers.length) dispatch(listMachineryProviders({ status: "ACTIVE", limit: 100 }));
    if (!contractors.length) {
      dispatch(listLabourContractors({ limit: 100 }));
    }
  }, [dispatch, sites.length, departments.length, machines.length, providers.length, contractors.length]);

  const openEditModal = () => {
    setEditForm({
      dateOfBirth: operator?.dateOfBirth || "",
      currentAddress: operator?.currentAddress || "",
      permanentAddress: operator?.permanentAddress || "",
      experienceStartDate: operator?.experienceStartDate || "",
      notes: operator?.notes || "",
    });
    setEditOpen(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await machineryBookingApi.updateMachineryOperatorApi({
        employeeId,
        values: {
          dateOfBirth: editForm.dateOfBirth || null,
          currentAddress: editForm.currentAddress.trim() || null,
          permanentAddress: editForm.permanentAddress.trim() || null,
          experienceStartDate: editForm.experienceStartDate || null,
          notes: editForm.notes.trim() || null,
          expectedVersion: operator?.version ?? 0,
        },
      });
      toast.success("Operator profile updated");
      setEditOpen(false);
      loadOperator();
    } catch (err) {
      toast.error(formatBookingErrorMessage(err, "Failed to update operator"));
      loadOperator();
    } finally {
      setSubmitting(false);
    }
  };

  const handleEligibilitySubmit = async (e) => {
    e.preventDefault();
    if (eligReason.trim().length < 10) {
      toast.error("Reason must be at least 10 characters");
      return;
    }
    setSubmitting(true);
    try {
      await machineryBookingApi.setOperatorEligibilityApi({
        employeeId,
        values: {
          eligibility: eligTarget,
          reason: eligReason.trim(),
          expectedVersion: operator?.version ?? 0,
        },
      });
      toast.success(`Operator marked ${eligTarget}`);
      setEligOpen(false);
      setEligReason("");
      loadOperator();
    } catch (err) {
      toast.error(formatBookingErrorMessage(err, "Failed to update eligibility"));
      loadOperator();
    } finally {
      setSubmitting(false);
    }
  };

  const handleSiteAction = async (e) => {
    e.preventDefault();
    const targetSite = siteId || sites[0]?.id || "";
    if (!targetSite || siteReason.trim().length < 10) {
      toast.error("Select a site and enter a reason (min 10 characters)");
      return;
    }
    setSubmitting(true);
    try {
      if (siteModal === "suspend") {
        await machineryBookingApi.suspendOperatorAtSiteApi({
          employeeId,
          values: { siteId: targetSite, reason: siteReason.trim() },
        });
        toast.success("Operator suspended at site");
      } else {
        await machineryBookingApi.reinstateOperatorAtSiteApi({
          employeeId,
          values: { siteId: targetSite, reason: siteReason.trim() },
        });
        toast.success("Operator reinstated at site");
      }
      setSiteModal(null);
      setSiteReason("");
      loadOperator();
    } catch (err) {
      toast.error(formatBookingErrorMessage(err, "Action failed"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordEngagement = async (e) => {
    e.preventDefault();
    const targetSite = engForm.siteId || sites[0]?.id || "";
    const targetDept = engForm.managingDepartmentId || machineryDepartments[0]?.id || "";
    if (!targetSite || !targetDept) {
      toast.error("Site and managing department are required");
      return;
    }
    if (engForm.sourceKind === "CONTRACTOR_SUPPLIED" && !engForm.contractorId) {
      toast.error("Contractor is required for contractor-supplied engagement");
      return;
    }
    if (engForm.sourceKind === "MACHINE_SUPPLIED" && !engForm.machineId) {
      toast.error("Machine is required for machine-supplied engagement");
      return;
    }
    const payload = {
      sourceKind: engForm.sourceKind,
      siteId: targetSite,
      managingDepartmentId: targetDept,
      ...(engForm.sourceKind === "CONTRACTOR_SUPPLIED" && engForm.contractorId
        ? { contractorId: engForm.contractorId }
        : {}),
      ...(engForm.sourceKind === "MACHINE_SUPPLIED" && engForm.machineId
        ? { machineId: engForm.machineId }
        : {}),
      ...(["CONTRACTOR_SUPPLIED", "MACHINE_SUPPLIED"].includes(engForm.sourceKind) &&
      engForm.providerId
        ? { providerId: engForm.providerId }
        : {}),
      ...(engForm.engagementStartDate
        ? { engagementStartDate: engForm.engagementStartDate }
        : {}),
      ...(engForm.engagementEndDate ? { engagementEndDate: engForm.engagementEndDate } : {}),
      ...(engForm.supersedeReason.trim()
        ? { supersedeReason: engForm.supersedeReason.trim() }
        : {}),
      ...(engForm.remarks.trim() ? { remarks: engForm.remarks.trim() } : {}),
    };
    setSubmitting(true);
    try {
      await machineryBookingApi.recordOperatorEngagementApi({
        employeeId,
        values: payload,
      });
      toast.success("Engagement recorded");
      setEngModal(false);
      loadEngagements();
      loadOperator();
    } catch (err) {
      toast.error(formatBookingErrorMessage(err, "Failed to record engagement"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseEngagement = async (e) => {
    e.preventDefault();
    if (!closeEng || closeReason.trim().length < 5) {
      toast.error("Close reason must be at least 5 characters");
      return;
    }
    setSubmitting(true);
    try {
      await machineryBookingApi.closeOperatorEngagementApi({
        employeeId,
        engagementId: closeEng.id,
        values: { closeReason: closeReason.trim() },
      });
      toast.success("Engagement closed");
      setCloseEng(null);
      setCloseReason("");
      loadEngagements();
      loadOperator();
    } catch (err) {
      toast.error(formatBookingErrorMessage(err, "Failed to close engagement"));
    } finally {
      setSubmitting(false);
    }
  };

  const siteName = (id) => {
    const s = sites.find((x) => x.id === id);
    return s ? `${s.name} (${s.code})` : id;
  };

  const suspendedSiteIds = Array.isArray(operator?.suspendedSiteIds)
    ? operator.suspendedSiteIds
    : [];

  return (
    <div className="space-y-5 pb-8">
      <PageHeaderBanner
        title={operator?.displayName || operator?.employeeCode || "Operator Details"}
        breadcrumbs={[
          { label: "Machinery", to: ROUTES.MACHINERY.ROOT },
          { label: "Operators", to: ROUTES.MACHINERY.OPERATORS },
          { label: operator?.employeeCode || "Details" },
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate(ROUTES.MACHINERY.OPERATORS)}
          className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
        >
          <IconArrowLeft size={15} />
          <span>Back to Operators</span>
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <RefreshButton onClick={loadOperator} loading={loading} label="Refresh" />
          <PermissionLock
            allowed={canUpdate}
            reason="Requires MACHINERY_OPERATOR_UPDATE operation."
          >
            <button
              type="button"
              onClick={openEditModal}
              disabled={!operator}
              className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
            >
              <IconEdit size={15} />
              <span>Edit Profile</span>
            </button>
          </PermissionLock>
          <PermissionLock
            allowed={canUpdate}
            reason="Requires MACHINERY_OPERATOR_UPDATE operation."
          >
            <button
              type="button"
              onClick={() => {
                setEligTarget(operator?.eligibility === "ACTIVE" ? "INACTIVE" : "ACTIVE");
                setEligReason("");
                setEligOpen(true);
              }}
              disabled={!operator}
              className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
            >
              <IconUserCheck size={15} />
              <span>
                {operator?.eligibility === "ACTIVE" ? "Set Inactive" : "Set Active"}
              </span>
            </button>
          </PermissionLock>
          <PermissionLock allowed={canSuspend} reason="Requires MACHINERY_OPERATOR_SITE_SUSPEND.">
            <button
              type="button"
              onClick={() => {
                setSiteReason("");
                setSiteModal("suspend");
              }}
              className="btn btn-danger btn-sm inline-flex items-center gap-1.5"
            >
              <IconBan size={15} />
              <span>Suspend at Site</span>
            </button>
          </PermissionLock>
          <PermissionLock
            allowed={canReinstate}
            reason="Requires MACHINERY_OPERATOR_SITE_REINSTATE."
          >
            <button
              type="button"
              onClick={() => {
                setSiteReason("");
                setSiteModal("reinstate");
              }}
              className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
            >
              <IconCheck size={15} />
              <span>Reinstate at Site</span>
            </button>
          </PermissionLock>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Tabs */}
      <SlidingTabs
        variant="underline"
        ariaLabel="Operator details sections"
        value={activeTab}
        onChange={setActiveTab}
        tabs={TABS.map((t) => ({
          value: t.key,
          label: t.label,
        }))}
      />

      {activeTab === "overview" && operator && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-700/60 dark:bg-[#1C2536]">
            <div className="flex flex-wrap items-center gap-3">
              {operator.profilePhotoUrl ? (
                <a
                  href={operator.profilePhotoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block h-14 w-14 shrink-0 overflow-hidden rounded-full border border-slate-200 dark:border-slate-700"
                  title="Open profile photo"
                >
                  <img
                    src={operator.profilePhotoUrl}
                    alt={operator.displayName || "Operator"}
                    className="h-full w-full object-cover"
                  />
                </a>
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary-50 text-lg font-semibold text-primary-600 dark:bg-primary-500/15 dark:text-primary-300">
                  {(operator.displayName || "O").slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                <StatusBadge
                  label={formatText(operator.eligibility || "ACTIVE")}
                  tone={operator.eligibility === "ACTIVE" ? "emerald" : "rose"}
                  size="xs"
                />
                <StatusBadge
                  label={operator.tier || "PUBLIC"}
                  tone={operator.tier === "RESTRICTED" ? "indigo" : "slate"}
                  size="xs"
                />
                {operator.managedWorker && (
                  <StatusBadge label="Managed Worker (No Login)" tone="amber" size="xs" />
                )}
              </div>
              <span className="font-mono text-[11px] text-slate-400">
                v{operator.version ?? 0}
              </span>
            </div>

            <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
              {[
                ["Employee Code", operator.employeeCode],
                ["Designation", operator.designation],
                ["Trade Category", operator.tradeCategory],
                ["Engagement Type", operator.engagementType ? formatText(operator.engagementType) : null],
                ["Experience Since", operator.experienceStartDate ? formatDate(operator.experienceStartDate) : null],
                ["Joining Date", operator.joiningDate ? formatDate(operator.joiningDate) : null],
                ["Current Source", operator.currentEngagement?.sourceKind ? formatText(operator.currentEngagement.sourceKind) : null],
                ["Contractor Code", operator.currentEngagement?.contractorCode],
                ["Created", operator.createdAt ? formatDate(operator.createdAt) : null],
                ["Updated", operator.updatedAt ? formatDate(operator.updatedAt) : null],
              ]
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div
                    key={k}
                    className="flex justify-between gap-2 border-b border-slate-100 py-1.5 dark:border-slate-700/60"
                  >
                    <dt className="text-slate-500 dark:text-slate-400">{k}</dt>
                    <dd className="font-semibold text-right text-slate-800 dark:text-slate-100">
                      {v}
                    </dd>
                  </div>
                ))}
            </dl>

            <div>
              <p className="mb-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                Suspended Sites
              </p>
              {suspendedSiteIds.length === 0 ? (
                <p className="text-xs text-slate-400">No active site suspensions.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {suspendedSiteIds.map((sid) => (
                    <StatusBadge key={sid} label={siteName(sid)} tone="rose" size="xs" />
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-700/60 dark:bg-[#1C2536]">
            <div className="flex items-center gap-2">
              <IconShieldLock size={16} className="text-primary-500" />
              <h3 className="text-sm font-semibold text-slate-800 dark:text-white">
                Contact & Personal Details ({operator.tier || "PUBLIC"})
              </h3>
            </div>
            {operator.tier !== "RESTRICTED" ? (
              <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
                Personal contact, DOB, and address fields require{" "}
                <code className="font-mono">MACHINERY_OPERATOR_SENSITIVE_DOCUMENT_VIEW</code>{" "}
                covering this operator&apos;s engagement site.
              </p>
            ) : (
              <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
                {[
                  ["Phone", operator.contactPhone],
                  ["Email", operator.contactEmail],
                  ["Emergency Contact", operator.emergencyContactName],
                  ["Emergency Phone", operator.emergencyContactPhone],
                  ["Date of Birth", operator.dateOfBirth ? formatDate(operator.dateOfBirth) : null],
                  ["Current Address", operator.currentAddress],
                  ["Permanent Address", operator.permanentAddress],
                  ["Notes", operator.notes],
                ].map(([k, v]) => (
                  <div
                    key={k}
                    className="flex justify-between gap-2 border-b border-slate-100 py-1.5 dark:border-slate-700/60"
                  >
                    <dt className="text-slate-500 dark:text-slate-400">{k}</dt>
                    <dd className="font-medium text-right text-slate-800 dark:text-slate-100 break-words">
                      {v || "—"}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </section>

          {operator.tier === "RESTRICTED" && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 lg:col-span-2 dark:border-slate-700/60 dark:bg-[#1C2536]">
              <h3 className="text-sm font-semibold text-slate-800 dark:text-white">
                Documents ({Array.isArray(operator.documents) ? operator.documents.length : 0})
              </h3>
              {!Array.isArray(operator.documents) || operator.documents.length === 0 ? (
                <p className="text-xs text-slate-400">No documents linked to this operator.</p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {operator.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex flex-col justify-between gap-2 rounded-lg bg-slate-50/70 p-3 text-xs dark:bg-slate-800/35"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {doc.title}
                          </span>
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
                        </div>
                        <p className="font-mono text-[10.5px] text-slate-500 dark:text-slate-400">
                          {formatText(doc.documentType)}
                          {doc.documentNumber ? ` • ${doc.documentNumber}` : ""}
                        </p>
                        {(doc.issuingAuthority || doc.expiryDate) && (
                          <p className="text-[11px] text-slate-400">
                            {doc.issuingAuthority || ""}
                            {doc.issuingAuthority && doc.expiryDate ? " • " : ""}
                            {doc.expiryDate ? `Exp: ${formatDate(doc.expiryDate)}` : ""}
                          </p>
                        )}
                      </div>
                      {doc.url && (
                        <a
                          href={doc.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-medium text-primary-600 hover:underline dark:text-primary-300"
                        >
                          Open File
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {activeTab === "engagements" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800 dark:text-white">
              Sourcing Engagements
            </h3>
            <PermissionLock allowed={canUpdate} reason="Requires MACHINERY_OPERATOR_UPDATE.">
              <button
                type="button"
                onClick={() => setEngModal(true)}
                className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
              >
                <IconPlus size={15} />
                <span>Record Engagement</span>
              </button>
            </PermissionLock>
          </div>

          {!canHistory ? (
            <p className="rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500 dark:border-slate-700/60 dark:bg-[#1C2536]">
              Requires <code className="font-mono">MACHINERY_OPERATOR_HISTORY_VIEW</code>.
            </p>
          ) : loadingEngagements ? (
            <p className="p-6 text-center text-xs text-slate-500">Loading engagements...</p>
          ) : engagements.length === 0 ? (
            <p className="rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500 dark:border-slate-700/60 dark:bg-[#1C2536]">
              No engagements recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white dark:divide-slate-700/60 dark:border-slate-700/60 dark:bg-[#1C2536]">
              {engagements.map((eng) => (
                <div
                  key={eng.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        label={eng.status}
                        tone={eng.status === "OPEN" ? "emerald" : "slate"}
                        size="xs"
                      />
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {formatText(eng.sourceKind)}
                      </span>
                      {eng.siteCode && (
                        <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10.5px] dark:bg-slate-800">
                          {eng.siteCode}
                        </code>
                      )}
                      {eng.contractorCode && (
                        <span className="text-slate-500">Contractor: {eng.contractorCode}</span>
                      )}
                      {eng.machineCode && (
                        <span className="text-slate-500">Machine: {eng.machineCode}</span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Started: {eng.engagementStartDate ? formatDate(eng.engagementStartDate) : "—"}
                      {eng.closedAt ? ` • Closed: ${formatDate(eng.closedAt)}` : ""}
                      {eng.closeReason ? ` • ${eng.closeReason}` : ""}
                    </p>
                  </div>
                  {eng.status === "OPEN" && canUpdate && (
                    <button
                      type="button"
                      onClick={() => {
                        setCloseReason("");
                        setCloseEng(eng);
                      }}
                      className="btn btn-outline btn-xs text-rose-600 inline-flex items-center gap-1"
                    >
                      <IconX size={13} />
                      <span>Close</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {(activeTab === "history" ||
        activeTab === "work-history" ||
        activeTab === "work-summary") && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-[#1C2536] dark:text-slate-400">
          Phase 2 view ({TABS.find((t) => t.key === activeTab)?.label}) is ready to wire next
          using the connected API helpers in <code className="font-mono">machineryBooking.api.js</code>.
        </div>
      )}

      {/* Edit Profile Modal */}
      <ModalBasic isOpen={editOpen} onClose={() => setEditOpen(false)} title="Edit Operator Profile" size="md">
        <form onSubmit={handleSaveEdit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              label="Date of Birth"
              type="date"
              value={editForm.dateOfBirth || ""}
              onChange={(e) => setEditForm((s) => ({ ...s, dateOfBirth: e.target.value }))}
            />
            <InputField
              label="Experience Start Date"
              type="date"
              value={editForm.experienceStartDate || ""}
              onChange={(e) => setEditForm((s) => ({ ...s, experienceStartDate: e.target.value }))}
            />
          </div>
          <TextareaField
            label="Current Address"
            rows={2}
            value={editForm.currentAddress || ""}
            onChange={(e) => setEditForm((s) => ({ ...s, currentAddress: e.target.value }))}
          />
          <TextareaField
            label="Permanent Address"
            rows={2}
            value={editForm.permanentAddress || ""}
            onChange={(e) => setEditForm((s) => ({ ...s, permanentAddress: e.target.value }))}
          />
          <TextareaField
            label="Notes"
            rows={2}
            value={editForm.notes || ""}
            onChange={(e) => setEditForm((s) => ({ ...s, notes: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditOpen(false)} className="btn btn-outline btn-sm">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn btn-primary btn-sm">
              {submitting ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Eligibility Modal */}
      <ModalBasic isOpen={eligOpen} onClose={() => setEligOpen(false)} title={`Set Operator ${eligTarget}`} size="sm">
        <form onSubmit={handleEligibilitySubmit} className="p-5 space-y-4">
          <TextareaField
            label="Reason (min 10 characters)"
            required
            rows={3}
            value={eligReason}
            onChange={(e) => setEligReason(e.target.value)}
            placeholder="Explain why company-wide eligibility is changing..."
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEligOpen(false)} className="btn btn-outline btn-sm">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || eligReason.trim().length < 10}
              className="btn btn-primary btn-sm"
            >
              Confirm
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Site Suspend / Reinstate Modal */}
      <ModalBasic
        isOpen={Boolean(siteModal)}
        onClose={() => setSiteModal(null)}
        title={siteModal === "suspend" ? "Suspend Operator at Site" : "Reinstate Operator at Site"}
        size="sm"
      >
        <form onSubmit={handleSiteAction} className="p-5 space-y-4">
          <SelectField
            label="Site"
            required
            value={siteId || sites[0]?.id || ""}
            onChange={(e) => setSiteId(e.target.value)}
            options={sites.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
          />
          <TextareaField
            label="Reason (min 10 characters)"
            required
            rows={3}
            value={siteReason}
            onChange={(e) => setSiteReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSiteModal(null)} className="btn btn-outline btn-sm">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || siteReason.trim().length < 10}
              className={`btn btn-sm ${siteModal === "suspend" ? "btn-danger" : "btn-primary"}`}
            >
              Confirm
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Record Engagement Modal */}
      <ModalBasic isOpen={engModal} onClose={() => setEngModal(false)} title="Record New Engagement" size="md">
        <form onSubmit={handleRecordEngagement} className="p-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SelectField
              label="Source Kind"
              required
              options={SOURCE_KIND_OPTIONS}
              value={engForm.sourceKind}
              onChange={(e) => setEngForm((s) => ({ ...s, sourceKind: e.target.value }))}
            />
            <SelectField
              label="Site"
              required
              value={engForm.siteId || sites[0]?.id || ""}
              onChange={(e) => setEngForm((s) => ({ ...s, siteId: e.target.value }))}
              options={sites.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
            />
            <SelectField
              label="Managing Dept"
              required
              value={engForm.managingDepartmentId || machineryDepartments[0]?.id || ""}
              onChange={(e) => setEngForm((s) => ({ ...s, managingDepartmentId: e.target.value }))}
              options={machineryDepartments.map((d) => ({ value: d.id, label: `${d.name} (${d.code})` }))}
            />
            {engForm.sourceKind === "CONTRACTOR_SUPPLIED" && (
              <SelectField
                label="Contractor"
                required
                value={engForm.contractorId}
                onChange={(e) => setEngForm((s) => ({ ...s, contractorId: e.target.value }))}
                options={[
                  { value: "", label: "Select contractor..." },
                  ...contractors.map((c) => ({ value: c.id, label: `${c.name}${c.code ? ` (${c.code})` : ""}` })),
                ]}
              />
            )}
            {engForm.sourceKind === "MACHINE_SUPPLIED" && (
              <SelectField
                label="Machine"
                required
                value={engForm.machineId}
                onChange={(e) => setEngForm((s) => ({ ...s, machineId: e.target.value }))}
                options={[
                  { value: "", label: "Select machine..." },
                  ...machines.map((m) => ({ value: m.id, label: `${m.name} (${m.code})` })),
                ]}
              />
            )}
            <InputField
              label="Start Date"
              type="date"
              value={engForm.engagementStartDate}
              onChange={(e) => setEngForm((s) => ({ ...s, engagementStartDate: e.target.value }))}
            />
            <InputField
              label="End Date"
              type="date"
              value={engForm.engagementEndDate}
              onChange={(e) => setEngForm((s) => ({ ...s, engagementEndDate: e.target.value }))}
            />
          </div>
          <InputField
            label="Supersede Reason (if replacing open engagement, min 5 chars)"
            value={engForm.supersedeReason}
            onChange={(e) => setEngForm((s) => ({ ...s, supersedeReason: e.target.value }))}
          />
          <TextareaField
            label="Remarks"
            rows={2}
            value={engForm.remarks}
            onChange={(e) => setEngForm((s) => ({ ...s, remarks: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEngModal(false)} className="btn btn-outline btn-sm">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn btn-primary btn-sm">
              Save Engagement
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Close Engagement Modal */}
      <ModalBasic isOpen={Boolean(closeEng)} onClose={() => setCloseEng(null)} title="Close Engagement" size="sm">
        <form onSubmit={handleCloseEngagement} className="p-5 space-y-4">
          <TextareaField
            label="Close Reason (min 5 characters)"
            required
            rows={3}
            value={closeReason}
            onChange={(e) => setCloseReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCloseEng(null)} className="btn btn-outline btn-sm">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || closeReason.trim().length < 5}
              className="btn btn-danger btn-sm"
            >
              Close Engagement
            </button>
          </div>
        </form>
      </ModalBasic>
    </div>
  );
}
