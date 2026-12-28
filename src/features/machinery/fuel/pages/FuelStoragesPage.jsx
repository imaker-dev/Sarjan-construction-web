import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  IconAlertTriangle,
  IconDroplet,
  IconEdit,
  IconEye,
  IconFlag,
  IconGasStation,
  IconPlus,
  IconPower,
} from "@tabler/icons-react";
import { toast } from "sonner";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import StatCard from "@components/ui/StatCard";
import ListFilterBar from "@components/ui/ListFilterBar";
import DataTable from "@components/ui/DataTable";
import StatusBadge from "@components/ui/StatusBadge";
import ModalBasic from "@components/ui/ModalBasic";
import RefreshButton from "@components/ui/RefreshButton";
import PermissionLock from "@components/ui/PermissionLock";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import { fetchFuelAlerts, fetchFuelStorages } from "@store/slices/machineryFuel.slice";
import { listSites } from "@store/slices/site.slice";
import { listDepartments } from "@store/slices/department.slice";
import machineryFuelApi from "@store/api/machineryFuel.api";
import useAccess from "@hooks/useAccess";
import { PERMISSIONS } from "@constants/permissions";
import { ROUTES } from "@constants/routes";
import { extractList } from "@utils/api.utils";
import { extractApiError } from "@utils/error.handlers";
import {
  FUEL_ERROR_HINTS,
  MEASUREMENT_METHOD_OPTIONS,
  formatLitres,
  newIdemKey,
  stripEmpty,
} from "../fuel.constants";

const EMPTY_CREATE = {
  siteId: "",
  departmentId: "",
  code: "",
  name: "",
  locationText: "",
  measuredCapacityLitres: "",
  measurementMethod: "DIP_ROD",
  lowStockThresholdLitres: "",
  lowStockRecoveryLitres: "",
  reminderCadenceMinutes: "240",
  reminderMaxCount: "6",
};

const EMPTY_OPENING = {
  observedQuantityLitres: "",
  countedAt: new Date().toISOString().slice(0, 16),
  measurementMethod: "DIP_ROD",
  note: "",
};

function showFuelError(err, fallback) {
  const code = err?.response?.data?.error?.code;
  toast.error(FUEL_ERROR_HINTS[code] || extractApiError(err, fallback));
}

export default function FuelStoragesPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { can } = useAccess();
  const canManage = can({ permissions: [PERMISSIONS.MACHINERY.FUEL_MANAGE] });

  const { storages, storagesNextCursor, isLoadingStorages, storagesError, alerts } =
    useSelector((s) => s.machineryFuel);
  const { sitesData } = useSelector((s) => s.site);
  const { departmentsData } = useSelector((s) => s.department);

  const sites = useMemo(() => extractList(sitesData), [sitesData]);
  const departments = useMemo(() => extractList(departmentsData), [departmentsData]);
  const machineryDepts = useMemo(
    () => departments.filter((d) => !d.category || d.category === "MACHINERY"),
    [departments]
  );

  const [search, setSearch] = useState("");
  const [siteFilter, setSiteFilter] = useState("ALL");
  const [activeFilter, setActiveFilter] = useState("ALL");

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_CREATE);
  const [submitting, setSubmitting] = useState(false);

  const [openingTarget, setOpeningTarget] = useState(null);
  const [openingForm, setOpeningForm] = useState(EMPTY_OPENING);

  const [deactivateTarget, setDeactivateTarget] = useState(null);
  const [deactivateReason, setDeactivateReason] = useState("");

  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({
    name: "",
    locationText: "",
    measuredCapacityLitres: "",
    measurementMethod: "DIP_ROD",
    lowStockThresholdLitres: "",
    lowStockRecoveryLitres: "",
    lowStockAlertsEnabled: true,
    reminderCadenceMinutes: "",
    reminderMaxCount: "",
  });

  useEffect(() => {
    if (!sites.length) dispatch(listSites());
    if (!departments.length) dispatch(listDepartments());
  }, [dispatch, sites.length, departments.length]);

  const loadData = useCallback(
    (cursor = null) => {
      dispatch(
        fetchFuelStorages({
          append: Boolean(cursor),
          ...(cursor ? { cursor } : {}),
          ...(siteFilter !== "ALL" ? { siteId: siteFilter } : {}),
          ...(activeFilter !== "ALL" ? { active: activeFilter === "ACTIVE" } : {}),
          limit: 50,
        })
      );
      if (!cursor) {
        dispatch(fetchFuelAlerts({ status: "OPEN", limit: 100 }));
      }
    },
    [dispatch, siteFilter, activeFilter]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const siteById = useMemo(() => new Map(sites.map((s) => [s.id, s])), [sites]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return storages;
    return storages.filter((s) =>
      [s.code, s.name, s.locationText, siteById.get(s.siteId)?.name]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [storages, search, siteById]);

  const stats = useMemo(() => {
    const totalStock = storages.reduce(
      (sum, s) => sum + (Number(s.postedBalanceLitres) || 0),
      0
    );
    const uninitialized = storages.filter((s) => !s.initializedAt).length;
    const openAlerts = alerts.filter((a) => a.status === "OPEN").length;
    return [
      { key: "total", label: "Total Tanks / Storages", value: storages.length, icon: IconGasStation, color: "sky" },
      { key: "stock", label: "Total Posted Stock", value: formatLitres(totalStock), icon: IconDroplet, color: "teal" },
      { key: "uninit", label: "Needs Opening Balance", value: uninitialized, icon: IconFlag, color: "amber" },
      { key: "alerts", label: "Open Low-Stock Alerts", value: openAlerts, icon: IconAlertTriangle, color: "rose" },
    ];
  }, [storages, alerts]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!createForm.siteId || !createForm.departmentId || !createForm.code.trim() || !createForm.name.trim()) {
      toast.error("Site, department, code, and name are required.");
      return;
    }
    if (
      createForm.lowStockThresholdLitres !== "" &&
      createForm.lowStockRecoveryLitres !== "" &&
      Number(createForm.lowStockRecoveryLitres) < Number(createForm.lowStockThresholdLitres)
    ) {
      toast.error("Recovery threshold must be greater than or equal to the low-stock threshold.");
      return;
    }
    setSubmitting(true);
    try {
      const payload = stripEmpty({
        siteId: createForm.siteId,
        departmentId: createForm.departmentId,
        code: createForm.code.trim(),
        name: createForm.name.trim(),
        locationText: createForm.locationText.trim(),
        measuredCapacityLitres: createForm.measuredCapacityLitres ? Number(createForm.measuredCapacityLitres) : undefined,
        measurementMethod: createForm.measurementMethod || undefined,
        lowStockThresholdLitres: createForm.lowStockThresholdLitres !== "" ? Number(createForm.lowStockThresholdLitres) : undefined,
        lowStockRecoveryLitres: createForm.lowStockRecoveryLitres !== "" ? Number(createForm.lowStockRecoveryLitres) : undefined,
        reminderCadenceMinutes: createForm.reminderCadenceMinutes !== "" ? Number(createForm.reminderCadenceMinutes) : undefined,
        reminderMaxCount: createForm.reminderMaxCount !== "" ? Number(createForm.reminderMaxCount) : undefined,
        idempotencyKey: newIdemKey("create-storage"),
      });
      await machineryFuelApi.createStorageApi(payload);
      toast.success("Fuel storage created.");
      setCreateOpen(false);
      setCreateForm(EMPTY_CREATE);
      loadData();
    } catch (err) {
      showFuelError(err, "Failed to create fuel storage");
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpening = async (e) => {
    e.preventDefault();
    if (!openingTarget || openingForm.observedQuantityLitres === "") {
      toast.error("Observed quantity is required.");
      return;
    }
    setSubmitting(true);
    try {
      await machineryFuelApi.initializeOpeningApi({
        storageId: openingTarget.id,
        values: stripEmpty({
          observedQuantityLitres: Number(openingForm.observedQuantityLitres),
          countedAt: new Date(openingForm.countedAt).toISOString(),
          measurementMethod: openingForm.measurementMethod,
          note: openingForm.note.trim(),
          idempotencyKey: newIdemKey("opening"),
        }),
      });
      toast.success("Opening balance initialized.");
      setOpeningTarget(null);
      setOpeningForm(EMPTY_OPENING);
      loadData();
    } catch (err) {
      showFuelError(err, "Failed to initialize opening balance");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeactivate = async (e) => {
    e.preventDefault();
    if (!deactivateTarget || !deactivateReason.trim()) return;
    setSubmitting(true);
    try {
      await machineryFuelApi.deactivateStorageApi({
        storageId: deactivateTarget.id,
        values: {
          reason: deactivateReason.trim(),
          expectedVersion: deactivateTarget.version,
          idempotencyKey: newIdemKey("deactivate-storage"),
        },
      });
      toast.success("Storage deactivated.");
      setDeactivateTarget(null);
      setDeactivateReason("");
      loadData();
    } catch (err) {
      showFuelError(err, "Failed to deactivate storage");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReactivate = useCallback(
    async (storage) => {
      try {
        await machineryFuelApi.reactivateStorageApi({
          storageId: storage.id,
          values: {
            expectedVersion: storage.version,
            idempotencyKey: newIdemKey("reactivate-storage"),
          },
        });
        toast.success("Storage reactivated.");
        loadData();
      } catch (err) {
        showFuelError(err, "Failed to reactivate storage");
      }
    },
    [loadData]
  );

  const columns = useMemo(
    () => [
      {
        key: "storage",
        header: "Storage / Tank",
        render: (s) => (
          <div className="min-w-[180px]">
            <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100">
              {s.name}
            </span>
            <span className="block font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {s.code} {s.locationText ? `• ${s.locationText}` : ""}
            </span>
          </div>
        ),
      },
      {
        key: "site",
        header: "Site",
        render: (s) => (
          <span className="text-xs text-slate-700 dark:text-slate-300">
            {siteById.get(s.siteId)?.name || "—"}
          </span>
        ),
      },
      {
        key: "balance",
        header: "Posted Balance",
        align: "right",
        render: (s) => {
          const bal = Number(s.postedBalanceLitres || 0);
          const low =
            s.lowStockThresholdLitres != null && bal <= Number(s.lowStockThresholdLitres);
          return (
            <div className="text-right tabular-nums">
              <span
                className={`block text-xs font-bold ${
                  low ? "text-rose-600 dark:text-rose-400" : "text-slate-800 dark:text-slate-100"
                }`}
              >
                {formatLitres(s.postedBalanceLitres)}
              </span>
              {s.measuredCapacityLitres && (
                <span className="block text-[10px] text-slate-400">
                  of {formatLitres(s.measuredCapacityLitres)}
                </span>
              )}
            </div>
          );
        },
      },
      {
        key: "threshold",
        header: "Low-Stock Threshold",
        align: "right",
        render: (s) => (
          <span className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            {s.lowStockThresholdLitres != null ? formatLitres(s.lowStockThresholdLitres) : "—"}
          </span>
        ),
      },
      {
        key: "status",
        header: "Status",
        render: (s) => (
          <div className="flex flex-col items-start gap-1">
            <StatusBadge
              label={s.active ? "Active" : "Inactive"}
              tone={s.active ? "emerald" : "slate"}
              size="xs"
            />
            <StatusBadge
              label={s.initializedAt ? "Initialized" : "Needs Opening"}
              tone={s.initializedAt ? "indigo" : "amber"}
              size="xs"
            />
          </div>
        ),
      },
    ],
    [siteById]
  );

  const handleUpdateStorage = async (e) => {
    e.preventDefault();
    if (!editTarget || !editForm.name.trim()) return;
    setSubmitting(true);
    try {
      await machineryFuelApi.updateStorageApi({
        storageId: editTarget.id,
        values: {
          name: editForm.name.trim(),
          locationText: editForm.locationText.trim() || null,
          measuredCapacityLitres:
            editForm.measuredCapacityLitres === "" ? null : Number(editForm.measuredCapacityLitres),
          measurementMethod: editForm.measurementMethod || undefined,
          lowStockThresholdLitres:
            editForm.lowStockThresholdLitres !== ""
              ? Number(editForm.lowStockThresholdLitres)
              : undefined,
          lowStockRecoveryLitres:
            editForm.lowStockRecoveryLitres === "" ? null : Number(editForm.lowStockRecoveryLitres),
          lowStockAlertsEnabled: editForm.lowStockAlertsEnabled,
          reminderCadenceMinutes:
            editForm.reminderCadenceMinutes === "" ? null : Number(editForm.reminderCadenceMinutes),
          reminderMaxCount:
            editForm.reminderMaxCount !== "" ? Number(editForm.reminderMaxCount) : undefined,
          expectedVersion: editTarget.version,
          idempotencyKey: newIdemKey("edit-storage"),
        },
      });
      toast.success("Fuel storage updated.");
      setEditTarget(null);
      loadData();
    } catch (err) {
      showFuelError(err, "Failed to update fuel storage");
    } finally {
      setSubmitting(false);
    }
  };

  const actions = useMemo(
    () => [
      {
        label: "View Ledger & Details",
        icon: IconEye,
        onClick: (s) =>
          navigate(ROUTES.MACHINERY.FUEL_STORAGE_DETAILS.replace(":storageId", s.id)),
      },
      {
        label: "Edit Storage",
        icon: IconEdit,
        hidden: () => !canManage,
        onClick: (s) => {
          setEditTarget(s);
          setEditForm({
            name: s.name || "",
            locationText: s.locationText || "",
            measuredCapacityLitres:
              s.measuredCapacityLitres != null ? String(s.measuredCapacityLitres) : "",
            measurementMethod: s.measurementMethod || "DIP_ROD",
            lowStockThresholdLitres:
              s.lowStockThresholdLitres != null ? String(s.lowStockThresholdLitres) : "",
            lowStockRecoveryLitres:
              s.lowStockRecoveryLitres != null ? String(s.lowStockRecoveryLitres) : "",
            lowStockAlertsEnabled: s.lowStockAlertsEnabled !== false,
            reminderCadenceMinutes:
              s.reminderCadenceMinutes != null ? String(s.reminderCadenceMinutes) : "",
            reminderMaxCount: s.reminderMaxCount != null ? String(s.reminderMaxCount) : "",
          });
        },
      },
      {
        label: "Opening Balance",
        icon: IconFlag,
        hidden: (s) => !canManage || Boolean(s.initializedAt) || !s.active,
        onClick: (s) => {
          setOpeningTarget(s);
          setOpeningForm({
            ...EMPTY_OPENING,
            countedAt: new Date().toISOString().slice(0, 16),
          });
        },
      },
      {
        label: "Deactivate",
        icon: IconPower,
        hidden: (s) => !canManage || !s.active,
        onClick: (s) => setDeactivateTarget(s),
      },
      {
        label: "Reactivate",
        icon: IconPower,
        hidden: (s) => !canManage || s.active,
        onClick: handleReactivate,
      },
    ],
    [canManage, navigate, handleReactivate]
  );

  return (
    <div className="space-y-5">
      <PageHeaderBanner
        title="Fuel & Diesel Storages"
        description="Manage site diesel tanks, opening balances, posted stock levels, and low-stock thresholds."
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <StatCard key={s.key} color={s.color} label={s.label} value={s.value} icon={s.icon} />
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <PermissionLock
          allowed={canManage}
          permission={PERMISSIONS.MACHINERY.FUEL_MANAGE}
          reason="Requires Fuel Manage permission."
        >
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
          >
            <IconPlus size={15} />
            <span>Create Storage</span>
          </button>
        </PermissionLock>
        <RefreshButton
          onClick={() => loadData()}
          loading={isLoadingStorages}
          className="h-9 w-9 inline-flex items-center justify-center border border-slate-200 dark:border-slate-700/60"
        />
      </div>

      {storagesError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {storagesError}
        </div>
      )}

      <ListFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by tank code, name, or site..."
        filters={[
          {
            id: "fuel-site-filter",
            label: "Site",
            value: siteFilter,
            onChange: setSiteFilter,
            options: [
              { value: "ALL", label: "All Sites" },
              ...sites.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` })),
            ],
          },
          {
            id: "fuel-active-filter",
            label: "Status",
            value: activeFilter,
            onChange: setActiveFilter,
            options: [
              { value: "ALL", label: "All Statuses" },
              { value: "ACTIVE", label: "Active" },
              { value: "INACTIVE", label: "Inactive" },
            ],
          },
        ]}
      />

      <DataTable
        columns={columns}
        data={filtered}
        actions={actions}
        loading={isLoadingStorages}
        onRowClick={(s) =>
          navigate(ROUTES.MACHINERY.FUEL_STORAGE_DETAILS.replace(":storageId", s.id))
        }
        empty={{
          icon: IconGasStation,
          title: "No Fuel Storages Yet",
          description: "Create a diesel tank or storage to begin tracking receipts and stock.",
        }}
      />

      {storagesNextCursor && (
        <div className="flex justify-center">
          <button
            type="button"
            disabled={isLoadingStorages}
            onClick={() => loadData(storagesNextCursor)}
            className="btn btn-outline btn-sm"
          >
            Load More
          </button>
        </div>
      )}

      {/* Create Storage Modal */}
      <ModalBasic
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Fuel Storage"
        size="lg"
      >
        <form onSubmit={handleCreate} className="space-y-4 p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SelectField
              id="fs-site"
              label="Site"
              required
              value={createForm.siteId}
              onChange={(e) => setCreateForm((f) => ({ ...f, siteId: e.target.value }))}
              options={[
                { value: "", label: "Select site..." },
                ...sites.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` })),
              ]}
            />
            <SelectField
              id="fs-dept"
              label="Responsible Machinery Dept"
              required
              value={createForm.departmentId}
              onChange={(e) => setCreateForm((f) => ({ ...f, departmentId: e.target.value }))}
              options={[
                { value: "", label: "Select department..." },
                ...(machineryDepts.length ? machineryDepts : departments).map((d) => ({
                  value: d.id,
                  label: `${d.name}${d.code ? ` (${d.code})` : ""}`,
                })),
              ]}
            />
            <InputField
              id="fs-code"
              label="Storage Code"
              required
              placeholder="e.g. TNK-01"
              value={createForm.code}
              onChange={(e) => setCreateForm((f) => ({ ...f, code: e.target.value }))}
            />
            <InputField
              id="fs-name"
              label="Storage Name"
              required
              placeholder="e.g. Main diesel tank"
              value={createForm.name}
              onChange={(e) => setCreateForm((f) => ({ ...f, name: e.target.value }))}
            />
            <InputField
              id="fs-cap"
              label="Capacity (Litres)"
              type="number"
              step="0.001"
              value={createForm.measuredCapacityLitres}
              onChange={(e) =>
                setCreateForm((f) => ({ ...f, measuredCapacityLitres: e.target.value }))
              }
            />
            <SelectField
              id="fs-method"
              label="Measurement Method"
              value={createForm.measurementMethod}
              onChange={(e) => setCreateForm((f) => ({ ...f, measurementMethod: e.target.value }))}
              options={MEASUREMENT_METHOD_OPTIONS}
            />
            <InputField
              id="fs-low"
              label="Low-Stock Threshold (L)"
              type="number"
              step="0.001"
              value={createForm.lowStockThresholdLitres}
              onChange={(e) =>
                setCreateForm((f) => ({ ...f, lowStockThresholdLitres: e.target.value }))
              }
            />
            <InputField
              id="fs-rec"
              label="Recovery Threshold (L)"
              type="number"
              step="0.001"
              value={createForm.lowStockRecoveryLitres}
              onChange={(e) =>
                setCreateForm((f) => ({ ...f, lowStockRecoveryLitres: e.target.value }))
              }
            />
          </div>
          <InputField
            id="fs-loc"
            label="Location Details"
            placeholder="e.g. North yard, behind batching plant"
            value={createForm.locationText}
            onChange={(e) => setCreateForm((f) => ({ ...f, locationText: e.target.value }))}
          />
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/60">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn btn-outline btn-sm">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn btn-primary btn-sm">
              {submitting ? "Creating..." : "Create Storage"}
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Opening Balance Modal */}
      <ModalBasic
        isOpen={Boolean(openingTarget)}
        onClose={() => setOpeningTarget(null)}
        title={openingTarget ? `Opening Balance — ${openingTarget.name}` : "Opening Balance"}
        size="md"
      >
        <form onSubmit={handleOpening} className="space-y-4 p-5">
          <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
            Opening balance can only be initialized once. Use adjustments or reversals for later corrections.
          </p>
          <InputField
            id="ob-qty"
            label="Observed Quantity (Litres)"
            type="number"
            min="0"
            step="0.001"
            required
            value={openingForm.observedQuantityLitres}
            onChange={(e) =>
              setOpeningForm((f) => ({ ...f, observedQuantityLitres: e.target.value }))
            }
          />
          <InputField
            id="ob-at"
            label="Counted At"
            type="datetime-local"
            required
            value={openingForm.countedAt}
            onChange={(e) => setOpeningForm((f) => ({ ...f, countedAt: e.target.value }))}
          />
          <SelectField
            id="ob-method"
            label="Measurement Method"
            value={openingForm.measurementMethod}
            onChange={(e) =>
              setOpeningForm((f) => ({ ...f, measurementMethod: e.target.value }))
            }
            options={MEASUREMENT_METHOD_OPTIONS}
          />
          <TextareaField
            id="ob-note"
            label="Note"
            placeholder="Commissioning count notes..."
            value={openingForm.note}
            onChange={(e) => setOpeningForm((f) => ({ ...f, note: e.target.value }))}
          />
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/60">
            <button type="button" onClick={() => setOpeningTarget(null)} className="btn btn-outline btn-sm">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn btn-primary btn-sm">
              {submitting ? "Initializing..." : "Initialize Storage"}
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Edit Storage Modal */}
      <ModalBasic
        isOpen={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={editTarget ? `Edit Storage — ${editTarget.code}` : "Edit Storage"}
        size="lg"
      >
        <form onSubmit={handleUpdateStorage} className="space-y-4 p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              id="es-name"
              label="Storage Name"
              required
              value={editForm.name}
              onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
            />
            <SelectField
              id="es-method"
              label="Measurement Method"
              value={editForm.measurementMethod}
              onChange={(e) => setEditForm((f) => ({ ...f, measurementMethod: e.target.value }))}
              options={MEASUREMENT_METHOD_OPTIONS}
            />
            <InputField
              id="es-cap"
              label="Capacity (Litres)"
              type="number"
              step="0.001"
              value={editForm.measuredCapacityLitres}
              onChange={(e) =>
                setEditForm((f) => ({ ...f, measuredCapacityLitres: e.target.value }))
              }
            />
            <InputField
              id="es-low"
              label="Low-Stock Threshold (L)"
              type="number"
              step="0.001"
              min="0"
              value={editForm.lowStockThresholdLitres}
              onChange={(e) =>
                setEditForm((f) => ({ ...f, lowStockThresholdLitres: e.target.value }))
              }
            />
            <InputField
              id="es-rec"
              label="Recovery Threshold (L)"
              type="number"
              step="0.001"
              min="0"
              value={editForm.lowStockRecoveryLitres}
              onChange={(e) =>
                setEditForm((f) => ({ ...f, lowStockRecoveryLitres: e.target.value }))
              }
            />
            <InputField
              id="es-cadence"
              label="Reminder Cadence (min)"
              type="number"
              min="5"
              max="10080"
              value={editForm.reminderCadenceMinutes}
              onChange={(e) =>
                setEditForm((f) => ({ ...f, reminderCadenceMinutes: e.target.value }))
              }
            />
            <InputField
              id="es-max"
              label="Max Reminders"
              type="number"
              min="0"
              max="100"
              value={editForm.reminderMaxCount}
              onChange={(e) => setEditForm((f) => ({ ...f, reminderMaxCount: e.target.value }))}
            />
            <label className="flex items-center gap-2 pt-6 text-xs text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={editForm.lowStockAlertsEnabled}
                onChange={(e) =>
                  setEditForm((f) => ({ ...f, lowStockAlertsEnabled: e.target.checked }))
                }
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              Enable low-stock alerts
            </label>
          </div>
          <InputField
            id="es-loc"
            label="Location Details"
            value={editForm.locationText}
            onChange={(e) => setEditForm((f) => ({ ...f, locationText: e.target.value }))}
          />
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-2 dark:border-slate-700/60">
            <button type="button" onClick={() => setEditTarget(null)} className="btn btn-outline btn-sm">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn btn-primary btn-sm">
              {submitting ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Deactivate Modal */}
      <ModalBasic
        isOpen={Boolean(deactivateTarget)}
        onClose={() => setDeactivateTarget(null)}
        title={deactivateTarget ? `Deactivate ${deactivateTarget.code}` : "Deactivate Storage"}
        size="sm"
      >
        <form onSubmit={handleDeactivate} className="space-y-4 p-5">
          <TextareaField
            id="deact-reason"
            label="Reason"
            required
            placeholder="Explain why this storage is being deactivated..."
            value={deactivateReason}
            onChange={(e) => setDeactivateReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDeactivateTarget(null)} className="btn btn-outline btn-sm">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn btn-sm bg-rose-600 text-white hover:bg-rose-700">
              {submitting ? "Deactivating..." : "Deactivate"}
            </button>
          </div>
        </form>
      </ModalBasic>
    </div>
  );
}
