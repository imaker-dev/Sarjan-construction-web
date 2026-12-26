import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useFormik } from "formik";
import * as Yup from "yup";
import {
  IconEdit,
  IconPlus,
  IconPower,
  IconTruckDelivery,
} from "@tabler/icons-react";
import { toast } from "sonner";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import DataTable from "@components/ui/DataTable";
import ListFilterBar from "@components/ui/ListFilterBar";
import ModalBasic from "@components/ui/ModalBasic";
import RefreshButton from "@components/ui/RefreshButton";
import StatusBadge from "@components/ui/StatusBadge";
import PermissionLock from "@components/ui/PermissionLock";
import { InputField } from "@components/fields/InputField";
import MachineryActionConfirmModal from "../components/MachineryActionConfirmModal";
import {
  createMachineryProvider,
  listMachineryProviders,
  updateMachineryProvider,
  updateMachineryProviderStatus,
} from "@store/slices/machinery.slice";
import useAccess from "@hooks/useAccess";
import { PERMISSIONS } from "@constants/permissions";
import { PROVIDER_ROLE_OPTIONS } from "../machinery.constants";
import { formatText } from "@utils/text.utils";

export default function MachineryProvidersPage() {
  const dispatch = useDispatch();
  const { can } = useAccess();
  const canManage = can({ permissions: [PERMISSIONS.MACHINERY.PROVIDER_MANAGE] });

  const { providers, providersNextCursor, isLoadingProviders, isMutating } =
    useSelector((state) => state.machinery);

  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProvider, setEditingProvider] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);

  const loadProviders = useCallback(
    (cursor = null) => {
      dispatch(
        listMachineryProviders({
          append: Boolean(cursor),
          ...(cursor ? { cursor } : {}),
          ...(roleFilter !== "ALL" ? { role: roleFilter } : {}),
          ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
          limit: 50,
        })
      );
    },
    [dispatch, roleFilter, statusFilter]
  );

  useEffect(() => {
    loadProviders();
  }, [loadProviders]);

  const filteredProviders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return providers;
    return providers.filter((p) =>
      [p.code, p.name, p.contactName, p.contactPhone, p.gstNumber]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [providers, searchTerm]);

  const formik = useFormik({
    initialValues: {
      code: "",
      name: "",
      roles: ["SUPPLIER"],
      contactName: "",
      contactPhone: "",
      gstNumber: "",
      panNumber: "",
    },
    validationSchema: Yup.object({
      code: Yup.string().trim().required("Provider code is required"),
      name: Yup.string().trim().required("Provider name is required"),
      roles: Yup.array().min(1, "Select at least one role"),
    }),
    onSubmit: async (values, { resetForm }) => {
      const payload = {
        code: values.code.trim(),
        name: values.name.trim(),
        roles: values.roles,
        ...(values.contactName.trim() ? { contactName: values.contactName.trim() } : {}),
        ...(values.contactPhone.trim() ? { contactPhone: values.contactPhone.trim() } : {}),
        ...(values.gstNumber.trim() ? { gstNumber: values.gstNumber.trim() } : {}),
        ...(values.panNumber.trim() ? { panNumber: values.panNumber.trim() } : {}),
      };
      try {
        if (editingProvider) {
          await dispatch(
            updateMachineryProvider({
              id: editingProvider.id,
              values: { ...payload, expectedVersion: editingProvider.version ?? 0 },
            })
          ).unwrap();
          toast.success("Provider updated");
        } else {
          await dispatch(createMachineryProvider(payload)).unwrap();
          toast.success("Provider created");
        }
        resetForm();
        setEditingProvider(null);
        setModalOpen(false);
        loadProviders();
      } catch {
        // handled in slice
      }
    },
  });

  const openCreate = () => {
    setEditingProvider(null);
    formik.resetForm();
    setModalOpen(true);
  };

  const openEdit = useCallback(
    (p) => {
      setEditingProvider(p);
      formik.resetForm({
        values: {
          code: p.code || "",
          name: p.name || "",
          roles: p.roles?.length ? p.roles : ["SUPPLIER"],
          contactName: p.contactName || "",
          contactPhone: p.contactPhone || "",
          gstNumber: p.gstNumber || "",
          panNumber: p.panNumber || "",
        },
      });
      setModalOpen(true);
    },
    [formik]
  );

  const confirmToggleStatus = useCallback(async () => {
    if (!statusTarget) return;
    const next = statusTarget.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    try {
      await dispatch(
        updateMachineryProviderStatus({
          id: statusTarget.id,
          status: next,
          expectedVersion: statusTarget.version ?? 0,
        })
      ).unwrap();
      toast.success(`Provider marked ${next}`);
      setStatusTarget(null);
      loadProviders();
    } catch {
      // handled in slice
    }
  }, [dispatch, loadProviders, statusTarget]);

  const columns = useMemo(
    () => [
      {
        key: "name",
        header: "Provider",
        render: (p) => (
          <div>
            <span className="font-semibold text-xs block text-slate-800 dark:text-slate-100">
              {p.name}
            </span>
            <span className="text-[11px] font-mono text-slate-400">{p.code}</span>
          </div>
        ),
      },
      {
        key: "roles",
        header: "Roles",
        render: (p) => (
          <div className="flex flex-wrap gap-1">
            {(p.roles || []).map((r) => (
              <StatusBadge key={r} label={formatText(r)} tone="indigo" size="xs" />
            ))}
          </div>
        ),
      },
      {
        key: "contact",
        header: "Contact",
        render: (p) => (
          <div className="text-xs">
            <span className="block">{p.contactName || "—"}</span>
            <span className="text-[11px] text-slate-400 tabular-nums">
              {p.contactPhone || "Not entered"}
            </span>
          </div>
        ),
      },
      {
        key: "tax",
        header: "GST / PAN",
        render: (p) => (
          <div className="text-[11px] font-mono">
            <span className="block">{p.gstNumber || "—"}</span>
            <span className="text-slate-400">{p.panNumber || ""}</span>
          </div>
        ),
      },
      {
        key: "status",
        header: "Status",
        render: (p) => (
          <StatusBadge
            label={formatText(p.status || "ACTIVE")}
            tone={p.status === "ACTIVE" ? "emerald" : "slate"}
            size="xs"
          />
        ),
      },
    ],
    []
  );

  const actions = useMemo(
    () => [
      {
        label: "Edit Provider",
        icon: IconEdit,
        locked: () => !canManage,
        lockReason: "Requires permission to manage equipment providers.",
        onClick: openEdit,
      },
      {
        label: "Activate Provider",
        icon: IconPower,
        hidden: (p) => p.status === "ACTIVE",
        locked: () => !canManage,
        lockReason: "Requires permission to manage equipment providers.",
        onClick: (p) => setStatusTarget(p),
      },
      {
        label: "Deactivate Provider",
        icon: IconPower,
        hidden: (p) => p.status !== "ACTIVE",
        locked: () => !canManage,
        lockReason: "Requires permission to manage equipment providers.",
        onClick: (p) => setStatusTarget(p),
      },
    ],
    [canManage, openEdit]
  );

  return (
    <div className="space-y-6 pb-12">
      <PageHeaderBanner
        title="Equipment Providers"
        breadcrumbs={[
          { label: "Machinery", to: "/machinery" },
          { label: "Providers" },
        ]}
      />

      <div className="flex items-center justify-end gap-2">
        <PermissionLock
          allowed={canManage}
          permission={PERMISSIONS.MACHINERY.PROVIDER_MANAGE}
          reason="Requires permission to manage equipment providers."
        >
          <button
            type="button"
            onClick={openCreate}
            className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
          >
            <IconPlus size={15} />
            <span>Add Provider</span>
          </button>
        </PermissionLock>
        <RefreshButton
          onClick={() => loadProviders()}
          loading={isLoadingProviders}
          className="h-9 w-9 inline-flex items-center justify-center border border-slate-200 dark:border-slate-700/60"
        />
      </div>

      <ListFilterBar
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search by name, code, phone, or GST..."
        filters={[
          {
            id: "provider-role",
            label: "Role",
            value: roleFilter,
            onChange: setRoleFilter,
            options: [{ value: "ALL", label: "All Roles" }, ...PROVIDER_ROLE_OPTIONS],
          },
          {
            id: "provider-status",
            label: "Status",
            value: statusFilter,
            onChange: setStatusFilter,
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
        data={filteredProviders}
        actions={actions}
        loading={isLoadingProviders}
        empty={{
          icon: IconTruckDelivery,
          title: "No Providers Found",
          description: "Add equipment suppliers, rental vendors, or client providers.",
        }}
      />

      {providersNextCursor && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => loadProviders(providersNextCursor)}
            className="btn btn-outline btn-sm"
            disabled={isLoadingProviders}
          >
            Load More
          </button>
        </div>
      )}

      <ModalBasic
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingProvider ? `Edit Provider: ${editingProvider.name}` : "Add Equipment Provider"}
        size="md"
      >
        <form onSubmit={formik.handleSubmit} className="space-y-4 p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              id="code"
              name="code"
              label="Provider Code"
              placeholder="e.g. ABC-EQUIP"
              required
              disabled={Boolean(editingProvider)}
              value={formik.values.code}
              onChange={formik.handleChange}
              error={formik.touched.code && formik.errors.code}
            />
            <InputField
              id="name"
              name="name"
              label="Provider Name"
              placeholder="e.g. ABC Equipment Rentals Pvt Ltd"
              required
              value={formik.values.name}
              onChange={formik.handleChange}
              error={formik.touched.name && formik.errors.name}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-200">
              Provider Roles <span className="text-rose-500">*</span>
            </label>
            <div className="flex flex-wrap gap-3 text-xs">
              {PROVIDER_ROLE_OPTIONS.map((opt) => {
                const checked = formik.values.roles.includes(opt.value);
                return (
                  <label key={opt.value} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        const next = checked
                          ? formik.values.roles.filter((r) => r !== opt.value)
                          : [...formik.values.roles, opt.value];
                        formik.setFieldValue("roles", next);
                      }}
                    />
                    <span>{opt.label}</span>
                  </label>
                );
              })}
            </div>
            {formik.touched.roles && formik.errors.roles && (
              <p className="mt-1 text-xs text-rose-500">{formik.errors.roles}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              id="contactName"
              name="contactName"
              label="Contact Person"
              value={formik.values.contactName}
              onChange={formik.handleChange}
            />
            <InputField
              id="contactPhone"
              name="contactPhone"
              label="Contact Phone"
              placeholder="+919812345678"
              value={formik.values.contactPhone}
              onChange={formik.handleChange}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              id="gstNumber"
              name="gstNumber"
              label="GST Number"
              value={formik.values.gstNumber}
              onChange={formik.handleChange}
            />
            <InputField
              id="panNumber"
              name="panNumber"
              label="PAN Number"
              value={formik.values.panNumber}
              onChange={formik.handleChange}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={isMutating}>
              {isMutating ? "Saving..." : editingProvider ? "Save Changes" : "Create Provider"}
            </button>
          </div>
        </form>
      </ModalBasic>

      <MachineryActionConfirmModal
        isOpen={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={confirmToggleStatus}
        title={
          statusTarget?.status === "ACTIVE"
            ? "Deactivate Provider"
            : "Activate Provider"
        }
        description={
          statusTarget
            ? statusTarget.status === "ACTIVE"
              ? `Deactivate "${statusTarget.name}"? It will no longer appear for new machine onboarding.`
              : `Activate "${statusTarget.name}" so it can be selected for equipment records?`
            : ""
        }
        confirmLabel={
          statusTarget?.status === "ACTIVE" ? "Deactivate" : "Activate"
        }
        tone={statusTarget?.status === "ACTIVE" ? "danger" : "primary"}
        loading={isMutating}
      />
    </div>
  );
}
