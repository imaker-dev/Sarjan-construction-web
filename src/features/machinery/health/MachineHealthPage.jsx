import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  IconBook,
  IconCheck,
  IconClipboardList,
  IconDownload,
  IconFileCheck,
  IconFileText,
  IconGitBranch,
  IconLayoutGrid,
  IconPlus,
  IconRefresh,
  IconSend,
  IconShieldCheck,
  IconStack2,
  IconTrendingUp,
  IconUpload,
  IconX,
} from "@tabler/icons-react";
import { toast } from "sonner";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import SlidingTabs from "@components/ui/SlidingTabs";
import DataTable from "@components/ui/DataTable";
import ListFilterBar from "@components/ui/ListFilterBar";
import ModalBasic from "@components/ui/ModalBasic";
import RefreshButton from "@components/ui/RefreshButton";
import StatusBadge from "@components/ui/StatusBadge";
import EntityLink from "@components/ui/EntityLink";
import PermissionLock from "@components/ui/PermissionLock";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import MachineryActionConfirmModal from "../components/MachineryActionConfirmModal";
import {
  fetchHealthLibrary,
  listChecklistTemplates,
  listHealthDocRequirements,
  listHealthOverrides,
} from "@store/slices/machineryHealth.slice";
import { listMachineryCategories, listMachineryDocumentTypes } from "@store/slices/machinery.slice";
import machineryHealthApi from "@store/api/machineryHealth.api";
import useAccess from "@hooks/useAccess";
import { PERMISSIONS } from "@constants/permissions";
import { extractApiError } from "@utils/error.handlers";
import { formatText } from "@utils/text.utils";

const PURPOSE_OPTIONS = [
  { value: "PRE_USE", label: "Pre-Use" },
  { value: "INITIAL_RECEIPT", label: "Initial Receipt" },
  { value: "PERIODIC", label: "Periodic" },
  { value: "POST_REPAIR", label: "Post Repair" },
  { value: "RELOCATION_REASSEMBLY", label: "Relocation / Reassembly" },
];

const SCOPE_LEVEL_OPTIONS = [
  { value: "COMMON", label: "Common (All)" },
  { value: "CATEGORY", label: "Category" },
  { value: "MODEL", label: "Model" },
  { value: "SITE", label: "Site" },
  { value: "MACHINE", label: "Machine" },
];

export default function MachineHealthPage() {
  const dispatch = useDispatch();
  const { can } = useAccess();
  const canConfigure = can({ permissions: [PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE] });

  const {
    library,
    coverageMatrix,
    upgrades,
    isLoadingLibrary,
    templates,
    isLoadingTemplates,
    overrides,
    isLoadingOverrides,
    docRequirements,
    isLoadingDocRequirements,
  } = useSelector((state) => state.machineryHealth);

  const { categories, documentTypes } = useSelector((state) => state.machinery);

  const [tab, setTab] = useState("library");
  const [importing, setImporting] = useState(false);
  const [bulkPublishing, setBulkPublishing] = useState(false);
  const [retireTemplateTarget, setRetireTemplateTarget] = useState(null);
  const [overrideAction, setOverrideAction] = useState(null); // { ov, decision }
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Template filters
  const [tplSearch, setTplSearch] = useState("");
  const [tplStatusFilter, setTplStatusFilter] = useState("ALL");
  const [tplPurposeFilter, setTplPurposeFilter] = useState("ALL");
  const [tplScopeFilter, setTplScopeFilter] = useState("ALL");

  // Modals
  const [templateModal, setTemplateModal] = useState(false);
  const [tplForm, setTplForm] = useState({
    key: "",
    name: "",
    purpose: "PRE_USE",
    scopeLevel: "COMMON",
    categoryId: "",
    intervalDays: "",
    itemKey: "visual_walkaround",
    itemCheck: "General walkaround inspection complete",
    severity: "MAJOR",
    competency: "TRAINED_INSPECTOR",
  });

  const [weakeningModal, setWeakeningModal] = useState({
    open: false,
    templateId: null,
    revision: 1,
    notes: "",
  });

  const [docReqModal, setDocReqModal] = useState(false);
  const [docReqForm, setDocReqForm] = useState({
    documentTypeId: "",
    categoryId: "",
    requiredAtStage: "REGISTRATION",
    verificationRequired: true,
    blocking: false,
    reminderLeadDays: 30,
  });

  const buildTemplateParams = useCallback(
    () => ({
      limit: 200,
      ...(tplStatusFilter !== "ALL" ? { status: tplStatusFilter } : {}),
      ...(tplPurposeFilter !== "ALL" ? { purpose: tplPurposeFilter } : {}),
      ...(tplScopeFilter !== "ALL" ? { scopeLevel: tplScopeFilter } : {}),
    }),
    [tplStatusFilter, tplPurposeFilter, tplScopeFilter],
  );

  const loadAll = useCallback(() => {
    dispatch(fetchHealthLibrary());
    dispatch(listChecklistTemplates(buildTemplateParams()));
    dispatch(listHealthOverrides({ limit: 50 }));
    dispatch(listHealthDocRequirements({ limit: 50 }));
    dispatch(listMachineryCategories());
    dispatch(listMachineryDocumentTypes());
  }, [dispatch, buildTemplateParams]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleImportLibrary = async () => {
    setImporting(true);
    try {
      const res = await machineryHealthApi.importLibraryApi({
        idempotencyKey: `web-lib-${Date.now()}`,
      });
      toast.success(`Imported ${res.data?.importedCount ?? 0} starter draft template(s)`);
      loadAll();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to import starter library"));
    } finally {
      setImporting(false);
    }
  };

  const handleCreateTemplate = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        key: tplForm.key.trim(),
        name: tplForm.name.trim(),
        purpose: tplForm.purpose,
        scopeLevel: tplForm.scopeLevel,
        ...(tplForm.scopeLevel === "CATEGORY" && tplForm.categoryId
          ? { categoryId: tplForm.categoryId }
          : {}),
        ...(tplForm.intervalDays
          ? {
              recurrenceJson: {
                intervalDays: Number(tplForm.intervalDays),
                triggers: ["CALENDAR"],
              },
            }
          : { recurrenceJson: null }),
        items: [
          {
            key: tplForm.itemKey.trim(),
            section: "general",
            check: tplForm.itemCheck.trim(),
            responseType: "PASS_FAIL",
            required: true,
            naAllowed: false,
            severity: tplForm.severity,
            competency: tplForm.competency || "TRAINED_INSPECTOR",
            holdEffect: tplForm.severity === "CRITICAL" ? "ON_FAIL" : "NONE",
          },
        ],
      };
      await machineryHealthApi.createTemplateApi(payload);
      toast.success("Checklist template created as DRAFT");
      setTemplateModal(false);
      dispatch(listChecklistTemplates(buildTemplateParams()));
    } catch (err) {
      toast.error(extractApiError(err, "Failed to create template"));
    }
  };

  const handlePublishTemplate = useCallback(
    async (tpl) => {
      try {
        await machineryHealthApi.publishTemplateApi({
          id: tpl.id,
          expectedVersion: tpl.version ?? 1,
        });
        toast.success(`Published ${tpl.name}`);
        dispatch(listChecklistTemplates(buildTemplateParams()));
      } catch (err) {
        const code = err?.response?.data?.error?.code;
        if (code === "MACHINERY_WEAKENING_REVIEW_REQUIRED") {
          toast.warning("Weakening detected — independent review required before publishing");
          setWeakeningModal({
            open: true,
            templateId: tpl.id,
            revision: tpl.status === "DRAFT" ? 0 : (tpl.latestRevision ?? 0) + 1,
            notes: "",
          });
        } else {
          toast.error(extractApiError(err, "Failed to publish template"));
        }
      }
    },
    [dispatch]
  );

  const filteredTemplates = useMemo(() => {
    const term = tplSearch.trim().toLowerCase();
    return templates.filter((t) => {
      if (tplStatusFilter !== "ALL" && t.status !== tplStatusFilter) return false;
      if (tplPurposeFilter !== "ALL" && t.purpose !== tplPurposeFilter) return false;
      if (tplScopeFilter !== "ALL" && t.scopeLevel !== tplScopeFilter) return false;
      if (term) {
        const hay = `${t.name || ""} ${t.key || ""} ${t.purpose || ""}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [templates, tplSearch, tplStatusFilter, tplPurposeFilter, tplScopeFilter]);

  const draftTemplates = useMemo(
    () => filteredTemplates.filter((t) => t.status === "DRAFT"),
    [filteredTemplates]
  );

  const handleBulkPublish = async () => {
    if (!draftTemplates.length) return;
    setBulkPublishing(true);
    let published = 0;
    let failed = 0;
    let firstError = "";
    try {
      for (const tpl of draftTemplates) {
        try {
          await machineryHealthApi.publishTemplateApi({
            id: tpl.id,
            expectedVersion: tpl.version ?? 1,
          });
          published += 1;
        } catch (err) {
          failed += 1;
          if (!firstError) {
            firstError = extractApiError(err, `Failed on ${tpl.name}`);
          }
        }
      }
      if (published > 0) {
        toast.success(`Published ${published} draft template(s)`);
      }
      if (failed > 0) {
        toast.warning(`${failed} template(s) failed to publish: ${firstError}`);
      }
      dispatch(listChecklistTemplates(buildTemplateParams()));
    } finally {
      setBulkPublishing(false);
    }
  };

  const handleSubmitWeakeningReview = async (e) => {
    e.preventDefault();
    try {
      await machineryHealthApi.submitWeakeningReviewApi({
        id: weakeningModal.templateId,
        revision: weakeningModal.revision,
        notes: weakeningModal.notes.trim(),
      });
      toast.success("Weakening review recorded — you can now publish");
      setWeakeningModal({ open: false, templateId: null, revision: 1, notes: "" });
    } catch (err) {
      toast.error(extractApiError(err, "Failed to record weakening review"));
    }
  };

  const confirmReviewOverride = useCallback(
    async (notes) => {
      if (!overrideAction) return;
      setConfirmBusy(true);
      try {
        const { ov, decision } = overrideAction;
        await machineryHealthApi.reviewOverrideApi({
          id: ov.id,
          decision,
          notes,
          expectedVersion: ov.version ?? 0,
        });
        toast.success(`Override ${decision.toLowerCase()}`);
        setOverrideAction(null);
        dispatch(listHealthOverrides({ limit: 50 }));
      } catch (err) {
        toast.error(extractApiError(err, "Failed to review override"));
      } finally {
        setConfirmBusy(false);
      }
    },
    [dispatch, overrideAction]
  );

  const confirmRetireTemplate = useCallback(
    async (reason) => {
      if (!retireTemplateTarget) return;
      setConfirmBusy(true);
      try {
        await machineryHealthApi.retireTemplateApi({
          id: retireTemplateTarget.id,
          expectedVersion: retireTemplateTarget.version ?? 0,
          reason,
        });
        toast.success("Template retired");
        setRetireTemplateTarget(null);
        dispatch(listChecklistTemplates(buildTemplateParams()));
      } catch (err) {
        toast.error(extractApiError(err, "Failed to retire template"));
      } finally {
        setConfirmBusy(false);
      }
    },
    [dispatch, retireTemplateTarget]
  );

  const handleCreateDocReq = async (e) => {
    e.preventDefault();
    try {
      await machineryHealthApi.createDocRequirementApi({
        documentTypeId: docReqForm.documentTypeId,
        ...(docReqForm.categoryId ? { categoryId: docReqForm.categoryId } : {}),
        requiredAtStage: docReqForm.requiredAtStage,
        verificationRequired: Boolean(docReqForm.verificationRequired),
        blocking: Boolean(docReqForm.blocking),
        reminderLeadDays: Number(docReqForm.reminderLeadDays) || 30,
      });
      toast.success("Document requirement created as DRAFT");
      setDocReqModal(false);
      dispatch(listHealthDocRequirements({ limit: 50 }));
    } catch (err) {
      toast.error(extractApiError(err, "Failed to create document requirement"));
    }
  };

  const handleActivateDocReq = useCallback(
    async (req) => {
      try {
        await machineryHealthApi.updateDocRequirementApi({
          id: req.id,
          values: { status: "ACTIVE", expectedVersion: req.version ?? 0 },
        });
        toast.success("Document requirement activated");
        dispatch(listHealthDocRequirements({ limit: 50 }));
      } catch (err) {
        toast.error(extractApiError(err, "Failed to activate requirement"));
      }
    },
    [dispatch]
  );

  const templateColumns = useMemo(
    () => [
      {
        key: "name",
        header: "Template",
        render: (t) => (
          <div>
            <span className="font-semibold text-xs block">{t.name}</span>
            <span className="font-mono text-[11px] text-slate-400">{t.key}</span>
          </div>
        ),
      },
      {
        key: "purpose",
        header: "Purpose & Scope",
        render: (t) => (
          <div className="flex flex-wrap items-center gap-1">
            <StatusBadge label={formatText(t.purpose)} tone="indigo" size="xs" />
            <StatusBadge label={formatText(t.scopeLevel)} tone="blue" size="xs" />
          </div>
        ),
      },
      {
        key: "category",
        header: "Category",
        render: (t) =>
          t.category?.id ? (
            <EntityLink type="machineryCategory" id={t.category.id} className="text-xs font-medium">
              {t.category.name}
            </EntityLink>
          ) : (
            <span className="text-xs text-slate-400">All / Global</span>
          ),
      },
      {
        key: "revision",
        header: "Version",
        render: (t) => (
          <span className="font-mono text-xs">Version {t.latestRevision ?? 1}</span>
        ),
      },
      {
        key: "status",
        header: "Status",
        render: (t) => (
          <StatusBadge
            label={formatText(t.status || "DRAFT")}
            tone={t.status === "PUBLISHED" ? "emerald" : t.status === "RETIRED" ? "rose" : "slate"}
            size="xs"
          />
        ),
      },
    ],
    []
  );

  const templateActions = useMemo(
    () => [
      {
        label: "Publish",
        icon: IconCheck,
        hidden: (t) => t.status !== "DRAFT",
        locked: () => !canConfigure,
        lockReason: "Requires permission to publish checklist templates.",
        onClick: handlePublishTemplate,
      },
      {
        label: "Create New Draft Version",
        icon: IconGitBranch,
        hidden: (t) => t.status !== "PUBLISHED",
        locked: () => !canConfigure,
        lockReason: "Requires permission to edit checklist templates.",
        onClick: async (t) => {
          try {
            await machineryHealthApi.openRevisionApi({ id: t.id, expectedVersion: t.version ?? 0 });
            toast.success("Revision draft opened");
            dispatch(listChecklistTemplates(buildTemplateParams()));
          } catch (err) {
            toast.error(extractApiError(err, "Failed to open revision"));
          }
        },
      },
      {
        label: "Retire Template",
        icon: IconX,
        danger: true,
        hidden: (t) => t.status === "RETIRED",
        locked: () => !canConfigure,
        lockReason: "Requires permission to retire checklist templates.",
        onClick: (t) => setRetireTemplateTarget(t),
      },
    ],
    [canConfigure, dispatch, handlePublishTemplate]
  );

  const overrideColumns = useMemo(
    () => [
      {
        key: "itemKey",
        header: "Item & Action",
        render: (o) => (
          <div>
            <span className="font-mono font-semibold text-xs block">{o.itemKey}</span>
            <StatusBadge label={o.action} tone="indigo" size="xs" className="mt-0.5" />
          </div>
        ),
      },
      {
        key: "criticalityClass",
        header: "Class",
        render: (o) => (
          <StatusBadge
            label={formatText(o.criticalityClass || "STANDARD")}
            tone={o.criticalityClass === "CRITICAL_REVIEW" ? "rose" : "slate"}
            size="xs"
          />
        ),
      },
      {
        key: "reason",
        header: "Reason",
        render: (o) => <span className="text-xs text-slate-500">{o.reason || "—"}</span>,
      },
      {
        key: "status",
        header: "Status",
        render: (o) => (
          <StatusBadge
            label={formatText(o.status)}
            tone={o.status === "APPROVED" ? "emerald" : o.status === "REJECTED" ? "rose" : "amber"}
            size="xs"
          />
        ),
      },
    ],
    []
  );

  const overrideActions = useMemo(
    () => [
      {
        label: "Submit for Review",
        icon: IconSend,
        hidden: (o) => o.status !== "DRAFT",
        onClick: async (o) => {
          try {
            await machineryHealthApi.submitOverrideApi({
              id: o.id,
              expectedVersion: o.version ?? 0,
            });
            toast.success("Override submitted");
            dispatch(listHealthOverrides({ limit: 50 }));
          } catch (err) {
            toast.error(extractApiError(err, "Failed to submit override"));
          }
        },
      },
      {
        label: "Approve",
        icon: IconCheck,
        hidden: (o) => o.status === "APPROVED" || o.status === "REJECTED",
        onClick: (o) => setOverrideAction({ ov: o, decision: "APPROVED" }),
      },
      {
        label: "Reject",
        icon: IconX,
        danger: true,
        hidden: (o) => o.status === "APPROVED" || o.status === "REJECTED",
        onClick: (o) => setOverrideAction({ ov: o, decision: "REJECTED" }),
      },
    ],
    [dispatch]
  );

  return (
    <div className="space-y-6 pb-12">
      <PageHeaderBanner
        title="Machine Health Configuration"
        breadcrumbs={[
          { label: "Machinery", to: "/machinery" },
          { label: "Health & Checklists" },
        ]}
      />

      <div className="space-y-4">
        <SlidingTabs
          variant="underline"
          ariaLabel="Machine health sections"
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "library", label: "Built-in Templates", icon: IconBook },
            { value: "templates", label: "Checklist Templates", badge: templates.length, icon: IconClipboardList },
            { value: "overrides", label: "Checklist Exceptions", badge: overrides.length, icon: IconShieldCheck },
            { value: "docReqs", label: "Document Requirements", badge: docRequirements.length, icon: IconFileCheck },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          {canConfigure && tab === "library" && (
            <>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await machineryHealthApi.reconcileLibraryApi();
                    toast.success("Library provisions reconciled");
                    loadAll();
                  } catch (err) {
                    toast.error(extractApiError(err, "Failed to reconcile provisions"));
                  }
                }}
                className="btn btn-outline btn-sm h-9 inline-flex items-center gap-1.5"
              >
                <IconRefresh size={15} />
                <span>Sync Default Rules</span>
              </button>
              <button
                type="button"
                onClick={handleImportLibrary}
                disabled={importing}
                className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
              >
                <IconDownload size={15} />
                <span>{importing ? "Importing..." : "Import Built-in Templates"}</span>
              </button>
            </>
          )}
          {tab === "templates" && (
            <>
              {canConfigure && draftTemplates.length > 0 && (
                <button
                  type="button"
                  onClick={handleBulkPublish}
                  disabled={bulkPublishing}
                  className="btn btn-outline btn-sm h-9 inline-flex items-center gap-1.5"
                >
                  <IconCheck size={15} />
                  <span>
                    {bulkPublishing
                      ? "Publishing..."
                      : `Publish All Drafts (${draftTemplates.length})`}
                  </span>
                </button>
              )}
              <PermissionLock
                allowed={canConfigure}
                permission={PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE}
                reason="Requires permission to create checklist templates."
              >
                <button
                  type="button"
                  onClick={() => setTemplateModal(true)}
                  className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
                >
                  <IconPlus size={15} />
                  <span>New Template</span>
                </button>
              </PermissionLock>
            </>
          )}
          {canConfigure && tab === "docReqs" && (
            <button
              type="button"
              onClick={() => setDocReqModal(true)}
              className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
            >
              <IconPlus size={15} />
              <span>New Requirement</span>
            </button>
          )}
          <RefreshButton
            onClick={loadAll}
            loading={isLoadingLibrary || isLoadingTemplates || isLoadingOverrides || isLoadingDocRequirements}
            className="h-9 w-9 inline-flex items-center justify-center border border-slate-200 dark:border-slate-700/60"
          />
        </div>
      </div>

      {tab === "library" && (() => {
        const sourceEntries = Array.isArray(library?.sources)
          ? library.sources.map((s, i) => [s.key || i, s])
          : library?.sources && typeof library.sources === "object"
          ? Object.entries(library.sources)
          : [];
        const coverageRows = coverageMatrix?.matrix || coverageMatrix?.rows || [];

        return (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536]">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <h3 className="flex items-center gap-2 text-[15px] font-bold text-slate-900 dark:text-white">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                      <IconStack2 size={16} />
                    </span>
                    <span>Starter Sources & Provenance</span>
                  </h3>
                  {sourceEntries.length > 0 && (
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                      {sourceEntries.length} Sources
                    </span>
                  )}
                </div>

                {!sourceEntries.length ? (
                  <p className="text-xs text-slate-400">No starter sources loaded.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {sourceEntries.map(([key, s]) => {
                      const status = String(s.verificationStatus || "UNVERIFIED").toUpperCase();
                      const isVerified = status.includes("VERIFIED");
                      return (
                        <div
                          key={key}
                          className="flex items-center justify-between gap-3 rounded-xl bg-slate-50/70 px-3 py-2.5 dark:bg-slate-800/35"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-500 dark:bg-indigo-500/15 dark:text-indigo-300">
                              <IconFileText size={14} />
                            </span>
                            <span className="font-medium text-slate-700 dark:text-slate-200 leading-snug">
                              {s.title || s.name || key}
                            </span>
                          </div>
                          <StatusBadge
                            label={s.verificationStatus || "UNVERIFIED"}
                            tone={isVerified ? "emerald" : "amber"}
                            size="xs"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] flex flex-col">
                <div className="mb-3">
                  <h3 className="flex items-center gap-2 text-[15px] font-bold text-slate-900 dark:text-white">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                      <IconTrendingUp size={16} />
                    </span>
                    <span>Library Upgrade Status</span>
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 pl-9">
                    Import starter templates to track upgrades.
                  </p>
                </div>

                {!upgrades.length ? (
                  <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
                    <div className="relative mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-500 dark:bg-indigo-500/15 dark:text-indigo-300">
                      <IconFileText size={28} />
                      <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600 text-white">
                        <IconUpload size={14} />
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-800 dark:text-white">
                      No upgrades in progress
                    </h4>
                    <p className="mt-1 max-w-[230px] text-xs text-slate-500 dark:text-slate-400">
                      Import starter templates to track library upgrades and version changes.
                    </p>
                    {canConfigure && (
                      <button
                        type="button"
                        onClick={handleImportLibrary}
                        disabled={importing}
                        className="btn btn-primary btn-sm mt-4 inline-flex items-center gap-1.5"
                      >
                        <IconUpload size={14} />
                        <span>{importing ? "Importing..." : "Import Starter Templates"}</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2 text-xs">
                    {upgrades.map((u, i) => (
                      <div
                        key={u.templateId || i}
                        className="flex items-center justify-between rounded-xl bg-slate-50/70 p-3 dark:bg-slate-800/35"
                      >
                        <span className="font-mono font-medium">{u.templateKey || u.libraryKey}</span>
                        <StatusBadge
                          label={
                            u.currentLibraryVersion && u.importedVersion
                              ? `v${u.importedVersion} → v${u.currentLibraryVersion}`
                              : u.locallyModified
                              ? "Modified"
                              : "Up to date"
                          }
                          tone={u.itemsAddedInLibrary || u.itemsRemovedInLibrary ? "amber" : "indigo"}
                          size="xs"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {coverageRows.length > 0 && (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536]">
                <h3 className="flex items-center gap-2 text-[15px] font-bold text-slate-900 dark:text-white mb-4">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                    <IconLayoutGrid size={16} />
                  </span>
                  <span>Checklist Coverage by Equipment Type</span>
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-700/60 text-left text-slate-500 dark:text-slate-400">
                        <th className="py-2.5 pr-4 font-semibold">Category</th>
                        {PURPOSE_OPTIONS.map((p) => (
                          <th key={p.value} className="py-2.5 px-2 font-semibold">
                            {p.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                      {coverageRows.map((r) => (
                        <tr key={r.categoryKey} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                          <td className="py-2.5 pr-4 font-semibold text-slate-800 dark:text-slate-100">
                            {r.name || r.categoryKey}
                          </td>
                          {PURPOSE_OPTIONS.map((p) => {
                            const cell = r.purposeCoverage?.[p.value] || r.purposes?.[p.value] || "missing";
                            const normalized = String(cell).toLowerCase();
                            return (
                              <td key={p.value} className="py-2.5 px-2">
                                <StatusBadge
                                  label={formatText(cell)}
                                  tone={
                                    normalized === "supported"
                                      ? "emerald"
                                      : normalized === "missing"
                                      ? "amber"
                                      : "slate"
                                  }
                                  size="xs"
                                />
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </div>
        );
      })()}

      {tab === "templates" && (
        <div className="space-y-4">
          <ListFilterBar
            searchValue={tplSearch}
            onSearchChange={setTplSearch}
            searchPlaceholder="Search template name or key..."
            filters={[
              {
                key: "status",
                value: tplStatusFilter,
                onChange: setTplStatusFilter,
                options: [
                  { label: "All Statuses", value: "ALL" },
                  { label: "Draft", value: "DRAFT" },
                  { label: "Published", value: "PUBLISHED" },
                  { label: "Retired", value: "RETIRED" },
                ],
              },
              {
                key: "purpose",
                value: tplPurposeFilter,
                onChange: setTplPurposeFilter,
                options: [
                  { label: "All Purposes", value: "ALL" },
                  ...PURPOSE_OPTIONS,
                ],
              },
              {
                key: "scopeLevel",
                value: tplScopeFilter,
                onChange: setTplScopeFilter,
                options: [
                  { label: "All Scopes", value: "ALL" },
                  { label: "Common", value: "COMMON" },
                  { label: "Category", value: "CATEGORY" },
                  { label: "Model", value: "MODEL" },
                  { label: "Site", value: "SITE" },
                  { label: "Machine", value: "MACHINE" },
                ],
              },
            ]}
            onClear={() => {
              setTplSearch("");
              setTplStatusFilter("ALL");
              setTplPurposeFilter("ALL");
              setTplScopeFilter("ALL");
            }}
            resultCount={filteredTemplates.length}
            totalCount={templates.length}
          />
          <DataTable
            columns={templateColumns}
            data={filteredTemplates}
            actions={templateActions}
            loading={isLoadingTemplates}
            empty={{
              icon: IconClipboardList,
              title: "No Checklist Templates",
              description: "Import starter drafts or create a custom checklist template.",
            }}
          />
        </div>
      )}

      {tab === "overrides" && (
        <DataTable
          columns={overrideColumns}
          data={overrides}
          actions={overrideActions}
          loading={isLoadingOverrides}
          empty={{
            icon: IconShieldCheck,
            title: "No Site/Machine Overrides",
            description: "Overrides proposed for specific sites or machines will appear here.",
          }}
        />
      )}

      {tab === "docReqs" && (
        <DataTable
          columns={[
            {
              key: "documentType",
              header: "Document Type",
              render: (r) => (
                <span className="font-semibold text-xs">
                  {r.documentType?.name || (r.documentTypeKey ? formatText(r.documentTypeKey) : "Document Type")}
                </span>
              ),
            },
            {
              key: "category",
              header: "Category",
              render: (r) =>
                r.category?.id ? (
                  <EntityLink type="machineryCategory" id={r.category.id} className="text-xs font-medium">
                    {r.category.name}
                  </EntityLink>
                ) : (
                  <span className="text-xs text-slate-400">All Categories</span>
                ),
            },
            {
              key: "stage",
              header: "Stage & Blocking",
              render: (r) => (
                <div className="flex gap-1">
                  <StatusBadge label={formatText(r.requiredAtStage)} tone="indigo" size="xs" />
                  {r.blocking && <StatusBadge label="Blocking" tone="rose" size="xs" />}
                </div>
              ),
            },
            {
              key: "status",
              header: "Status",
              render: (r) => (
                <StatusBadge
                  label={formatText(r.status)}
                  tone={r.status === "ACTIVE" ? "emerald" : "slate"}
                  size="xs"
                />
              ),
            },
          ]}
          data={docRequirements}
          actions={[
            {
              label: "Activate",
              icon: IconCheck,
              hidden: (r) => r.status === "ACTIVE",
              locked: () => !canConfigure,
              lockReason: "Requires permission to activate document requirements.",
              onClick: handleActivateDocReq,
            },
          ]}
          loading={isLoadingDocRequirements}
          empty={{
            icon: IconFileCheck,
            title: "No Document Requirements",
            description: "Define mandatory registration or operational documents.",
          }}
        />
      )}

      {/* Create Template Modal */}
      <ModalBasic
        isOpen={templateModal}
        onClose={() => setTemplateModal(false)}
        title="New Checklist Template"
        size="md"
      >
        <form onSubmit={handleCreateTemplate} className="p-6 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              label="Key"
              required
              placeholder="earthmoving_pre_use"
              value={tplForm.key}
              onChange={(e) => setTplForm((p) => ({ ...p, key: e.target.value }))}
            />
            <InputField
              label="Name"
              required
              placeholder="Earthmoving Pre-Use"
              value={tplForm.name}
              onChange={(e) => setTplForm((p) => ({ ...p, name: e.target.value }))}
            />
            <SelectField
              label="Purpose"
              options={PURPOSE_OPTIONS}
              value={tplForm.purpose}
              onChange={(e) => setTplForm((p) => ({ ...p, purpose: e.target.value }))}
            />
            <SelectField
              label="Scope Level"
              options={SCOPE_LEVEL_OPTIONS}
              value={tplForm.scopeLevel}
              onChange={(e) => setTplForm((p) => ({ ...p, scopeLevel: e.target.value }))}
            />
          </div>
          {tplForm.scopeLevel === "CATEGORY" && (
            <SelectField
              label="Category"
              options={categories.map((c) => ({ value: c.id, label: c.name }))}
              value={tplForm.categoryId}
              onChange={(e) => setTplForm((p) => ({ ...p, categoryId: e.target.value }))}
            />
          )}
          <InputField
            type="number"
            label="Calendar Interval (Days, optional)"
            placeholder="e.g. 30"
            value={tplForm.intervalDays}
            onChange={(e) => setTplForm((p) => ({ ...p, intervalDays: e.target.value }))}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SelectField
              label="Required Inspector Competency"
              required
              options={[
                { value: "OPERATOR", label: "Operator" },
                { value: "TRAINED_INSPECTOR", label: "Trained Inspector" },
                { value: "COMPETENT_PERSON", label: "Competent Person" },
                { value: "MANUFACTURER_TECHNICIAN", label: "Manufacturer Technician" },
              ]}
              value={tplForm.competency}
              onChange={(e) => setTplForm((p) => ({ ...p, competency: e.target.value }))}
            />
            <SelectField
              label="Default Item Severity"
              options={[
                { value: "CRITICAL", label: "Critical" },
                { value: "MAJOR", label: "Major" },
                { value: "MINOR", label: "Minor" },
                { value: "ADVISORY", label: "Advisory" },
              ]}
              value={tplForm.severity}
              onChange={(e) => setTplForm((p) => ({ ...p, severity: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              label="Initial Check Key"
              required
              value={tplForm.itemKey}
              onChange={(e) => setTplForm((p) => ({ ...p, itemKey: e.target.value }))}
            />
            <InputField
              label="Initial Check Prompt"
              required
              value={tplForm.itemCheck}
              onChange={(e) => setTplForm((p) => ({ ...p, itemCheck: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTemplateModal(false)} className="btn btn-outline btn-sm">
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Create Draft
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Weakening Review Modal */}
      <ModalBasic
        isOpen={weakeningModal.open}
        onClose={() => setWeakeningModal({ open: false, templateId: null, revision: 1, notes: "" })}
        title="Independent Safety Review"
        size="sm"
      >
        <form onSubmit={handleSubmitWeakeningReview} className="p-6 space-y-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Independent review is required from a different authorized reviewer than the template editor.
          </p>
          <TextareaField
            label="Review Justification (min 10 chars)"
            helperText={`${weakeningModal.notes.trim().length}/10 characters minimum`}
            required
            rows={3}
            value={weakeningModal.notes}
            onChange={(e) => setWeakeningModal((p) => ({ ...p, notes: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setWeakeningModal({ open: false, templateId: null, revision: 1, notes: "" })}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Submit Review
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Document Requirement Modal */}
      <ModalBasic
        isOpen={docReqModal}
        onClose={() => setDocReqModal(false)}
        title="New Document Requirement"
        size="md"
      >
        <form onSubmit={handleCreateDocReq} className="p-6 space-y-4">
          <SelectField
            label="Document Type"
            required
            options={documentTypes.map((d) => ({ value: d.id, label: d.name }))}
            value={docReqForm.documentTypeId}
            onChange={(e) => setDocReqForm((p) => ({ ...p, documentTypeId: e.target.value }))}
          />
          <SelectField
            label="Category (Optional)"
            placeholder="All categories"
            options={categories.map((c) => ({ value: c.id, label: c.name }))}
            value={docReqForm.categoryId}
            onChange={(e) => setDocReqForm((p) => ({ ...p, categoryId: e.target.value }))}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SelectField
              label="Required Stage"
              options={[
                { value: "REGISTRATION", label: "Registration" },
                { value: "OPERATIONAL", label: "Operational" },
              ]}
              value={docReqForm.requiredAtStage}
              onChange={(e) => setDocReqForm((p) => ({ ...p, requiredAtStage: e.target.value }))}
            />
            <InputField
              type="number"
              label="Reminder Lead Days"
              value={docReqForm.reminderLeadDays}
              onChange={(e) => setDocReqForm((p) => ({ ...p, reminderLeadDays: e.target.value }))}
            />
          </div>
          <div className="flex gap-5 text-xs">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={docReqForm.verificationRequired}
                onChange={(e) =>
                  setDocReqForm((p) => ({ ...p, verificationRequired: e.target.checked }))
                }
              />
              <span>Verification Required</span>
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={docReqForm.blocking}
                onChange={(e) => setDocReqForm((p) => ({ ...p, blocking: e.target.checked }))}
              />
              <span>Blocking</span>
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setDocReqModal(false)} className="btn btn-outline btn-sm">
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Create Draft
            </button>
          </div>
        </form>
      </ModalBasic>

      <MachineryActionConfirmModal
        isOpen={Boolean(retireTemplateTarget)}
        onClose={() => setRetireTemplateTarget(null)}
        onConfirm={confirmRetireTemplate}
        title="Retire Checklist Template"
        description={
          retireTemplateTarget
            ? `Retire "${retireTemplateTarget.name}"? It will no longer resolve for future inspections.`
            : ""
        }
        confirmLabel="Retire Template"
        tone="danger"
        requireReason
        reasonMinLength={5}
        loading={confirmBusy}
      />

      <MachineryActionConfirmModal
        isOpen={Boolean(overrideAction)}
        onClose={() => setOverrideAction(null)}
        onConfirm={confirmReviewOverride}
        title={
          overrideAction?.decision === "APPROVED"
            ? "Approve Checklist Override"
            : "Reject Checklist Override"
        }
        description="Provide review notes for this override decision."
        confirmLabel={overrideAction?.decision === "APPROVED" ? "Approve" : "Reject"}
        tone={overrideAction?.decision === "APPROVED" ? "primary" : "danger"}
        requireReason
        reasonMinLength={5}
        loading={confirmBusy}
      />
    </div>
  );
}
