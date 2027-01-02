import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  FileCheck2,
  Files,
  Landmark,
  MapPin,
} from "lucide-react";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import SlidingTabs from "@components/ui/SlidingTabs";
import EntityLink from "@components/ui/EntityLink";
import StatusBadge from "@components/ui/StatusBadge";
import PendingOnboardingCard from "../components/PendingOnboardingCard";
import EntityDocumentsPanel from "../components/EntityDocumentsPanel";
import { ROUTES } from "@constants/routes";
import { useQueryParams } from "@hooks/useQueryParams";
import labourApi from "@store/api/labour.api";
import { toast } from "sonner";
import { extractApiError } from "@utils/error.handlers";
import {
  clearContractorDetails,
  downloadContractorDocument,
  getLabourContractorDetails,
  listContractorDocuments,
  listLabourContractors,
  sendContractorOnboardingReminder,
  uploadContractorDocument,
} from "@store/slices/labour.slice";
import { listProjects } from "@store/slices/project.slice";
import { listSites } from "@store/slices/site.slice";
import { extractList } from "@utils/api.utils";
import { handleResponse } from "@utils/async.utils";
import { downloadFile } from "@utils/download.utils";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";
import { useLabourAccess } from "../labourAccess";

const DAY_MS = 86_400_000;

const formatInr = (value) => {
  if (value === null || value === undefined || value === "") return "—";
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  return `₹ ${num.toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
};

function getValidityBadge(dateValue) {
  if (!dateValue) return null;
  const ts = new Date(dateValue).getTime();
  if (Number.isNaN(ts)) return null;
  const diffDays = (ts - Date.now()) / DAY_MS;
  if (diffDays < 0) return { label: "Expired", tone: "rose" };
  if (diffDays <= 30) return { label: "Expiring ≤ 30d", tone: "amber" };
  return { label: "Valid", tone: "emerald" };
}

const InfoRow = ({ label, value, mono = false, badge = null }) => (
  <div className="flex items-start justify-between gap-4 border-b border-slate-100 py-2.5 text-xs last:border-b-0 dark:border-slate-700/50">
    <span className="shrink-0 text-slate-400 dark:text-slate-500">{label}</span>
    <div className="flex flex-wrap items-center justify-end gap-2 text-right">
      <span
        className={`font-medium text-slate-800 dark:text-slate-100 ${
          mono ? "font-mono tabular-nums" : ""
        }`}
      >
        {value === 0 ? "0" : value || "—"}
      </span>
      {badge && <StatusBadge label={badge.label} tone={badge.tone} size="xs" />}
    </div>
  </div>
);

export default function ContractorDetailsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { get } = useQueryParams();
  const contractorId = get("contractorId");

  const {
    contractorDetails,
    contractors,
    contractorDocuments,
    isFetchingContractorDetails,
    isSendingOnboardingReminder,
    isListingContractorDocuments,
    isUploadingContractorDocument,
  } = useSelector((state) => state.labour);
  const { isReadOnlyViewer, canManageContractors } = useLabourAccess();
  const [activeTab, setActiveTab] = useState("overview");
  const { projectsData } = useSelector((state) => state.project);
  const { sitesData } = useSelector((state) => state.site);

  const projects = useMemo(() => extractList(projectsData), [projectsData]);
  const sites = useMemo(() => extractList(sitesData), [sitesData]);

  const loadDocuments = useCallback(() => {
    if (!contractorId) return;
    dispatch(listContractorDocuments(contractorId));
  }, [dispatch, contractorId]);

  const handleVerifyDocument = useCallback(
    async (doc, status, rejectionReason) => {
      if (!contractorId || !doc?.id) return false;
      try {
        await labourApi.verifyContractorDocumentApi({
          id: contractorId,
          docId: doc.id,
          values: {
            status,
            ...(rejectionReason ? { rejectionReason } : {}),
            ...(doc.version != null ? { expectedVersion: doc.version } : {}),
          },
        });
        toast.success(
          status === "VERIFIED"
            ? "Document verified."
            : "Document rejected.",
        );
        loadDocuments();
        dispatch(getLabourContractorDetails(contractorId));
        return true;
      } catch (err) {
        toast.error(extractApiError(err, "Failed to update document status"));
        return false;
      }
    },
    [contractorId, dispatch, loadDocuments],
  );

  useEffect(() => {
    if (!contractorId) return;
    dispatch(getLabourContractorDetails(contractorId));
    loadDocuments();
    if (projects.length === 0) dispatch(listProjects());
    if (sites.length === 0) dispatch(listSites());
    if (contractors.length === 0) dispatch(listLabourContractors({ limit: 100 }));
    return () => {
      dispatch(clearContractorDetails());
    };
  }, [dispatch, contractorId, loadDocuments, projects.length, sites.length, contractors.length]);

  const handleUploadDocument = useCallback(
    async (formData) => {
      let ok = false;
      await handleResponse(
        dispatch(uploadContractorDocument({ id: contractorId, formData })),
        () => {
          ok = true;
          loadDocuments();
          dispatch(getLabourContractorDetails(contractorId));
        },
      );
      return ok;
    },
    [dispatch, contractorId, loadDocuments],
  );

  const handleDownloadDocument = useCallback(
    async (doc) => {
      await handleResponse(
        dispatch(downloadContractorDocument({ id: contractorId, docId: doc.id })),
        (res) => {
          downloadFile({
            data: res.payload,
            fileName: doc.fileName || doc.title || "document",
          });
        },
      );
    },
    [dispatch, contractorId],
  );

  const c = contractorDetails || {};

  const parentContractorName = useMemo(() => {
    if (!c.parentContractorId) return null;
    if (c.parentContractor?.name) return c.parentContractor.name;
    const match = contractors.find((item) => item.id === c.parentContractorId);
    return match ? `${match.name} (${match.code})` : c.parentContractorId;
  }, [c.parentContractorId, c.parentContractor, contractors]);

  const projectName = useMemo(() => {
    if (!c.projectId) return "—";
    const match = projects.find((p) => p.id === c.projectId);
    return match ? (match.code ? `${match.name} (${match.code})` : match.name) : c.projectId;
  }, [c.projectId, projects]);

  const siteNames = useMemo(() => {
    const ids = Array.isArray(c.siteIds) ? c.siteIds : [];
    if (ids.length === 0) return [];
    return ids.map((id) => {
      const s = sites.find((item) => item.id === id);
      return s ? (s.code ? `${s.name} (${s.code})` : s.name) : id;
    });
  }, [c.siteIds, sites]);

  const reminderSiteOptions = useMemo(() => {
    const ids = Array.isArray(c.siteIds) ? c.siteIds : [];
    return ids.map((id) => {
      const s = sites.find((item) => item.id === id);
      return {
        value: id,
        label: s ? (s.code ? `${s.name} (${s.code})` : s.name) : id,
      };
    });
  }, [c.siteIds, sites]);

  const licenceBadge = getValidityBadge(c.labourLicenceValidUntil);
  const wcBadge = getValidityBadge(c.wcPolicyValidUntil);

  const fullAddress = [c.address, c.city, c.state, c.pincode]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="space-y-5">
      <div>
        <button
          type="button"
          onClick={() => navigate(ROUTES.LABOUR.CONTRACTORS)}
          className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
        >
          <ArrowLeft size={15} />
          <span>Back to Contractors</span>
        </button>
      </div>

      <PageHeaderBanner
        title={c.name || "Contractor Details"}
        description={`${c.code || "—"} · ${c.type ? formatText(c.type) : "Contractor"}`}
        extra={
          c.status && (
            <StatusBadge
              label={formatText(c.status)}
              tone={c.status === "ACTIVE" ? "emerald" : "slate"}
              size="md"
            />
          )
        }
      />

      <SlidingTabs
        variant="pill"
        size="sm"
        ariaLabel="Contractor details sections"
        value={activeTab}
        onChange={setActiveTab}
        tabs={[
          { value: "overview", label: "Overview", icon: Building2 },
          {
            value: "documents",
            label: "Documents",
            badge: contractorDocuments?.items?.length || 0,
            icon: Files,
          },
        ]}
      />

      {activeTab === "documents" ? (
        <EntityDocumentsPanel
          entityType="contractor"
          title="Contractor Documents"
          items={contractorDocuments?.items || []}
          history={contractorDocuments?.history || []}
          loading={isListingContractorDocuments}
          uploading={isUploadingContractorDocument}
          canUpload={canManageContractors && !isReadOnlyViewer}
          canVerify={canManageContractors && !isReadOnlyViewer}
          onUpload={handleUploadDocument}
          onVerify={handleVerifyDocument}
          onFallbackDownload={handleDownloadDocument}
        />
      ) : isFetchingContractorDetails && !contractorDetails ? (
        <div className="rounded-xl border border-slate-200/80 bg-white p-8 text-center text-xs text-slate-400 dark:border-slate-700/60 dark:bg-[#1C2536]">
          Loading contractor details...
        </div>
      ) : (
        <div className="space-y-5">
          <PendingOnboardingCard
            pendingCount={c.onboardingPendingCount ?? 0}
            missingItems={c.onboardingMissing || []}
            siteOptions={reminderSiteOptions}
            loading={isSendingOnboardingReminder}
            onSendReminder={async (values) => {
              const res = await dispatch(
                sendContractorOnboardingReminder({ id: contractorId, values }),
              );
              return !res.error;
            }}
          />

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Card 1: Business & Contact */}
          <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
            <div className="mb-3 flex items-center gap-2">
              <Building2 size={18} className="text-indigo-500" />
              <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                Business &amp; Contact
              </h3>
            </div>

            <InfoRow label="Code" value={c.code} mono />
            <InfoRow label="Name" value={c.name} />
            <InfoRow label="Type" value={c.type ? formatText(c.type) : "—"} />
            {c.type === "SUBCONTRACTOR" && (
              <InfoRow
                label="Parent Contractor"
                value={
                  c.parentContractorId ? (
                    <EntityLink type="contractor" id={c.parentContractorId}>
                      {parentContractorName}
                    </EntityLink>
                  ) : (
                    parentContractorName
                  )
                }
              />
            )}
            <InfoRow label="Contact Person" value={c.contactName} />
            <InfoRow label="Phone" value={c.contactPhone} mono />
            <InfoRow label="Email" value={c.contactEmail} />
            <InfoRow label="Address" value={fullAddress} />
            <InfoRow label="GST Number" value={c.gstNumber} mono />
            <InfoRow label="PAN Number" value={c.panNumber} mono />

            <div className="flex items-start justify-between gap-4 pt-2.5 text-xs">
              <span className="shrink-0 text-slate-400 dark:text-slate-500">
                Trade Categories
              </span>
              <div className="flex flex-wrap justify-end gap-1">
                {Array.isArray(c.tradeCategories) &&
                c.tradeCategories.length > 0 ? (
                  c.tradeCategories.map((t) => (
                    <span
                      key={t}
                      className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {formatText(t)}
                    </span>
                  ))
                ) : (
                  <span className="text-slate-800 dark:text-slate-100">—</span>
                )}
              </div>
            </div>
          </section>

          {/* Card 2: Contract & Site Scope */}
          <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
            <div className="mb-3 flex items-center gap-2">
              <MapPin size={18} className="text-indigo-500" />
              <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                Contract &amp; Site Scope
              </h3>
            </div>

            <InfoRow label="Work Order Ref" value={c.workOrderRef} mono />
            <InfoRow
              label="Project"
              value={
                c.projectId ? (
                  <EntityLink type="project" id={c.projectId}>
                    {projectName}
                  </EntityLink>
                ) : (
                  projectName
                )
              }
            />
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 py-2.5 text-xs dark:border-slate-700/50">
              <span className="shrink-0 text-slate-400 dark:text-slate-500">
                Assigned Sites
              </span>
              <div className="flex flex-wrap justify-end gap-1">
                {siteNames.length === 0 ? (
                  <StatusBadge label="All Sites" tone="indigo" size="xs" />
                ) : (
                  (c.siteIds || []).map((id, idx) => (
                    <EntityLink
                      key={id}
                      type="site"
                      id={id}
                      className="rounded bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                    >
                      {siteNames[idx] || id}
                    </EntityLink>
                  ))
                )}
              </div>
            </div>
            <InfoRow
              label="Contract Start"
              value={c.contractStartDate ? formatDate(c.contractStartDate) : "—"}
            />
            <InfoRow
              label="Contract End"
              value={c.contractEndDate ? formatDate(c.contractEndDate) : "—"}
            />
            <InfoRow
              label="Contract Value"
              value={formatInr(c.contractValue)}
              mono
            />
            <InfoRow
              label="Approved Headcount"
              value={c.approvedHeadcount}
              mono
            />
          </section>

          {/* Card 3: Statutory & Safety Compliance */}
          <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
            <div className="mb-3 flex items-center gap-2">
              <FileCheck2 size={18} className="text-indigo-500" />
              <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                Statutory &amp; Safety Compliance
              </h3>
            </div>

            <InfoRow label="Labour Licence No" value={c.labourLicenceNo} mono />
            <InfoRow
              label="Licence Valid Until"
              value={
                c.labourLicenceValidUntil
                  ? formatDate(c.labourLicenceValidUntil)
                  : "—"
              }
              badge={licenceBadge}
            />
            <InfoRow label="PF Code" value={c.pfCode} mono />
            <InfoRow label="ESIC Code" value={c.esicCode} mono />
            <InfoRow label="WC Policy No" value={c.wcPolicyNo} mono />
            <InfoRow
              label="WC Policy Valid Until"
              value={
                c.wcPolicyValidUntil ? formatDate(c.wcPolicyValidUntil) : "—"
              }
              badge={wcBadge}
            />
          </section>

          {/* Card 4: Bank & Payment Details */}
          <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
            <div className="mb-3 flex items-center gap-2">
              <Landmark size={18} className="text-indigo-500" />
              <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                Bank &amp; Payment Details
              </h3>
            </div>

            <InfoRow label="Account Name" value={c.bankAccountName} />
            <InfoRow label="Account Number" value={c.bankAccountNo} mono />
            <InfoRow label="IFSC Code" value={c.bankIfscCode} mono />
            <InfoRow label="Bank Name" value={c.bankName} />
            <InfoRow
              label="Payment Terms"
              value={
                c.paymentTermsDays != null
                  ? `${c.paymentTermsDays} days`
                  : "—"
              }
            />
          </section>
          </div>
        </div>
      )}
    </div>
  );
}
