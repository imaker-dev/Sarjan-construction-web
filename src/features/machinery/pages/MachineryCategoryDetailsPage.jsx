import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  IconArchive,
  IconCertificate,
  IconCheck,
  IconChecklist,
  IconFileText,
  IconHistory,
  IconPlus,
  IconTool,
} from "@tabler/icons-react";
import { toast } from "sonner";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import DataTable from "@components/ui/DataTable";
import RefreshButton from "@components/ui/RefreshButton";
import StatusBadge from "@components/ui/StatusBadge";
import PermissionLock from "@components/ui/PermissionLock";
import EntityLink from "@components/ui/EntityLink";
import MachineryActionConfirmModal from "../components/MachineryActionConfirmModal";
import machineryApi from "@store/api/machinery.api";
import machineryHealthApi from "@store/api/machineryHealth.api";
import machineryComplianceApi from "@store/api/machineryCompliance.api";
import useAccess from "@hooks/useAccess";
import { PERMISSIONS } from "@constants/permissions";
import { ROUTES } from "@constants/routes";
import {
  CATEGORY_STATUS_TONES,
  MACHINE_STATUS_TONES,
} from "../machinery.constants";
import { extractApiError } from "@utils/error.handlers";
import { extractList } from "@utils/api.utils";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";

export default function MachineryCategoryDetailsPage() {
  const { id: categoryId } = useParams();
  const navigate = useNavigate();
  const { can } = useAccess();
  const canConfigure = can({ permissions: [PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE] });
  const canCreateMachine = can({ permissions: [PERMISSIONS.MACHINERY.MACHINE_CREATE] });

  const [tab, setTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState(null);
  const [versions, setVersions] = useState([]);
  const [machines, setMachines] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [docRequirements, setDocRequirements] = useState([]);
  const [examRequirements, setExamRequirements] = useState([]);
  const [busy, setBusy] = useState(false);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);

  const loadData = useCallback(async () => {
    if (!categoryId) return;
    setLoading(true);
    try {
      const [catRes, verRes, machRes, tplRes, docRes, examRes] =
        await Promise.allSettled([
          machineryApi.getCategoryApi(categoryId),
          machineryApi.listCategoryVersionsApi(categoryId),
          machineryApi.listMachinesApi({ categoryId, limit: 100 }),
          machineryHealthApi.listTemplatesApi({ categoryId, limit: 100 }),
          machineryHealthApi.listDocRequirementsApi({ categoryId, limit: 100 }),
          machineryComplianceApi.listExamRequirementsApi({ limit: 100 }),
        ]);

      let cat =
        catRes.status === "fulfilled"
          ? catRes.value.data?.category || catRes.value.data
          : null;

      if (!cat) {
        const listRes = await machineryApi.listCategoriesApi({ limit: 200 });
        const all = extractList(listRes.data, "items");
        cat = all.find((c) => c.id === categoryId) || null;
      }

      setCategory(cat);
      if (verRes.status === "fulfilled") {
        setVersions(extractList(verRes.value.data, "versions"));
      }
      if (machRes.status === "fulfilled") {
        setMachines(extractList(machRes.value.data, "items"));
      }
      if (tplRes.status === "fulfilled") {
        setTemplates(extractList(tplRes.value.data, "items"));
      }
      if (docRes.status === "fulfilled") {
        setDocRequirements(extractList(docRes.value.data, "items"));
      }
      if (examRes.status === "fulfilled") {
        const allExams = extractList(examRes.value.data, "requirements");
        setExamRequirements(
          allExams.filter((ex) => !ex.categoryId || ex.categoryId === categoryId)
        );
      }
    } catch (err) {
      toast.error(extractApiError(err, "Failed to load category details"));
    } finally {
      setLoading(false);
    }
  }, [categoryId]);

  useEffect(() => {
    let active = true;
    if (!categoryId) return undefined;
    Promise.resolve().then(() => {
      if (active) loadData();
    });
    return () => {
      active = false;
    };
  }, [categoryId, loadData]);

  const handlePublish = async () => {
    if (!category) return;
    setBusy(true);
    try {
      const isLocal = category.originType && category.originType !== "COMPANY";
      if (isLocal) {
        await machineryApi.publishLocalCategoryApi({
          id: category.id,
          expectedVersion: category.version ?? 0,
        });
      } else {
        await machineryApi.publishCategoryApi({
          id: category.id,
          expectedVersion: category.version ?? 0,
        });
      }
      toast.success(`Published ${category.name}`);
      loadData();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to publish category"));
    } finally {
      setBusy(false);
    }
  };

  const handleArchive = async () => {
    if (!category) return;
    setBusy(true);
    try {
      await machineryApi.archiveCategoryApi({
        id: category.id,
        expectedVersion: category.version ?? 0,
      });
      toast.success(`Archived ${category.name}`);
      setArchiveConfirmOpen(false);
      loadData();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to archive category"));
    } finally {
      setBusy(false);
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
        loadData();
      } catch (err) {
        toast.error(extractApiError(err, "Failed to publish template"));
      }
    },
    [loadData]
  );

  const descriptorFields = useMemo(() => {
    const raw =
      category?.descriptor?.fields ||
      category?.descriptor?.sections?.[0]?.fields ||
      [];
    return Array.isArray(raw) ? raw : [];
  }, [category]);

  const applicability = category?.descriptor?.applicability || {};
  const hasHourMeter = applicability.hasHourMeter ?? applicability.hourMeter;
  const hasOdometer = applicability.hasOdometer ?? applicability.odometer;
  const hasFuelTank = applicability.hasFuelTank ?? applicability.tank;

  return (
    <div className="space-y-6 pb-12">
      <PageHeaderBanner
        title={category?.name || (loading ? "Loading Category..." : "Category Not Found")}
        breadcrumbs={[
          { label: "Machinery", to: ROUTES.MACHINERY.ROOT },
          { label: "Categories & Setup", to: ROUTES.MACHINERY.CATEGORIES },
          { label: category?.name || "Category Details" },
        ]}
        actions={
          category ? (
            <StatusBadge
              label={formatText(category.status || "DRAFT")}
              tone={CATEGORY_STATUS_TONES[category.status] || "slate"}
              size="md"
            />
          ) : null
        }
      />

      {!loading && !category ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-700/60 dark:bg-[#1C2536]">
          <p className="text-base font-semibold text-slate-800 dark:text-slate-100">
            Category not found
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            This equipment category may have been removed or is outside your access scope.
          </p>
          <button
            type="button"
            onClick={() => navigate(ROUTES.MACHINERY.CATEGORIES)}
            className="btn btn-primary btn-sm mt-4"
          >
            Back to Categories
          </button>
        </div>
      ) : (
        <>

      {/* Quick Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Category details sections"
          className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 dark:bg-slate-800/60"
        >
          {[
            { key: "overview", label: "Overview & Fields", icon: IconFileText },
            { key: "machines", label: `Machines (${machines.length})`, icon: IconTool },
            { key: "checklists", label: `Checklists (${templates.length})`, icon: IconChecklist },
            {
              key: "requirements",
              label: `Docs & Exams (${docRequirements.length + examRequirements.length})`,
              icon: IconCertificate,
            },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.key)}
                className={`motion-underline inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all ${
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

        <div className="flex flex-wrap items-center gap-2">
          {category?.status === "DRAFT" && (
            <PermissionLock
              allowed={canConfigure}
              permission={PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE}
              reason="Requires permission to publish categories."
            >
              <button
                type="button"
                disabled={busy}
                onClick={handlePublish}
                className="btn btn-outline btn-sm h-9 inline-flex items-center gap-1.5"
              >
                <IconCheck size={15} />
                <span>Publish</span>
              </button>
            </PermissionLock>
          )}
          {category && category.status !== "ARCHIVED" && (
            <PermissionLock
              allowed={canConfigure}
              permission={PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE}
              reason="Requires permission to archive categories."
            >
              <button
                type="button"
                disabled={busy}
                onClick={() => setArchiveConfirmOpen(true)}
                className="btn btn-outline btn-sm h-9 text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5"
              >
                <IconArchive size={15} />
                <span>Archive</span>
              </button>
            </PermissionLock>
          )}
          <PermissionLock
            allowed={canCreateMachine}
            permission={PERMISSIONS.MACHINERY.MACHINE_CREATE}
            reason="Requires permission to create machines."
          >
            <button
              type="button"
              onClick={() =>
                navigate(
                  categoryId
                    ? `${ROUTES.MACHINERY.CREATE}?categoryId=${encodeURIComponent(categoryId)}`
                    : ROUTES.MACHINERY.CREATE
                )
              }
              className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
            >
              <IconPlus size={15} />
              <span>Add Machine</span>
            </button>
          </PermissionLock>
          <PermissionLock
            allowed={canConfigure}
            permission={PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE}
            reason="Requires permission to configure checklist templates."
          >
            <button
              type="button"
              onClick={() =>
                navigate(
                  categoryId
                    ? `${ROUTES.MACHINERY.HEALTH}?categoryId=${encodeURIComponent(categoryId)}`
                    : ROUTES.MACHINERY.HEALTH
                )
              }
              className="btn btn-outline btn-sm h-9 inline-flex items-center gap-1.5"
            >
              <IconPlus size={15} />
              <span>Configure Checklists</span>
            </button>
          </PermissionLock>
          <RefreshButton
            onClick={loadData}
            loading={loading}
            className="h-9 w-9 inline-flex items-center justify-center border border-slate-200 dark:border-slate-700/60"
          />
        </div>
      </div>

      {/* Tab 1: Overview & Technical Fields */}
      {tab === "overview" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <section className="lg:col-span-2 space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-4">
              <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                Category Details
              </h3>
              <dl className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-slate-400">Key</dt>
                  <dd className="font-mono font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {category?.key || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Applies To</dt>
                  <dd className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                    {formatText(category?.originType || "COMPANY")}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-slate-400">Description</dt>
                  <dd className="text-slate-700 dark:text-slate-200 mt-0.5">
                    {category?.description || "No description provided."}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-slate-400 mb-1">Tracked Meters & Fuel Tank</dt>
                  <dd className="flex flex-wrap gap-1.5">
                    {hasHourMeter && <StatusBadge label="Hour Meter" tone="blue" size="xs" />}
                    {hasOdometer && <StatusBadge label="Odometer" tone="indigo" size="xs" />}
                    {hasFuelTank && <StatusBadge label="Fuel Tank" tone="amber" size="xs" />}
                    {!hasHourMeter && !hasOdometer && !hasFuelTank && (
                      <span className="text-slate-400">Not configured</span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Source / Library</dt>
                  <dd className="mt-0.5 flex flex-wrap items-center gap-1.5">
                    {category?.libraryKey ? (
                      <>
                        <StatusBadge
                          label={`${category.libraryKey}${category.libraryVersion ? ` v${category.libraryVersion}` : ""}`}
                          tone="indigo"
                          size="xs"
                        />
                        {category.libraryCategoryKey && (
                          <span className="font-mono text-[11px] text-slate-500">
                            {category.libraryCategoryKey}
                          </span>
                        )}
                      </>
                    ) : (
                      <StatusBadge label="Custom Category" tone="slate" size="xs" />
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Review Policy</dt>
                  <dd className="mt-0.5 flex flex-wrap gap-1.5">
                    {category?.reviewPolicy?.requireReview != null ? (
                      <StatusBadge
                        label={category.reviewPolicy.requireReview ? "Review Required" : "No Review Required"}
                        tone={category.reviewPolicy.requireReview ? "emerald" : "slate"}
                        size="xs"
                      />
                    ) : (
                      <span className="text-slate-400">Default</span>
                    )}
                    {category?.reviewPolicy?.allowProvenanceExplanation != null && (
                      <StatusBadge
                        label={category.reviewPolicy.allowProvenanceExplanation ? "Provenance Allowed" : "Provenance Off"}
                        tone="sky"
                        size="xs"
                      />
                    )}
                  </dd>
                </div>
                {category?.archiveReason && (
                  <div className="sm:col-span-2 rounded-lg border border-rose-200 bg-rose-50 p-3 dark:border-rose-500/30 dark:bg-rose-500/10">
                    <dt className="text-rose-600 dark:text-rose-400 font-semibold">Archive Reason</dt>
                    <dd className="text-rose-700 dark:text-rose-300 mt-0.5">{category.archiveReason}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-slate-400">Created</dt>
                  <dd className="font-medium text-slate-700 dark:text-slate-200 mt-0.5 tabular-nums">
                    {category?.createdAt ? formatDate(category.createdAt) : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Last Updated</dt>
                  <dd className="font-medium text-slate-700 dark:text-slate-200 mt-0.5 tabular-nums">
                    {category?.updatedAt ? formatDate(category.updatedAt) : "—"}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-3">
              <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                Technical Specification Fields ({descriptorFields.length})
              </h3>
              {!descriptorFields.length ? (
                <p className="text-xs text-slate-400">
                  No custom technical fields declared for this category.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700/60">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500">
                      <tr>
                        <th className="px-3 py-2">Label</th>
                        <th className="px-3 py-2">Key</th>
                        <th className="px-3 py-2">Type</th>
                        <th className="px-3 py-2">Required</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                      {descriptorFields.map((f, i) => (
                        <tr key={f.key || i}>
                          <td className="px-3 py-2 font-medium">{f.label || f.key}</td>
                          <td className="px-3 py-2 font-mono text-slate-500">{f.key}</td>
                          <td className="px-3 py-2">
                            <StatusBadge label={f.type || "TEXT"} tone="slate" size="xs" />
                          </td>
                          <td className="px-3 py-2">{f.required ? "Yes" : "No"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-3 h-fit">
            <h3 className="text-[15px] font-semibold flex items-center gap-2 text-slate-800 dark:text-white">
              <IconHistory size={16} className="text-indigo-500" />
              <span>Version History ({versions.length})</span>
            </h3>
            {!versions.length ? (
              <p className="text-xs text-slate-400">No published versions yet.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {versions.map((v, i) => (
                  <div
                    key={v.id || i}
                    className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700/60 p-3"
                  >
                    <div>
                      <span className="font-semibold block">
                        Version {v.revision ?? v.version ?? i + 1}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatDate(v.publishedAt || v.createdAt)}
                      </span>
                    </div>
                    <StatusBadge label="Published" tone="emerald" size="xs" />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Tab 2: Machines in this Category */}
      {tab === "machines" && (
        <DataTable
          columns={[
            {
              key: "name",
              header: "Machine",
              render: (m) => (
                <EntityLink type="machine" id={m.id}>
                  <span className="font-semibold text-xs block text-slate-800 dark:text-slate-100">
                    {m.name}
                  </span>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    {m.code}
                  </span>
                </EntityLink>
              ),
            },
            {
              key: "model",
              header: "Make / Model",
              render: (m) => (
                <span className="text-xs text-slate-600 dark:text-slate-300">
                  {[m.manufacturer, m.model].filter(Boolean).join(" ") || "—"}
                </span>
              ),
            },
            {
              key: "ownershipType",
              header: "Ownership",
              render: (m) => (
                <span className="text-xs">{formatText(m.ownershipType || "—")}</span>
              ),
            },
            {
              key: "status",
              header: "Status",
              render: (m) => (
                <StatusBadge
                  label={formatText(m.status || "DRAFT")}
                  tone={MACHINE_STATUS_TONES[m.status] || "slate"}
                  size="xs"
                />
              ),
            },
          ]}
          data={machines}
          loading={loading}
          empty={{
            icon: IconTool,
            title: "No Machines in This Category",
            description: "Machines onboarded under this category will appear here.",
          }}
        />
      )}

      {/* Tab 3: Checklists */}
      {tab === "checklists" && (
        <DataTable
          columns={[
            {
              key: "name",
              header: "Template",
              render: (t) => (
                <div>
                  <span className="font-semibold text-xs block">{t.name}</span>
                  <span className="text-[11px] font-mono text-slate-400">{t.key}</span>
                </div>
              ),
            },
            {
              key: "purpose",
              header: "Purpose",
              render: (t) => <span className="text-xs">{formatText(t.purpose)}</span>,
            },
            {
              key: "scopeLevel",
              header: "Scope",
              render: (t) => (
                <StatusBadge label={formatText(t.scopeLevel)} tone="indigo" size="xs" />
              ),
            },
            {
              key: "latestRevision",
              header: "Version",
              render: (t) => (
                <span className="text-xs font-mono">Version {t.latestRevision ?? 1}</span>
              ),
            },
            {
              key: "status",
              header: "Status",
              render: (t) => (
                <StatusBadge
                  label={formatText(t.status || "DRAFT")}
                  tone={t.status === "PUBLISHED" ? "emerald" : "amber"}
                  size="xs"
                />
              ),
            },
          ]}
          data={templates}
          actions={[
            {
              label: "Publish",
              icon: IconCheck,
              hidden: (t) => t.status !== "DRAFT",
              locked: () => !canConfigure,
              lockReason: "Requires permission to publish checklist templates.",
              onClick: handlePublishTemplate,
            },
          ]}
          loading={loading}
          empty={{
            icon: IconChecklist,
            title: "No Checklist Templates",
            description: "Import starter drafts or create a template for this category.",
          }}
        />
      )}

      {/* Tab 4: Document & Exam Requirements */}
      {tab === "requirements" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-3">
            <h3 className="text-[15px] font-semibold">
              Document Requirements ({docRequirements.length})
            </h3>
            {!docRequirements.length ? (
              <p className="text-xs text-slate-400">No document requirements configured.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {docRequirements.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700/60 p-3"
                  >
                    <div>
                      <span className="font-semibold block">
                        {d.documentType?.name || formatText(d.documentTypeKey || "DOCUMENT")}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {d.required ? "Required" : "Optional"}
                      </span>
                    </div>
                    <StatusBadge
                      label={formatText(d.status || "ACTIVE")}
                      tone={d.status === "ACTIVE" ? "emerald" : "slate"}
                      size="xs"
                    />
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-3">
            <h3 className="text-[15px] font-semibold">
              Statutory Examination Requirements ({examRequirements.length})
            </h3>
            {!examRequirements.length ? (
              <p className="text-xs text-slate-400">No examination requirements configured.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {examRequirements.map((ex) => (
                  <div
                    key={ex.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700/60 p-3"
                  >
                    <div>
                      <span className="font-semibold block">
                        {formatText(ex.examinationType || "EXAM")}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {ex.defaultValidityMonths
                          ? `Validity: ${ex.defaultValidityMonths} month(s)`
                          : "No default validity"}
                      </span>
                    </div>
                    <StatusBadge
                      label={ex.blockingForReadiness ? "Blocking" : "Advisory"}
                      tone={ex.blockingForReadiness ? "rose" : "amber"}
                      size="xs"
                    />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
        </>
      )}

      <MachineryActionConfirmModal
        isOpen={archiveConfirmOpen}
        onClose={() => setArchiveConfirmOpen(false)}
        onConfirm={handleArchive}
        title="Archive Category"
        description={
          category
            ? `Archive "${category.name}"? Existing machines remain unaffected, but this category will no longer be available for new onboarding.`
            : "Archive this category?"
        }
        confirmLabel="Archive Category"
        tone="danger"
        loading={busy}
      />
    </div>
  );
}
