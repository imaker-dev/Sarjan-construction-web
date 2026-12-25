import DataTable from "@components/ui/DataTable";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import ModalAction from "@components/ui/ModalAction";
import ModalBasic from "@components/ui/ModalBasic";
import StatusBadge from "@components/ui/StatusBadge";
import { SelectField } from "@components/fields/SelectField";
import AddEmployeeOperationModal from "../components/AddEmployeeOperationModal";
import employeeApi from "@store/api/employee.api";
import { extractApiError } from "@utils/error.handlers";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";
import { toast } from "sonner";
import { useQueryParams } from "@hooks/useQueryParams";
import { useAccess } from "@hooks/useAccess";
import { PERMISSIONS } from "@constants/permissions";
import {
  getEmployeeOperations,
  assignEmployeeOperation,
  revokeEmployeeOperation,
  updateEmployeeOperationStatus,
} from "@store/slices/employee.slice";
import { History, Layers, Plus, Power, PowerOff, ShieldAlert, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { handleResponse } from "@utils/async.utils";

const EmployeeOperationsPage = () => {
  const dispatch = useDispatch();
  const { get } = useQueryParams();
  const employeeId = get("employeeId");
  const { can, user } = useAccess();
  const isCompanyAdmin = Boolean(user?.isCompanyScoped);
  const canAssignOps =
    isCompanyAdmin ||
    can({
      permissions: [
        PERMISSIONS.OPERATION.EMPLOYEE_ASSIGN,
        PERMISSIONS.EMPLOYEE.MANAGE,
      ],
    });

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedOperation, setSelectedOperation] = useState(null);
  const [statusConfirmation, setStatusConfirmation] = useState(null);
  const [auditModal, setAuditModal] = useState({ open: false, items: [], loading: false });
  const [bulkModal, setBulkModal] = useState({
    open: false,
    keys: [],
    status: "INACTIVE",
    submitting: false,
  });

  const {
    isLoadingOperations,
    isAssigningOperation,
    isRevokingOperation,
    isUpdatingOperationStatus,
    employeeOperations = [],
  } = useSelector((state) => state.employee);

  const fetchEmployeeOperations = useCallback(() => {
    if (!employeeId) return;

    dispatch(getEmployeeOperations(employeeId));
  }, [dispatch, employeeId]);

  useEffect(() => {
    fetchEmployeeOperations();
  }, [fetchEmployeeOperations]);

  const assignedOperationKeys = useMemo(
    () => employeeOperations.map((item) => item.operationKey || item.key),
    [employeeOperations],
  );

  // Assign Operation
  const handleAssignOperation = async (operation, extra = {}) => {
    await handleResponse(
      dispatch(
        assignEmployeeOperation({
          id: employeeId,
          values: {
            operationKey: operation.key,
            ...extra,
          },
        }),
      ),
      () => {
        setIsAddModalOpen(false);
        fetchEmployeeOperations();
      },
    );
  };

  const openAuditModal = async () => {
    setAuditModal({ open: true, items: [], loading: true });
    try {
      const res = await employeeApi.getEmployeeOperationsAuditApi({
        id: employeeId,
        params: { limit: 50 },
      });
      const items = res.data?.items || (Array.isArray(res.data) ? res.data : []);
      setAuditModal({ open: true, items, loading: false });
    } catch (err) {
      setAuditModal({ open: true, items: [], loading: false });
      toast.error(extractApiError(err, "Failed to load operations audit log"));
    }
  };

  const handleBulkSubmit = async (e) => {
    e.preventDefault();
    if (!bulkModal.keys.length) return;
    setBulkModal((p) => ({ ...p, submitting: true }));
    try {
      await employeeApi.bulkUpdateEmployeeOperationsStatusApi({
        id: employeeId,
        values: {
          operationKeys: bulkModal.keys,
          status: bulkModal.status,
        },
      });
      toast.success(`Updated ${bulkModal.keys.length} operation(s)`);
      setBulkModal({ open: false, keys: [], status: "INACTIVE", submitting: false });
      fetchEmployeeOperations();
    } catch (err) {
      setBulkModal((p) => ({ ...p, submitting: false }));
      toast.error(extractApiError(err, "Bulk update failed"));
    }
  };

  // Revoke Operation
  const handleRevokeOperation = async () => {
    if (!selectedOperation) return;

    await handleResponse(
      dispatch(
        revokeEmployeeOperation({
          id: employeeId,
          operationKey: selectedOperation.operationKey || selectedOperation.key,
        }),
      ),
      () => {
        setSelectedOperation(null);
        fetchEmployeeOperations();
      },
    );
  };

  const handleToggleOperationStatus = (operation) => {
    const nextStatus = operation.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";

    setStatusConfirmation({
      operation,
      nextStatus,
    });
  };

  const handleConfirmStatusChange = async () => {
    if (!statusConfirmation) return;

    const { operation, nextStatus } = statusConfirmation;

    await handleResponse(
      dispatch(
        updateEmployeeOperationStatus({
          id: employeeId,
          operationKey: operation.operationKey || operation.key,
          values: { status: nextStatus },
        }),
      ),
      () => {
        setStatusConfirmation(null);
      },
    );
  };

  const handleCloseStatusConfirmation = () => {
    if (isUpdatingOperationStatus) return;
    setStatusConfirmation(null);
  };

  const columns = [
    {
      key: "name",
      header: "Operation",
      render: (row) => (
        <div className="min-w-[220px]">
          <p className="text-sm font-medium text-gray-800 dark:text-gray-100">
            {row.name || row.operation?.name || "—"}
          </p>

          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            {row.operationKey || row.operation?.key || "—"}
          </p>
        </div>
      ),
    },
    {
      key: "description",
      header: "Description",
      mobileStacked: true,
      render: (row) => (
        <div className="min-w-[280px] max-w-[320px] ">
          <p className="text-sm leading-5 text-gray-600 dark:text-gray-300">
            {row.operation?.description || row.description || "—"}
          </p>
        </div>
      ),
    },
    {
      key: "domain",
      header: "Domain",
      render: (row) => (
        <span className="text-sm text-gray-600 dark:text-gray-300">
          {(row.domain || row.operation?.domain || "—").replaceAll("_", " ")}
        </span>
      ),
    },
    {
      key: "source",
      header: "Source",
      render: (row) => {
        const source =
          row.source || (row.inherited ? "DEPARTMENT" : "EMPLOYEE");

        const sourceConfig = {
          DEPARTMENT: {
            label: "Department",
            className:
              "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
          },
          ROLE: {
            label: "Role",
            className:
              "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
          },
          EMPLOYEE: {
            label: "Employee",
            className:
              "bg-violet-50 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400",
          },
        };

        const config = sourceConfig[source] || sourceConfig.EMPLOYEE;

        return (
          <span
            className={`rounded-md px-2.5 py-1 text-xs font-medium ${config.className}`}
          >
            {config.label}
          </span>
        );
      },
    },

    {
      key: "status",
      header: "Status",
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <div className="form-switch">
            <input
              type="checkbox"
              id={`operation-status-${row.operationKey || row.key}`}
              className="sr-only"
              checked={row.status === "ACTIVE"}
              onChange={() => handleToggleOperationStatus(row)}
              disabled={
                !canAssignOps ||
                isUpdatingOperationStatus ||
                !["ACTIVE", "INACTIVE"].includes(row.status)
              }
            />

            <label htmlFor={`operation-status-${row.operationKey || row.key}`}>
              <span aria-hidden="true" />
              <span className="sr-only">Toggle operation status</span>
            </label>
          </div>

          <span className="text-xs text-slate-500 dark:text-slate-400">
            {row.status || "—"}
          </span>
        </div>
      ),
    },
  ];

  const actions = canAssignOps
    ? [
        {
          label: "Revoke Operation",
          icon: Trash2,
          danger: true,
          onClick: (row) => setSelectedOperation(row),
        },
      ]
    : undefined;

  return (
    <div className="space-y-5">
      <PageHeaderBanner title="Employee Operations" />

      <DataTable
        title="Assigned Operations"
        columns={columns}
        data={employeeOperations}
        actions={actions}
        loading={isLoadingOperations}
        headerActions={[
          {
            label: "Audit Log",
            icon: History,
            variant: "outline",
            onClick: openAuditModal,
          },
          ...(canAssignOps
            ? [
                {
                  label: "Bulk Status",
                  icon: Layers,
                  variant: "outline",
                  onClick: () =>
                    setBulkModal({ open: true, keys: [], status: "INACTIVE", submitting: false }),
                },
                {
                  label: "Add Operation",
                  icon: Plus,
                  variant: "primary",
                  onClick: () => setIsAddModalOpen(true),
                },
              ]
            : []),
        ]}
        empty={{
          title: "No operations assigned",
          description:
            "Assign operations to this employee according to their responsibilities.",
        }}
      />

      <AddEmployeeOperationModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        assignedOperationKeys={assignedOperationKeys}
        loading={isAssigningOperation}
        onSubmit={handleAssignOperation}
      />

      <ModalAction
        isOpen={!!selectedOperation}
        onClose={() => setSelectedOperation(null)}
        title="Revoke Employee Operation"
        desc={`Are you sure you want to revoke "${
          selectedOperation?.name ||
          selectedOperation?.operation?.name ||
          "this operation"
        }" from this employee? The employee will lose access to this operation.`}
        icon={ShieldAlert}
        onSubmit={handleRevokeOperation}
        loading={isRevokingOperation}
        theme="danger"
        submitText="Revoke Operation"
        loadingText="Revoking..."
        cancelText="Keep Operation"
        size="md"
      />

      <ModalAction
        id="employee-operation-status-confirmation"
        isOpen={!!statusConfirmation}
        onClose={handleCloseStatusConfirmation}
        onSubmit={handleConfirmStatusChange}
        title={
          statusConfirmation?.nextStatus === "ACTIVE"
            ? "Activate Operation"
            : "Deactivate Operation"
        }
        desc="Please review the operation before confirming this status change."
        icon={statusConfirmation?.nextStatus === "ACTIVE" ? Power : PowerOff}
        theme={
          statusConfirmation?.nextStatus === "ACTIVE" ? "success" : "warning"
        }
        submitText={
          statusConfirmation?.nextStatus === "ACTIVE"
            ? "Activate Operation"
            : "Deactivate Operation"
        }
        loadingText="Updating Status..."
        loading={isUpdatingOperationStatus}
        submitDisabled={!statusConfirmation}
        cancelText="Cancel"
      >
        <div className="rounded-xl border border-border bg-muted/30 p-4">
          <p className="text-sm font-semibold text-foreground">
            {statusConfirmation?.operation?.name ||
              statusConfirmation?.operation?.operation?.name ||
              "—"}
          </p>

          <p className="mt-1 text-xs text-muted-foreground">
            {statusConfirmation?.operation?.operationKey ||
              statusConfirmation?.operation?.operation?.key ||
              "—"}
          </p>
        </div>

        <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
          {statusConfirmation?.nextStatus === "ACTIVE"
            ? "This operation will be activated and made available to the employee."
            : "This operation will be deactivated and the employee will no longer be able to use it."}
        </p>
      </ModalAction>

      {/* Operations Audit Log Modal */}
      <ModalBasic
        isOpen={auditModal.open}
        onClose={() => setAuditModal({ open: false, items: [], loading: false })}
        title="Operations Access Audit Log"
        size="lg"
      >
        <div className="p-6 space-y-3 max-h-[70vh] overflow-y-auto">
          {auditModal.loading ? (
            <p className="text-xs text-slate-400">Loading audit events...</p>
          ) : !auditModal.items.length ? (
            <p className="text-xs text-slate-400">No operation audit events found.</p>
          ) : (
            auditModal.items.map((ev, i) => (
              <div
                key={ev.id || i}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-700/60 p-3 text-xs"
              >
                <div>
                  <span className="font-mono font-semibold block">{ev.operationKey}</span>
                  <span className="text-[11px] text-slate-400">
                    {formatText(ev.action)} • {formatDate(ev.occurredAt || ev.createdAt)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {ev.eligibilityBasis && (
                    <StatusBadge
                      label={formatText(ev.eligibilityBasis)}
                      tone="indigo"
                      size="xs"
                    />
                  )}
                  {ev.departmentId && (
                    <span className="font-mono text-[10px] text-slate-400">
                      Dept: {ev.departmentId.slice(0, 8)}…
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </ModalBasic>

      {/* Bulk Status Modal */}
      <ModalBasic
        isOpen={bulkModal.open}
        onClose={() => setBulkModal({ open: false, keys: [], status: "INACTIVE", submitting: false })}
        title="Bulk Update Operation Status"
        size="md"
      >
        <form onSubmit={handleBulkSubmit} className="p-6 space-y-4">
          <SelectField
            label="Target Status"
            options={[
              { value: "INACTIVE", label: "Disable (INACTIVE)" },
              { value: "ACTIVE", label: "Enable (ACTIVE)" },
            ]}
            value={bulkModal.status}
            onChange={(e) => setBulkModal((p) => ({ ...p, status: e.target.value }))}
          />
          <div className="max-h-60 overflow-y-auto space-y-1.5 rounded-lg border border-slate-200 dark:border-slate-700/60 p-3">
            {employeeOperations.map((op) => {
              const key = op.operationKey || op.key;
              const checked = bulkModal.keys.includes(key);
              return (
                <label key={key} className="flex items-center gap-2 text-xs cursor-pointer py-1">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setBulkModal((p) => ({
                        ...p,
                        keys: checked ? p.keys.filter((k) => k !== key) : [...p.keys, key],
                      }))
                    }
                  />
                  <span className="font-mono">{key}</span>
                </label>
              );
            })}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() =>
                setBulkModal({ open: false, keys: [], status: "INACTIVE", submitting: false })
              }
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={bulkModal.submitting || !bulkModal.keys.length}
              className="btn btn-primary btn-sm"
            >
              {bulkModal.submitting
                ? "Updating..."
                : `Apply to ${bulkModal.keys.length} Operation(s)`}
            </button>
          </div>
        </form>
      </ModalBasic>
    </div>
  );
};

export default EmployeeOperationsPage;
