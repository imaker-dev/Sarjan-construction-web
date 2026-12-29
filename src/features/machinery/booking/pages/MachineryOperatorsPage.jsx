import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  IconBan,
  IconCheck,
  IconEye,
  IconUserCog,
  IconUserPlus,
} from "@tabler/icons-react";
import { toast } from "sonner";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import DataTable from "@components/ui/DataTable";
import ListFilterBar from "@components/ui/ListFilterBar";
import RefreshButton from "@components/ui/RefreshButton";
import StatusBadge from "@components/ui/StatusBadge";
import ModalBasic from "@components/ui/ModalBasic";
import PermissionLock from "@components/ui/PermissionLock";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import RegisterOperatorModal from "../components/RegisterOperatorModal";
import { listSites } from "@store/slices/site.slice";
import machineryBookingApi from "@store/api/machineryBooking.api";
import useAccess from "@hooks/useAccess";
import { extractList } from "@utils/api.utils";
import { ROUTES } from "@constants/routes";
import { formatText } from "@utils/text.utils";
import { formatDate } from "@utils/date.utils";
import {
  formatBookingErrorMessage,
  hasMachineryOperation,
} from "../booking.constants";

export default function MachineryOperatorsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useAccess();
  const canView = hasMachineryOperation(user, "MACHINERY_OPERATOR_VIEW");
  const canRegister = hasMachineryOperation(user, "MACHINERY_OPERATOR_REGISTER");
  const canSuspend = hasMachineryOperation(user, "MACHINERY_OPERATOR_SITE_SUSPEND");
  const canReinstate = hasMachineryOperation(user, "MACHINERY_OPERATOR_SITE_REINSTATE");

  const { sitesData } = useSelector((state) => state.site);
  const sites = useMemo(() => extractList(sitesData), [sitesData]);

  const [operators, setOperators] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [eligibilityFilter, setEligibilityFilter] = useState("ALL");
  const [workerClassFilter, setWorkerClassFilter] = useState("ALL");
  const [sourceKindFilter, setSourceKindFilter] = useState("ALL");
  const [siteFilter, setSiteFilter] = useState("ALL");

  const [registerOpen, setRegisterOpen] = useState(false);
  const [modal, setModal] = useState({ mode: null, operator: null });
  const [siteId, setSiteId] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const effectiveSiteId = siteId || sites[0]?.id || "";

  useEffect(() => {
    if (!sites.length) dispatch(listSites());
  }, [dispatch, sites.length]);

  const loadOperators = useCallback(
    async (cursor = null) => {
      if (!canView) return;
      setLoading(true);
      setError(null);
      try {
        const q = searchTerm.trim();
        const res = await machineryBookingApi.listMachineryOperatorsApi({
          ...(cursor ? { cursor } : {}),
          ...(q ? { q } : {}),
          ...(eligibilityFilter !== "ALL" ? { eligibility: eligibilityFilter } : {}),
          ...(workerClassFilter !== "ALL" ? { workerClass: workerClassFilter } : {}),
          ...(sourceKindFilter !== "ALL" ? { sourceKind: sourceKindFilter } : {}),
          ...(siteFilter !== "ALL" ? { siteId: siteFilter } : {}),
          limit: 50,
        });
        const rows = extractList(res.data, "items");
        setOperators((prev) => (cursor ? [...prev, ...rows] : rows));
        setNextCursor(res.data?.nextCursor ?? null);
      } catch (err) {
        setError(formatBookingErrorMessage(err, "Failed to load operators"));
      } finally {
        setLoading(false);
      }
    },
    [canView, eligibilityFilter, searchTerm, siteFilter, sourceKindFilter, workerClassFilter]
  );

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadOperators(null);
    });
    return () => {
      active = false;
    };
  }, [loadOperators]);

  const siteLabel = useCallback(
    (id) => {
      const s = sites.find((x) => x.id === id);
      return s ? `${s.code || s.name}` : id;
    },
    [sites]
  );

  const handleActionSubmit = async (e) => {
    e.preventDefault();
    if (!modal.operator || !effectiveSiteId || reason.trim().length < 10) {
      toast.error("Select a site and enter a reason (min 10 characters)");
      return;
    }
    const employeeId = modal.operator.employeeId || modal.operator.employee?.id;
    setSubmitting(true);
    try {
      if (modal.mode === "suspend") {
        await machineryBookingApi.suspendOperatorAtSiteApi({
          employeeId,
          values: { siteId: effectiveSiteId, reason: reason.trim() },
        });
        toast.success("Operator suspended at selected site");
      } else {
        await machineryBookingApi.reinstateOperatorAtSiteApi({
          employeeId,
          values: { siteId: effectiveSiteId, reason: reason.trim() },
        });
        toast.success("Operator reinstated at selected site");
      }
      setModal({ mode: null, operator: null });
      setReason("");
      loadOperators(null);
    } catch (err) {
      toast.error(formatBookingErrorMessage(err, "Failed to update operator site status"));
    } finally {
      setSubmitting(false);
    }
  };

  const columns = useMemo(
    () => [
      {
        key: "operator",
        header: "Operator",
        render: (row) => {
          const emp = row.employee || row;
          const empId = row.employeeId || emp.id;
          const isManaged = Boolean(row.managedWorker || row.workerClass === "MANAGED_WORKER");
          return (
            <div className="flex items-center gap-2.5 min-w-[190px]">
              {row.profilePhotoUrl ? (
                <img
                  src={row.profilePhotoUrl}
                  alt={emp.displayName || "Operator"}
                  className="h-9 w-9 shrink-0 rounded-full border border-slate-200 object-cover dark:border-slate-700"
                />
              ) : (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-50 text-xs font-semibold text-primary-600 dark:bg-primary-500/15 dark:text-primary-300">
                  {(emp.displayName || "O").slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 space-y-0.5">
                {empId ? (
                  <button
                    type="button"
                    onClick={() => navigate(`/machinery-operators/${empId}`)}
                    className="block truncate text-left text-xs font-semibold text-primary-600 hover:underline dark:text-primary-300"
                  >
                    {emp.displayName || "Operator"}
                  </button>
                ) : (
                  <span className="block truncate text-xs font-semibold">
                    {emp.displayName || "Operator"}
                  </span>
                )}
                <div className="flex flex-wrap items-center gap-1.5">
                  {emp.employeeCode && (
                    <span className="font-mono text-[10.5px] text-slate-500 dark:text-slate-400">
                      {emp.employeeCode}
                    </span>
                  )}
                  {isManaged && (
                    <StatusBadge label="Managed • No Login" tone="amber" size="xs" />
                  )}
                </div>
              </div>
            </div>
          );
        },
      },
      {
        key: "role",
        header: "Role & Experience",
        render: (row) => (
          <div className="text-xs">
            <span className="block font-medium text-slate-700 dark:text-slate-200">
              {row.designation || "—"}
            </span>
            {row.experienceStartDate && (
              <span className="block text-[11px] text-slate-400">
                Since {formatDate(row.experienceStartDate)}
              </span>
            )}
          </div>
        ),
      },
      {
        key: "engagement",
        header: "Sourcing / Engagement",
        render: (row) => {
          const eng = row.currentEngagement;
          const kind = eng?.sourceKind || row.sourceKind;
          if (!kind) return <span className="text-xs text-slate-400">—</span>;
          return (
            <div className="space-y-0.5 text-xs">
              <span className="block font-medium text-slate-700 dark:text-slate-200">
                {formatText(kind)}
              </span>
              <span className="block text-[10.5px] font-mono text-slate-500 dark:text-slate-400">
                {[eng?.siteCode, eng?.contractorCode, eng?.machineCode]
                  .filter(Boolean)
                  .join(" • ") || "—"}
              </span>
            </div>
          );
        },
      },
      {
        key: "eligibility",
        header: "Eligibility",
        render: (row) => (
          <StatusBadge
            label={formatText(row.eligibility || "ACTIVE")}
            tone={row.eligibility === "ACTIVE" ? "emerald" : "rose"}
            size="xs"
          />
        ),
      },
      {
        key: "suspensions",
        header: "Site Suspensions",
        render: (row) => {
          const ids = Array.isArray(row.suspendedSiteIds)
            ? row.suspendedSiteIds
            : Array.isArray(row.openSiteSuspensions)
              ? row.openSiteSuspensions.map((s) => s.site?.name || s.siteId)
              : [];
          if (!ids.length) {
            return <span className="text-xs text-slate-400">None</span>;
          }
          return (
            <div className="flex flex-wrap gap-1">
              {ids.map((sid) => (
                <StatusBadge key={sid} label={siteLabel(sid)} tone="rose" size="xs" />
              ))}
            </div>
          );
        },
      },
    ],
    [navigate, siteLabel]
  );

  const actions = useMemo(
    () => [
      {
        label: "View Details",
        icon: IconEye,
        onClick: (row) => {
          const empId = row.employeeId || row.employee?.id;
          if (empId) navigate(`/machinery-operators/${empId}`);
        },
      },
      {
        label: "Suspend at Site",
        icon: IconBan,
        danger: true,
        locked: () => !canSuspend,
        lockReason: "Requires MACHINERY_OPERATOR_SITE_SUSPEND operation.",
        onClick: (row) => {
          setReason("");
          setModal({ mode: "suspend", operator: row });
        },
      },
      {
        label: "Reinstate at Site",
        icon: IconCheck,
        locked: () => !canReinstate,
        lockReason: "Requires MACHINERY_OPERATOR_SITE_REINSTATE operation.",
        onClick: (row) => {
          setReason("");
          setModal({ mode: "reinstate", operator: row });
        },
      },
    ],
    [canReinstate, canSuspend, navigate]
  );

  return (
    <div className="space-y-5 pb-8">
      <PageHeaderBanner
        title="Machinery Operators"
        breadcrumbs={[
          { label: "Machinery", to: ROUTES.MACHINERY.ROOT },
          { label: "Operators" },
        ]}
      />

      {!canView ? (
        <PermissionLock
          allowed={false}
          reason="Requires MACHINERY_OPERATOR_VIEW operation at a Machinery department."
        >
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-700/60 dark:bg-[#1C2536]">
            Operator registry access is restricted.
          </div>
        </PermissionLock>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <PermissionLock
              allowed={canRegister}
              reason="Requires MACHINERY_OPERATOR_REGISTER operation."
            >
              <button
                type="button"
                onClick={() => setRegisterOpen(true)}
                className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
              >
                <IconUserPlus size={15} />
                <span>Register Operator</span>
              </button>
            </PermissionLock>
            <RefreshButton
              onClick={() => loadOperators(null)}
              loading={loading}
              className="h-9 w-9 inline-flex items-center justify-center border border-slate-200 dark:border-slate-700/60"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              {error}
            </div>
          )}

          <ListFilterBar
            searchValue={searchTerm}
            onSearchChange={setSearchTerm}
            searchPlaceholder="Search by operator name or code..."
            filters={[
              {
                id: "op-elig",
                label: "Eligibility",
                value: eligibilityFilter,
                onChange: setEligibilityFilter,
                options: [
                  { value: "ALL", label: "All Eligibility" },
                  { value: "ACTIVE", label: "Active" },
                  { value: "INACTIVE", label: "Inactive" },
                ],
              },
              {
                id: "op-class",
                label: "Worker Class",
                value: workerClassFilter,
                onChange: setWorkerClassFilter,
                options: [
                  { value: "ALL", label: "All Classes" },
                  { value: "MANAGED_WORKER", label: "Managed (No Login)" },
                  { value: "STANDARD", label: "Standard Employee" },
                ],
              },
              {
                id: "op-source",
                label: "Source",
                value: sourceKindFilter,
                onChange: setSourceKindFilter,
                options: [
                  { value: "ALL", label: "All Sources" },
                  { value: "COMPANY_EMPLOYED", label: "Company Employed" },
                  { value: "INDEPENDENT_HIRE", label: "Independent Hire" },
                  { value: "CONTRACTOR_SUPPLIED", label: "Contractor Supplied" },
                  { value: "MACHINE_SUPPLIED", label: "Machine Supplied" },
                ],
              },
            ]}
            advancedFilters={[
              {
                id: "op-site",
                label: "Engagement Site",
                value: siteFilter,
                onChange: setSiteFilter,
                options: [
                  { value: "ALL", label: "All Sites" },
                  ...sites.map((s) => ({
                    value: s.id,
                    label: `${s.name} (${s.code})`,
                  })),
                ],
              },
            ]}
          />

          <DataTable
            columns={columns}
            data={operators}
            actions={actions}
            loading={loading}
            rowKey={(row, idx) => row.employeeId || row.id || idx}
            empty={{
              icon: IconUserCog,
              title: "No Operators Found",
              description: "Register a managed operator or link an existing employee.",
            }}
          />

          {nextCursor && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => loadOperators(nextCursor)}
                disabled={loading}
                className="btn btn-outline btn-sm"
              >
                Load More
              </button>
            </div>
          )}
        </>
      )}

      <RegisterOperatorModal
        isOpen={registerOpen}
        onClose={() => setRegisterOpen(false)}
        onRegistered={() => loadOperators(null)}
      />

      <ModalBasic
        isOpen={Boolean(modal.mode)}
        onClose={() => setModal({ mode: null, operator: null })}
        title={
          modal.mode === "suspend"
            ? "Suspend Operator at Site"
            : "Reinstate Operator at Site"
        }
        size="sm"
      >
        <form onSubmit={handleActionSubmit} className="p-5 space-y-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Site-scoped action: affects eligibility only at the chosen site.
          </p>
          <SelectField
            label="Site"
            required
            value={effectiveSiteId}
            onChange={(e) => setSiteId(e.target.value)}
            options={sites.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
          />
          <TextareaField
            label="Reason"
            required
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Enter justification (min 10 characters)..."
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModal({ mode: null, operator: null })}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !effectiveSiteId || reason.trim().length < 10}
              className={`btn btn-sm ${modal.mode === "suspend" ? "btn-danger" : "btn-primary"
                }`}
            >
              {modal.mode === "suspend" ? "Confirm Suspension" : "Confirm Reinstatement"}
            </button>
          </div>
        </form>
      </ModalBasic>
    </div>
  );
}
