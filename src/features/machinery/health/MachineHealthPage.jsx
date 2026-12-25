import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  IconBook,
  IconCheck,
  IconClipboardList,
  IconDownload,
  IconFileCheck,
  IconGitBranch,
  IconPlus,
  IconRefresh,
  IconSend,
  IconShieldCheck,
  IconX,
} from "@tabler/icons-react";
import { toast } from "sonner";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import DataTable from "@components/ui/DataTable";
import ModalBasic from "@components/ui/ModalBasic";
import RefreshButton from "@components/ui/RefreshButton";
import StatusBadge from "@components/ui/StatusBadge";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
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

  const loadAll = useCallback(() => {
    dispatch(fetchHealthLibrary());
    dispatch(listChecklistTemplates({ limit: 50 }));
    dispatch(listHealthOverrides({ limit: 50 }));
    dispatch(listHealthDocRequirements({ limit: 50 }));
    dispatch(listMachineryCategories());
    dispatch(listMachineryDocumentTypes());
  }, [dispatch]);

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
            competency: tplForm.competency,
            holdEffect: tplForm.severity === "CRITICAL" ? "ON_FAIL" : "NONE",
          },
        ],
      };
      await machineryHealthApi.createTemplateApi(payload);
      toast.success("Checklist template created as DRAFT");
      setTemplateModal(false);
      dispatch(listChecklistTemplates({ limit: 50 }));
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
        dispatch(listChecklistTemplates({ limit: 50 }));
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

  const draftTemplates = useMemo(
    () => templates.filter((t) => t.status === "DRAFT"),
    [templates]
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
      dispatch(listChecklistTemplates({ limit: 50 }));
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

  const handleReviewOverride = useCallback(
    async (ov, decision) => {
      try {
        await machineryHealthApi.reviewOverrideApi({
          id: ov.id,
          decision,
          notes: `${decision} via Admin Panel`,
          expectedVersion: ov.version ?? 0,
        });
        toast.success(`Override ${decision.toLowerCase()}`);
        dispatch(listHealthOverrides({ limit: 50 }));
      } catch (err) {
        toast.error(extractApiError(err, "Failed to review override"));
      }
    },
    [dispatch]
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
          <div className="flex gap-1">
            <StatusBadge label={formatText(t.purpose)} tone="indigo" size="xs" />
            <StatusBadge label={formatText(t.scopeLevel)} tone="blue" size="xs" />
          </div>
        ),
      },
      {
        key: "revision",
        header: "Revision",
        render: (t) => <span className="font-mono text-xs">r{t.latestRevision ?? 1}</span>,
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

  const templateActions = useMemo(() => {
    if (!canConfigure) return [];
    return [
      { label: "Publish", icon: IconCheck, onClick: handlePublishTemplate },
      {
        label: "Open Revision Draft",
        icon: IconGitBranch,
        onClick: async (t) => {
          try {
            await machineryHealthApi.openRevisionApi({ id: t.id, expectedVersion: t.version ?? 0 });
            toast.success("Revision draft opened");
            dispatch(listChecklistTemplates({ limit: 50 }));
          } catch (err) {
            toast.error(extractApiError(err, "Failed to open revision"));
          }
        },
      },
      {
        label: "Retire Template",
        icon: IconX,
        danger: true,
        onClick: async (t) => {
          try {
            await machineryHealthApi.retireTemplateApi({
              id: t.id,
              expectedVersion: t.version ?? 0,
              reason: "Retired via Admin Panel",
            });
            toast.success("Template retired");
            dispatch(listChecklistTemplates({ limit: 50 }));
          } catch (err) {
            toast.error(extractApiError(err, "Failed to retire template"));
          }
        },
      },
    ];
  }, [canConfigure, dispatch, handlePublishTemplate]);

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
        onClick: (o) => handleReviewOverride(o, "APPROVED"),
      },
      {
        label: "Reject",
        icon: IconX,
        danger: true,
        onClick: (o) => handleReviewOverride(o, "REJECTED"),
      },
    ],
    [dispatch, handleReviewOverride]
  );

  return (
    <div className="space-y-6 pb-12">
      <PageHeaderBanner
        title="Machine Health Configuration (Phase A)"
        description="Starter library, versioned checklist templates, weakening protection, overrides, and document requirements."
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/60">
          {[
            { key: "library", label: "Starter Library", icon: IconBook },
            { key: "templates", label: `Checklist Templates (${templates.length})`, icon: IconClipboardList },
            { key: "overrides", label: `Overrides (${overrides.length})`, icon: IconShieldCheck },
            { key: "docReqs", label: `Doc Requirements (${docRequirements.length})`, icon: IconFileCheck },
          ].map((t) => {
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

        <div className="flex items-center gap-2">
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
                <span>Reconcile</span>
              </button>
              <button
                type="button"
                onClick={handleImportLibrary}
                disabled={importing}
                className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
              >
                <IconDownload size={15} />
                <span>{importing ? "Importing..." : "Import Starter Drafts"}</span>
              </button>
            </>
          )}
          {canConfigure && tab === "templates" && (
            <>
              {draftTemplates.length > 0 && (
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
              <button
                type="button"
                onClick={() => setTemplateModal(true)}
                className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
              >
                <IconPlus size={15} />
                <span>New Template</span>
              </button>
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

      {tab === "library" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536]">
              <h3 className="text-[15px] font-semibold mb-3">Starter Sources & Provenance</h3>
              {(() => {
                const sourceEntries = Array.isArray(library?.sources)
                  ? library.sources.map((s, i) => [s.key || i, s])
                  : library?.sources && typeof library.sources === "object"
                  ? Object.entries(library.sources)
                  : [];
                if (!sourceEntries.length) {
                  return <p className="text-xs text-slate-400">No starter sources loaded.</p>;
                }
                return (
                  <div className="space-y-2 text-xs">
                    {sourceEntries.map(([key, s]) => (
                      <div
                        key={key}
                        className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700/60 p-3"
                      >
                        <span className="font-medium">{s.title || s.name || key}</span>
                        <StatusBadge
                          label={s.verificationStatus || "UNVERIFIED"}
                          tone={s.verificationStatus === "VERIFIED" ? "emerald" : "amber"}
                          size="xs"
                        />
                      </div>
                    ))}
                  </div>
                );
              })()}
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536]">
              <h3 className="text-[15px] font-semibold mb-3">Library Upgrade Status</h3>
              {!upgrades.length ? (
                <p className="text-xs text-slate-400">Import starter templates to track upgrades.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {upgrades.map((u, i) => (
                    <div
                      key={u.templateId || i}
                      className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700/60 p-3"
                    >
                      <span className="font-mono">{u.templateKey || u.libraryKey}</span>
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

          {(coverageMatrix?.matrix?.length > 0 || coverageMatrix?.rows?.length > 0) && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] overflow-x-auto">
              <h3 className="text-[15px] font-semibold mb-3">Category × Purpose Coverage Matrix</h3>
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700/60 text-left">
                    <th className="py-2 pr-4">Category</th>
                    {PURPOSE_OPTIONS.map((p) => (
                      <th key={p.value} className="py-2 px-2">
                        {p.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                  {(coverageMatrix.matrix || coverageMatrix.rows || []).map((r) => (
                    <tr key={r.categoryKey}>
                      <td className="py-2.5 pr-4 font-semibold">{r.name || r.categoryKey}</td>
                      {PURPOSE_OPTIONS.map((p) => {
                        const cell = r.purposeCoverage?.[p.value] || r.purposes?.[p.value] || "missing";
                        return (
                          <td key={p.value} className="py-2.5 px-2">
                            <StatusBadge
                              label={formatText(cell)}
                              tone={cell === "supported" ? "emerald" : cell === "missing" ? "amber" : "slate"}
                              size="xs"
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </div>
      )}

      {tab === "templates" && (
        <DataTable
          columns={templateColumns}
          data={templates}
          actions={templateActions}
          loading={isLoadingTemplates}
          empty={{
            icon: IconClipboardList,
            title: "No Checklist Templates",
            description: "Import starter drafts or create a custom checklist template.",
          }}
        />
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
                  {r.documentType?.name || r.documentTypeId}
                </span>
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
          actions={
            canConfigure
              ? [{ label: "Activate", icon: IconCheck, onClick: handleActivateDocReq }]
              : []
          }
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
          <SelectField
            label="Required Inspector Competency"
            options={[
              { value: "OPERATOR", label: "Operator" },
              { value: "TRAINED_INSPECTOR", label: "Trained Inspector" },
              { value: "COMPETENT_PERSON", label: "Competent Person" },
              { value: "MANUFACTURER_TECHNICIAN", label: "Manufacturer Technician" },
            ]}
            value={tplForm.competency}
            onChange={(e) => setTplForm((p) => ({ ...p, competency: e.target.value }))}
          />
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
        title="Independent Weakening Review"
        size="sm"
      >
        <form onSubmit={handleSubmitWeakeningReview} className="p-6 space-y-4">
          <p className="text-xs text-slate-500">
            Requires <code className="font-mono">MACHINERY_CHECKLIST_CRITICAL_OVERRIDE_REVIEW</code>{" "}
            from a different user than the template editor.
          </p>
          <TextareaField
            label="Review Justification (min 10 chars)"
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
          <div className="grid grid-cols-2 gap-4">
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
    </div>
  );
}
