import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { IconBan, IconCheck, IconUserCog } from "@tabler/icons-react";
import { toast } from "sonner";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import DataTable from "@components/ui/DataTable";
import ListFilterBar from "@components/ui/ListFilterBar";
import RefreshButton from "@components/ui/RefreshButton";
import StatusBadge from "@components/ui/StatusBadge";
import EntityLink from "@components/ui/EntityLink";
import ModalBasic from "@components/ui/ModalBasic";
import PermissionLock from "@components/ui/PermissionLock";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import { listSites } from "@store/slices/site.slice";
import machineryBookingApi from "@store/api/machineryBooking.api";
import useAccess from "@hooks/useAccess";
import { extractList } from "@utils/api.utils";
import { ROUTES } from "@constants/routes";
import { formatText } from "@utils/text.utils";
import {
  formatBookingErrorMessage,
  hasMachineryOperation,
} from "../booking.constants";

export default function MachineryOperatorsPage() {
  const dispatch = useDispatch();
  const { user } = useAccess();
  const canView = hasMachineryOperation(user, "MACHINERY_OPERATOR_VIEW");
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
    [canView, eligibilityFilter, searchTerm]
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
          return empId ? (
            <EntityLink type="employee" id={empId}>
              <span className="font-semibold text-xs block">
                {emp.displayName || "Operator"}
              </span>
              {emp.employeeCode && (
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {emp.employeeCode}
                </span>
              )}
            </EntityLink>
          ) : (
            <span className="text-xs font-semibold">{emp.displayName || "Operator"}</span>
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
          const open = Array.isArray(row.openSiteSuspensions)
            ? row.openSiteSuspensions
            : [];
          if (!open.length) {
            return <span className="text-xs text-slate-400">None</span>;
          }
          return (
            <div className="flex flex-wrap gap-1">
              {open.map((s) => (
                <StatusBadge
                  key={s.id || s.siteId}
                  label={s.site?.name || "Suspended at site"}
                  tone="rose"
                  size="xs"
                />
              ))}
            </div>
          );
        },
      },
    ],
    []
  );

  const actions = useMemo(
    () => [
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
    [canReinstate, canSuspend]
  );

  return (
    <div className="space-y-6 pb-12">
      <PageHeaderBanner
        title="Machinery Operators"
        breadcrumbs={[
          { label: "Machinery", to: ROUTES.MACHINERY.ROOT },
          { label: "Operators" },
        ]}
        actions={
          <RefreshButton
            onClick={() => loadOperators(null)}
            loading={loading}
            className="h-9 w-9 inline-flex items-center justify-center border border-slate-200 dark:border-slate-700/60"
          />
        }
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
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              {error}
            </div>
          )}

          <ListFilterBar
            searchValue={searchTerm}
            onSearchChange={setSearchTerm}
            searchPlaceholder="Search by operator name or employee code..."
            filters={[
              {
                id: "op-elig",
                label: "Eligibility",
                value: eligibilityFilter,
                onChange: setEligibilityFilter,
                options: [
                  { value: "ALL", label: "All Operators" },
                  { value: "ACTIVE", label: "Active" },
                  { value: "INACTIVE", label: "Inactive" },
                ],
              },
            ]}
          />

          <DataTable
            columns={columns}
            data={operators}
            actions={actions}
            loading={loading}
            empty={{
              icon: IconUserCog,
              title: "No Operators Found",
              description: "Registered machinery operators will appear here.",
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
              className={`btn btn-sm ${
                modal.mode === "suspend" ? "btn-danger" : "btn-primary"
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
