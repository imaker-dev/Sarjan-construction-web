import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { useFormik } from "formik";
import * as Yup from "yup";
import {
  IconArchive,
  IconCategory,
  IconCheck,
  IconEdit,
  IconEye,
  IconFileText,
  IconHistory,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react";
import { toast } from "sonner";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import DataTable from "@components/ui/DataTable";
import ModalBasic from "@components/ui/ModalBasic";
import RefreshButton from "@components/ui/RefreshButton";
import StatusBadge from "@components/ui/StatusBadge";
import PermissionLock from "@components/ui/PermissionLock";
import EntityLink from "@components/ui/EntityLink";
import MachineryActionConfirmModal from "../components/MachineryActionConfirmModal";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import {
  archiveMachineryCategory,
  createMachineryCategory,
  createMachineryDocumentType,
  listMachineryCategories,
  listMachineryDocumentTypes,
  publishMachineryCategory,
  updateMachineryCategory,
} from "@store/slices/machinery.slice";
import { listProjects } from "@store/slices/project.slice";
import { listSites } from "@store/slices/site.slice";
import { extractList } from "@utils/api.utils";
import { extractApiError } from "@utils/error.handlers";
import machineryApi from "@store/api/machinery.api";
import useAccess from "@hooks/useAccess";
import { PERMISSIONS } from "@constants/permissions";
import { CATEGORY_STATUS_TONES } from "../machinery.constants";
import { formatText } from "@utils/text.utils";
import { formatDate } from "@utils/date.utils";

const FIELD_TYPES = [
  { value: "TEXT", label: "Text" },
  { value: "DECIMAL", label: "Decimal" },
  { value: "NUMBER", label: "Number (Integer)" },
  { value: "BOOLEAN", label: "Yes / No" },
  { value: "DATE", label: "Date" },
  { value: "TIME", label: "Time" },
  { value: "SELECT", label: "Select" },
  { value: "MULTI_SELECT", label: "Multi Select" },
  { value: "FILE", label: "File" },
  { value: "IMAGE", label: "Image" },
];

export default function MachinerySetupPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { can } = useAccess();
  const canConfigure = can({ permissions: [PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE] });

  const {
    categories,
    isLoadingCategories,
    documentTypes,
    isLoadingDocumentTypes,
    isMutating,
  } = useSelector((state) => state.machinery);

  const [tab, setTab] = useState("categories");
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [archiveCatTarget, setArchiveCatTarget] = useState(null);
  const [versionsModal, setVersionsModal] = useState({ open: false, cat: null, list: [], loading: false });
  const [docTypeModalOpen, setDocTypeModalOpen] = useState(false);
  const [editingDocType, setEditingDocType] = useState(null);
  const [includeInactiveDocTypes, setIncludeInactiveDocTypes] = useState(false);

  const { projectsData } = useSelector((state) => state.project);
  const { sitesData } = useSelector((state) => state.site);
  const projects = useMemo(() => extractList(projectsData), [projectsData]);
  const sites = useMemo(() => extractList(sitesData), [sitesData]);

  const loadAll = useCallback(() => {
    dispatch(listMachineryCategories());
    dispatch(
      listMachineryDocumentTypes(includeInactiveDocTypes ? { includeInactive: true } : {})
    );
    if (!projects.length) dispatch(listProjects());
    if (!sites.length) dispatch(listSites());
  }, [dispatch, includeInactiveDocTypes, projects.length, sites.length]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // =========================
  // CATEGORY FORM
  // =========================
  const [techFields, setTechFields] = useState([]);

  const catFormik = useFormik({
    initialValues: {
      key: "",
      name: "",
      description: "",
      scopeType: "COMPANY",
      scopeId: "",
      hasHourMeter: true,
      hasOdometer: false,
      hasFuelTank: true,
      requireReview: true,
      allowProvenanceExplanation: true,
    },
    validationSchema: Yup.object({
      key: Yup.string()
        .trim()
        .matches(
          /^[a-z][a-z0-9-]{1,79}$/,
          "Lowercase letters, digits, and hyphens only (e.g. excavator-crawler)"
        )
        .required("Category key is required"),
      name: Yup.string().trim().required("Category name is required"),
      scopeId: Yup.string().when("scopeType", {
        is: (v) => v && v !== "COMPANY",
        then: (s) => s.required("Select a target project or site"),
        otherwise: (s) => s.notRequired(),
      }),
    }),
    onSubmit: async (values) => {
      const partialField = techFields.find(
        (f) => (f.key.trim() && !f.label.trim()) || (!f.key.trim() && f.label.trim())
      );
      if (partialField) {
        toast.error("Please fill both Key and Label for every technical field, or remove the incomplete row.");
        return;
      }
      const cleanFields = techFields
        .filter((f) => f.key.trim() && f.label.trim())
        .map((f) => ({
          key: f.key.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_"),
          type: (f.type || "TEXT").toUpperCase(),
          label: f.label.trim(),
          required: Boolean(f.required),
        }));

      const descriptor = {
        sections: [
          {
            key: "technical",
            title: "Technical specifications",
            fields: cleanFields.map((f) => f.key),
          },
        ],
        fields: cleanFields,
        applicability: {
          hasHourMeter: Boolean(values.hasHourMeter),
          hasOdometer: Boolean(values.hasOdometer),
          hasFuelTank: Boolean(values.hasFuelTank),
        },
      };

      const payload = {
        key: values.key.trim().toLowerCase(),
        name: values.name.trim(),
        ...(values.description.trim() ? { description: values.description.trim() } : {}),
        descriptor,
        reviewPolicy: {
          requireReview: Boolean(values.requireReview),
          allowProvenanceExplanation: Boolean(values.allowProvenanceExplanation),
        },
      };

      try {
        if (editingCat) {
          const isLocal = editingCat.originType && editingCat.originType !== "COMPANY";
          const updatePayload = { ...payload };
          delete updatePayload.key;
          if (isLocal) {
            await machineryApi.updateLocalCategoryApi({
              id: editingCat.id,
              values: { ...updatePayload, expectedVersion: editingCat.version ?? 0 },
            });
          } else {
            await dispatch(
              updateMachineryCategory({
                id: editingCat.id,
                values: { ...updatePayload, expectedVersion: editingCat.version ?? 0 },
              })
            ).unwrap();
          }
          toast.success("Category updated");
        } else if (values.scopeType !== "COMPANY" && values.scopeId) {
          const scopeKey = values.scopeType === "PROJECT" ? "projectId" : "siteId";
          await machineryApi.createLocalCategoryApi({
            ...payload,
            scopeType: values.scopeType,
            [scopeKey]: values.scopeId,
          });
          toast.success("Scoped local category created as DRAFT");
        } else {
          await dispatch(createMachineryCategory(payload)).unwrap();
          toast.success("Category created as DRAFT");
        }
        setCatModalOpen(false);
        setEditingCat(null);
        dispatch(listMachineryCategories());
      } catch (err) {
        if (editingCat ? editingCat.originType && editingCat.originType !== "COMPANY" : values.scopeType !== "COMPANY") {
          toast.error(extractApiError(err, `Failed to ${editingCat ? "update" : "create"} local category`));
        }
      }
    },
  });

  const openCreateCat = () => {
    setEditingCat(null);
    setTechFields([]);
    catFormik.resetForm();
    setCatModalOpen(true);
  };

  const openEditCat = useCallback((cat) => {
    setEditingCat(cat);
    const app = cat.descriptor?.applicability || {};
    const fields = cat.descriptor?.fields || cat.descriptor?.sections?.[0]?.fields || [];
    setTechFields(fields.map((f) => ({ ...f })));
    catFormik.resetForm({
      values: {
        key: cat.key || "",
        name: cat.name || "",
        description: cat.description || "",
        scopeType: cat.originType || "COMPANY",
        scopeId: cat.originProjectId || cat.originSiteId || "",
        hasHourMeter: app.hasHourMeter ?? app.hourMeter ?? true,
        hasOdometer: app.hasOdometer ?? app.odometer ?? false,
        hasFuelTank: app.hasFuelTank ?? app.tank ?? true,
        requireReview: cat.reviewPolicy?.requireReview ?? true,
        allowProvenanceExplanation: cat.reviewPolicy?.allowProvenanceExplanation ?? true,
      },
    });
    setCatModalOpen(true);
  }, [catFormik]);

  const handlePublishCat = useCallback(async (cat) => {
    const isLocal = cat.originType && cat.originType !== "COMPANY";
    try {
      if (isLocal) {
        await machineryApi.publishLocalCategoryApi({
          id: cat.id,
          expectedVersion: cat.version ?? 0,
        });
      } else {
        await dispatch(
          publishMachineryCategory({ id: cat.id, expectedVersion: cat.version ?? 0 })
        ).unwrap();
      }
      toast.success(`Published ${cat.name}`);
      dispatch(listMachineryCategories());
    } catch (err) {
      if (isLocal) {
        toast.error(extractApiError(err, "Failed to publish local category"));
      }
    }
  }, [dispatch]);

  const confirmArchiveCat = useCallback(async () => {
    if (!archiveCatTarget) return;
    try {
      await dispatch(
        archiveMachineryCategory({
          id: archiveCatTarget.id,
          expectedVersion: archiveCatTarget.version ?? 0,
        })
      ).unwrap();
      toast.success(`Archived ${archiveCatTarget.name}`);
      setArchiveCatTarget(null);
      dispatch(listMachineryCategories());
    } catch {
      // handled in slice
    }
  }, [archiveCatTarget, dispatch]);

  const openVersions = useCallback(async (cat) => {
    setVersionsModal({ open: true, cat, list: [], loading: true });
    try {
      const res = await machineryApi.listCategoryVersionsApi(cat.id);
      const list = Array.isArray(res.data) ? res.data : res.data?.versions || res.data?.items || [];
      setVersionsModal({ open: true, cat, list, loading: false });
    } catch {
      setVersionsModal((prev) => ({ ...prev, loading: false }));
      toast.error("Failed to load category versions");
    }
  }, []);

  // =========================
  // DOCUMENT TYPE FORM
  // =========================
  const docTypeFormik = useFormik({
    initialValues: {
      key: "",
      name: "",
      requiresExpiry: false,
      requiresVerification: true,
      sensitive: false,
      sensitiveOperationKey: "MACHINERY_PURCHASE_DETAILS_VIEW",
    },
    validationSchema: Yup.object({
      key: Yup.string().trim().required("Document type key is required"),
      name: Yup.string().trim().required("Name is required"),
    }),
    onSubmit: async (values, { resetForm }) => {
      const payload = {
        name: values.name.trim(),
        requiresExpiry: Boolean(values.requiresExpiry),
        requiresVerification: Boolean(values.requiresVerification),
        sensitive: Boolean(values.sensitive),
        ...(values.sensitive && values.sensitiveOperationKey.trim()
          ? { sensitiveOperationKey: values.sensitiveOperationKey.trim() }
          : {}),
      };
      try {
        if (editingDocType) {
          await machineryApi.updateDocumentTypeApi({
            id: editingDocType.id,
            values: { ...payload, expectedVersion: editingDocType.version ?? 0 },
          });
          toast.success("Document type updated");
        } else {
          await dispatch(
            createMachineryDocumentType({
              key: values.key.trim(),
              ...payload,
            })
          ).unwrap();
          toast.success("Document type created");
        }
        resetForm();
        setEditingDocType(null);
        setDocTypeModalOpen(false);
        dispatch(
          listMachineryDocumentTypes(includeInactiveDocTypes ? { includeInactive: true } : {})
        );
      } catch (err) {
        if (editingDocType) {
          toast.error(extractApiError(err, "Failed to update document type"));
        }
      }
    },
  });

  const openCreateDocType = () => {
    setEditingDocType(null);
    docTypeFormik.resetForm();
    setDocTypeModalOpen(true);
  };

  const openEditDocType = useCallback(
    (d) => {
      setEditingDocType(d);
      docTypeFormik.resetForm({
        values: {
          key: d.key || "",
          name: d.name || "",
          requiresExpiry: Boolean(d.requiresExpiry),
          requiresVerification: Boolean(d.requiresVerification),
          sensitive: Boolean(d.sensitive),
          sensitiveOperationKey: d.sensitiveOperationKey || "MACHINERY_PURCHASE_DETAILS_VIEW",
        },
      });
      setDocTypeModalOpen(true);
    },
    [docTypeFormik]
  );

  const categoryColumns = useMemo(
    () => [
      {
        key: "name",
        header: "Category",
        render: (c) => (
          <EntityLink type="machineryCategory" id={c.id} className="block max-w-[280px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-xs text-slate-800 dark:text-slate-100">
                {c.name}
              </span>
              {c.originType && c.originType !== "COMPANY" && (
                <StatusBadge label={formatText(c.originType)} tone="sky" size="xs" />
              )}
              {c.libraryKey ? (
                <StatusBadge
                  label={`Starter${c.libraryVersion ? ` v${c.libraryVersion}` : ""}`}
                  tone="indigo"
                  size="xs"
                />
              ) : (
                <StatusBadge label="Custom" tone="slate" size="xs" />
              )}
            </div>
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 block">
              {c.key}
            </span>
            {c.description && (
              <span
                className="block truncate text-[10px] text-slate-400"
                title={c.description}
              >
                {c.description}
              </span>
            )}
          </EntityLink>
        ),
      },
      {
        key: "applicability",
        header: "Meters, Tank & Specs",
        render: (c) => {
          const app = c.descriptor?.applicability || {};
          const hm = app.hasHourMeter ?? app.hourMeter;
          const odo = app.hasOdometer ?? app.odometer;
          const tank = app.hasFuelTank ?? app.tank;
          const fieldCount = Array.isArray(c.descriptor?.fields)
            ? c.descriptor.fields.length
            : 0;
          const reqReview = c.reviewPolicy?.requireReview;
          return (
            <div className="flex flex-col gap-1 items-start">
              <div className="flex flex-wrap gap-1">
                {hm && <StatusBadge label="Hour Meter" tone="blue" size="xs" />}
                {odo && <StatusBadge label="Odometer" tone="indigo" size="xs" />}
                {tank && <StatusBadge label="Fuel Tank" tone="amber" size="xs" />}
                {!hm && !odo && !tank && (
                  <span className="text-[11px] text-slate-400">No meters set</span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                <span>
                  {fieldCount} spec field{fieldCount === 1 ? "" : "s"}
                </span>
                {reqReview != null && (
                  <>
                    <span>•</span>
                    <span>{reqReview ? "Review required" : "No review"}</span>
                  </>
                )}
              </div>
            </div>
          );
        },
      },
      {
        key: "version",
        header: "Version",
        render: (c) => (
          <span className="text-xs font-mono tabular-nums">
            v{c.latestRevision ?? c.publishedVersion ?? c.version ?? 0}
          </span>
        ),
      },
      {
        key: "status",
        header: "Status",
        render: (c) => (
          <StatusBadge
            label={formatText(c.status || "DRAFT")}
            tone={CATEGORY_STATUS_TONES[c.status] || "slate"}
            size="xs"
          />
        ),
      },
    ],
    []
  );

  const categoryActions = useMemo(
    () => [
      {
        label: "View Details",
        icon: IconEye,
        onClick: (c) => navigate(`/machinery/setup/categories/${c.id}`),
      },
      {
        label: "Edit Fields & Settings",
        icon: IconEdit,
        hidden: (c) => c.status === "ARCHIVED",
        locked: () => !canConfigure,
        lockReason: "Requires permission to configure machinery categories.",
        onClick: openEditCat,
      },
      {
        label: "Publish",
        icon: IconCheck,
        hidden: (c) => c.status !== "DRAFT",
        locked: () => !canConfigure,
        lockReason: "Requires permission to publish machinery categories.",
        onClick: handlePublishCat,
      },
      {
        label: "Archive",
        icon: IconArchive,
        danger: true,
        hidden: (c) => c.status === "ARCHIVED",
        locked: () => !canConfigure,
        lockReason: "Requires permission to archive machinery categories.",
        onClick: (c) => setArchiveCatTarget(c),
      },
      { label: "Version History", icon: IconHistory, onClick: openVersions },
    ],
    [canConfigure, handlePublishCat, navigate, openEditCat, openVersions]
  );

  const docTypeColumns = useMemo(
    () => [
      {
        key: "name",
        header: "Document Type",
        render: (d) => (
          <div>
            <span className="font-semibold text-xs block text-slate-800 dark:text-slate-100">
              {d.name}
            </span>
            <span className="text-[11px] font-mono text-slate-400">{d.key}</span>
          </div>
        ),
      },
      {
        key: "requiresExpiry",
        header: "Expiry",
        render: (d) => (
          <StatusBadge
            label={d.requiresExpiry ? "Required" : "Optional"}
            tone={d.requiresExpiry ? "amber" : "slate"}
            size="xs"
          />
        ),
      },
      {
        key: "requiresVerification",
        header: "Verification",
        render: (d) => (
          <StatusBadge
            label={d.requiresVerification ? "Required" : "No"}
            tone={d.requiresVerification ? "indigo" : "slate"}
            size="xs"
          />
        ),
      },
      {
        key: "sensitive",
        header: "Sensitivity",
        render: (d) =>
          d.sensitive ? (
            <div>
              <StatusBadge label="Sensitive" tone="rose" size="xs" />
              {d.sensitiveOperationKey && (
                <span className="block mt-0.5 text-[10px] font-mono text-slate-400">
                  {d.sensitiveOperationKey}
                </span>
              )}
            </div>
          ) : (
            <StatusBadge label="Standard" tone="emerald" size="xs" />
          ),
      },
    ],
    []
  );

  return (
    <div className="space-y-6 pb-12">
      <PageHeaderBanner
        title="Machinery Categories & Document Types"
        breadcrumbs={[
          { label: "Machinery", to: "/machinery" },
          { label: "Categories & Setup" },
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Machinery setup sections"
          className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 dark:bg-slate-800/60"
        >
          {[
            { key: "categories", label: `Categories (${categories.length})`, icon: IconCategory },
            { key: "docTypes", label: `Document Types (${documentTypes.length})`, icon: IconFileText },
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

        <div className="flex items-center gap-2">
          {tab === "categories" && (
            <PermissionLock
              allowed={canConfigure}
              permission={PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE}
              reason="Requires permission to configure machinery categories."
            >
              <button
                type="button"
                onClick={openCreateCat}
                className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
              >
                <IconPlus size={15} />
                <span>New Category</span>
              </button>
            </PermissionLock>
          )}
          {tab === "docTypes" && (
            <>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer mr-2">
                <input
                  type="checkbox"
                  checked={includeInactiveDocTypes}
                  onChange={(e) => setIncludeInactiveDocTypes(e.target.checked)}
                />
                <span>Include Inactive</span>
              </label>
              <PermissionLock
                allowed={canConfigure}
                permission={PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE}
                reason="Requires permission to configure document types."
              >
                <button
                  type="button"
                  onClick={openCreateDocType}
                  className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
                >
                  <IconPlus size={15} />
                  <span>New Document Type</span>
                </button>
              </PermissionLock>
            </>
          )}
          <RefreshButton
            onClick={loadAll}
            loading={isLoadingCategories || isLoadingDocumentTypes}
            className="h-9 w-9 inline-flex items-center justify-center border border-slate-200 dark:border-slate-700/60"
          />
        </div>
      </div>

      {tab === "categories" && (
        <DataTable
          columns={categoryColumns}
          data={categories}
          actions={categoryActions}
          loading={isLoadingCategories}
          empty={{
            icon: IconCategory,
            title: "No Machinery Categories",
            description: "Create your first equipment category to start registering machines.",
          }}
        />
      )}

      {tab === "docTypes" && (
        <DataTable
          columns={docTypeColumns}
          data={documentTypes}
          actions={[
            {
              label: "Edit Document Type",
              icon: IconEdit,
              locked: () => !canConfigure,
              lockReason: "Requires permission to configure document types.",
              onClick: openEditDocType,
            },
          ]}
          loading={isLoadingDocumentTypes}
          empty={{
            icon: IconFileText,
            title: "No Document Types",
            description: "Add configurable document types (e.g. Purchase Invoice, RC, Insurance).",
          }}
        />
      )}

      {/* Category Modal */}
      <ModalBasic
        isOpen={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={editingCat ? `Edit Category: ${editingCat.name}` : "New Machinery Category"}
        size="xl"
        className="flex max-h-[88vh] flex-col"
      >
        <form onSubmit={catFormik.handleSubmit} className="flex min-h-0 flex-col">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              id="key"
              name="key"
              label="Category Code"
              placeholder="e.g. excavator-crawler"
              helperText="Lowercase letters, digits, and hyphens only"
              required
              disabled={Boolean(editingCat)}
              value={catFormik.values.key}
              onChange={(e) =>
                catFormik.setFieldValue(
                  "key",
                  e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-")
                )
              }
              onBlur={catFormik.handleBlur}
              error={catFormik.touched.key && catFormik.errors.key}
            />
            <InputField
              id="name"
              name="name"
              label="Display Name"
              placeholder="e.g. Crawler Excavator"
              required
              value={catFormik.values.name}
              onChange={catFormik.handleChange}
              error={catFormik.touched.name && catFormik.errors.name}
            />
          </div>

          {!editingCat && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SelectField
                id="scopeType"
                name="scopeType"
                label="Category Scope"
                options={[
                  { value: "COMPANY", label: "Company-Wide (Global)" },
                  { value: "PROJECT", label: "Project Local" },
                  { value: "SITE", label: "Site Local" },
                ]}
                value={catFormik.values.scopeType}
                onChange={(e) => {
                  catFormik.setFieldValue("scopeType", e.target.value);
                  catFormik.setFieldValue("scopeId", "");
                }}
              />
              {catFormik.values.scopeType === "PROJECT" && (
                <SelectField
                  id="scopeId"
                  name="scopeId"
                  label="Target Project"
                  required
                  options={projects.map((p) => ({ value: p.id, label: `${p.name} (${p.code})` }))}
                  value={catFormik.values.scopeId}
                  onChange={catFormik.handleChange}
                  error={catFormik.touched.scopeId && catFormik.errors.scopeId}
                />
              )}
              {catFormik.values.scopeType === "SITE" && (
                <SelectField
                  id="scopeId"
                  name="scopeId"
                  label="Target Site"
                  required
                  options={sites.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
                  value={catFormik.values.scopeId}
                  onChange={catFormik.handleChange}
                  error={catFormik.touched.scopeId && catFormik.errors.scopeId}
                />
              )}
            </div>
          )}

          <TextareaField
            id="description"
            name="description"
            label="Description"
            rows={2}
            value={catFormik.values.description}
            onChange={catFormik.handleChange}
          />

          <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 p-4 space-y-3">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Meter, Fuel & Approval Settings
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  name="hasHourMeter"
                  checked={catFormik.values.hasHourMeter}
                  onChange={catFormik.handleChange}
                />
                <span>Has Hour Meter</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  name="hasOdometer"
                  checked={catFormik.values.hasOdometer}
                  onChange={catFormik.handleChange}
                />
                <span>Has Odometer</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  name="hasFuelTank"
                  checked={catFormik.values.hasFuelTank}
                  onChange={catFormik.handleChange}
                />
                <span>Has Fuel Tank</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  name="requireReview"
                  checked={catFormik.values.requireReview}
                  onChange={catFormik.handleChange}
                />
                <span>Require Review</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer sm:col-span-2">
                <input
                  type="checkbox"
                  name="allowProvenanceExplanation"
                  checked={catFormik.values.allowProvenanceExplanation}
                  onChange={catFormik.handleChange}
                />
                <span>Allow Missing Purchase Proof (Old Assets)</span>
              </label>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Technical Specification Fields
                </p>
                <p className="text-[11px] text-slate-400">
                  Optional custom fields captured during machine onboarding.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setTechFields((prev) => [
                    ...prev,
                    { key: "", label: "", type: "DECIMAL", required: false },
                  ])
                }
                className="btn btn-outline btn-xs inline-flex items-center gap-1 shrink-0"
              >
                <IconPlus size={13} />
                <span>Add Field</span>
              </button>
            </div>

            {!techFields.length ? (
              <p className="rounded-lg border border-dashed border-slate-200 dark:border-slate-700/60 py-4 text-center text-xs text-slate-400">
                No technical fields added yet. Click &ldquo;Add Field&rdquo; to define one.
              </p>
            ) : (
              <div className="space-y-3">
                {techFields.map((f, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-200/80 bg-slate-50/50 p-3 dark:border-slate-700/60 dark:bg-slate-800/30 space-y-2.5"
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                      <div className="sm:col-span-4">
                        <InputField
                          label="Key (snake_case)"
                          placeholder="operating_weight"
                          value={f.key}
                          onChange={(e) =>
                            setTechFields((prev) =>
                              prev.map((row, i) =>
                                i === idx
                                  ? {
                                      ...row,
                                      key: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_"),
                                    }
                                  : row
                              )
                            )
                          }
                        />
                      </div>
                      <div className="sm:col-span-5">
                        <InputField
                          label="Label"
                          placeholder="Operating Weight (Tonnes)"
                          value={f.label}
                          onChange={(e) =>
                            setTechFields((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, label: e.target.value } : row
                              )
                            )
                          }
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <SelectField
                          label="Type"
                          options={FIELD_TYPES}
                          value={f.type}
                          onChange={(e) =>
                            setTechFields((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, type: e.target.value } : row
                              )
                            )
                          }
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-200/60 pt-2 dark:border-slate-700/50">
                      <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(f.required)}
                          onChange={(e) =>
                            setTechFields((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, required: e.target.checked } : row
                              )
                            )
                          }
                        />
                        <span>Required field</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setTechFields((prev) => prev.filter((_, i) => i !== idx))}
                        className="inline-flex items-center gap-1 text-xs font-medium text-rose-500 hover:text-rose-600"
                      >
                        <IconTrash size={14} />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          </div>

          <div className="flex shrink-0 justify-end gap-2 border-t border-border px-6 py-4">
            <button
              type="button"
              onClick={() => setCatModalOpen(false)}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={isMutating}>
              {isMutating ? "Saving..." : editingCat ? "Save Changes" : "Create Draft"}
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Versions Modal */}
      <ModalBasic
        isOpen={versionsModal.open}
        onClose={() => setVersionsModal({ open: false, cat: null, list: [], loading: false })}
        title={`Versions — ${versionsModal.cat?.name || ""}`}
        size="md"
      >
        <div className="p-6 space-y-3">
          {versionsModal.loading ? (
            <p className="text-xs text-slate-400">Loading versions...</p>
          ) : !versionsModal.list.length ? (
            <p className="text-xs text-slate-400">No published versions yet.</p>
          ) : (
            versionsModal.list.map((v, i) => (
              <div
                key={v.id || i}
                className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700/60 p-3 text-xs"
              >
                <div>
                  <span className="font-semibold">
                    Version {v.revision ?? v.version ?? v.versionNumber}
                  </span>
                  <span className="block text-[11px] text-slate-400">
                    {formatDate(v.publishedAt || v.createdAt)}
                  </span>
                </div>
                <StatusBadge label={v.status || "PUBLISHED"} tone="emerald" size="xs" />
              </div>
            ))
          )}
        </div>
      </ModalBasic>

      {/* Document Type Modal */}
      <ModalBasic
        isOpen={docTypeModalOpen}
        onClose={() => {
          setEditingDocType(null);
          setDocTypeModalOpen(false);
        }}
        title={editingDocType ? `Edit Document Type: ${editingDocType.name}` : "New Machinery Document Type"}
        size="md"
      >
        <form onSubmit={docTypeFormik.handleSubmit} className="space-y-4 p-6">
          <InputField
            id="docTypeKey"
            name="key"
            label="Key"
            placeholder="e.g. purchase-invoice"
            required
            disabled={Boolean(editingDocType)}
            value={docTypeFormik.values.key}
            onChange={docTypeFormik.handleChange}
            error={docTypeFormik.touched.key && docTypeFormik.errors.key}
          />
          <InputField
            id="docTypeName"
            name="name"
            label="Name"
            placeholder="e.g. Purchase Invoice"
            required
            value={docTypeFormik.values.name}
            onChange={docTypeFormik.handleChange}
            error={docTypeFormik.touched.name && docTypeFormik.errors.name}
          />
          <div className="flex flex-wrap gap-5 text-xs pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                name="requiresExpiry"
                checked={docTypeFormik.values.requiresExpiry}
                onChange={docTypeFormik.handleChange}
              />
              <span>Requires Expiry Date</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                name="requiresVerification"
                checked={docTypeFormik.values.requiresVerification}
                onChange={docTypeFormik.handleChange}
              />
              <span>Requires Verification</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                name="sensitive"
                checked={docTypeFormik.values.sensitive}
                onChange={docTypeFormik.handleChange}
              />
              <span>Sensitive Financial Evidence</span>
            </label>
          </div>

          {docTypeFormik.values.sensitive && (
            <InputField
              id="sensitiveOperationKey"
              name="sensitiveOperationKey"
              label="Access Rule (Optional)"
              value={docTypeFormik.values.sensitiveOperationKey}
              onChange={docTypeFormik.handleChange}
            />
          )}

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setDocTypeModalOpen(false)}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={isMutating}>
              {isMutating ? "Saving..." : editingDocType ? "Save Changes" : "Create Document Type"}
            </button>
          </div>
        </form>
      </ModalBasic>

      <MachineryActionConfirmModal
        isOpen={Boolean(archiveCatTarget)}
        onClose={() => setArchiveCatTarget(null)}
        onConfirm={confirmArchiveCat}
        title="Archive Category"
        description={
          archiveCatTarget
            ? `Archive "${archiveCatTarget.name}"? Existing machines remain unaffected, but this category will no longer be available for new onboarding.`
            : ""
        }
        confirmLabel="Archive Category"
        tone="danger"
        loading={isMutating}
      />
    </div>
  );
}
