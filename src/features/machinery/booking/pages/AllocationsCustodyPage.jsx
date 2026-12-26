import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  IconAlertTriangle,
  IconCalendarEvent,
  IconEye,
  IconTruck,
  IconTruckDelivery,
} from "@tabler/icons-react";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import DataTable from "@components/ui/DataTable";
import ListFilterBar from "@components/ui/ListFilterBar";
import RefreshButton from "@components/ui/RefreshButton";
import StatCard from "@components/ui/StatCard";
import StatusBadge from "@components/ui/StatusBadge";
import EntityLink from "@components/ui/EntityLink";
import { listMachineAllocations } from "@store/slices/machineryBooking.slice";
import { listSites } from "@store/slices/site.slice";
import { extractList } from "@utils/api.utils";
import { ROUTES } from "@constants/routes";
import { formatText } from "@utils/text.utils";
import {
  ALLOCATION_STATUS_LABELS,
  ALLOCATION_STATUS_TONES,
  formatBookingWindow,
} from "../booking.constants";

const ALLOCATION_STATUS_OPTIONS = [
  { value: "ALL", label: "All Statuses" },
  { value: "RESERVED", label: "Reserved" },
  { value: "HANDED_OVER", label: "Handed Over" },
  { value: "IN_USE", label: "In Use" },
  { value: "COMPLETED", label: "Completed" },
  { value: "RELEASED", label: "Released" },
  { value: "NO_SHOW", label: "No Show" },
  { value: "CANCELLED", label: "Cancelled" },
];



export default function AllocationsCustodyPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { allocations, allocationsNextCursor, isLoadingAllocations } = useSelector(
    (state) => state.machineryBooking
  );
  const { sitesData } = useSelector((state) => state.site);
  const sites = useMemo(() => extractList(sitesData), [sitesData]);

  const [statusFilter, setStatusFilter] = useState("ALL");
  const [siteFilter, setSiteFilter] = useState("ALL");
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    if (!sites.length) dispatch(listSites());
  }, [dispatch, sites.length]);

  const loadAllocations = useCallback(
    (cursor = null) => {
      dispatch(
        listMachineAllocations({
          append: Boolean(cursor),
          ...(cursor ? { cursor } : {}),
          ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
          ...(siteFilter !== "ALL" ? { siteId: siteFilter } : {}),
          limit: 50,
        })
      );
    },
    [dispatch, statusFilter, siteFilter]
  );

  useEffect(() => {
    loadAllocations();
  }, [loadAllocations]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return allocations;
    return allocations.filter((a) =>
      [
        a.code,
        a.machine?.name,
        a.machine?.code,
        a.requestCode,
        a.request?.code,
        a.site?.name,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [allocations, searchTerm]);

  const columns = useMemo(
    () => [
      {
        key: "code",
        header: "Booking",
        render: (a) => (
          <div>
            <span className="font-mono font-semibold text-xs block text-slate-800 dark:text-slate-100">
              {a.code}
            </span>
            {(a.requestCode || a.request?.code) && a.requestId ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  navigate(ROUTES.MACHINERY.REQUEST_DETAILS.replace(":id", a.requestId));
                }}
                className="text-[10px] font-mono text-indigo-600 hover:underline dark:text-indigo-400 block"
              >
                Req: {a.requestCode || a.request?.code}
              </button>
            ) : null}
            <div className="flex flex-wrap gap-1 mt-0.5">
              {a.custodyOpen && (
                <span className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
                  On site
                </span>
              )}
              {a.overdue && (
                <StatusBadge label="Overdue" tone="rose" size="xs" />
              )}
              {a.returnPendingConfirmation && (
                <StatusBadge label="Confirm Return" tone="amber" size="xs" />
              )}
              {!a.returnPendingConfirmation && a.workFinishedPendingReturn && (
                <StatusBadge label="Return Pending" tone="amber" size="xs" />
              )}
            </div>
          </div>
        ),
      },
      {
        key: "machine",
        header: "Machine",
        render: (a) =>
          a.machine?.id ? (
            <EntityLink type="machine" id={a.machine.id}>
              <span className="font-semibold text-xs block">{a.machine.name}</span>
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                {a.machine.code}
              </span>
            </EntityLink>
          ) : (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Unavailable machine
            </span>
          ),
      },
      {
        key: "site",
        header: "Site",
        render: (a) =>
          a.site?.id ? (
            <EntityLink type="site" id={a.site.id} className="text-xs font-medium">
              {a.site.name}
            </EntityLink>
          ) : (
            <span className="text-xs text-slate-400">—</span>
          ),
      },
      {
        key: "window",
        header: "Reserved Window",
        render: (a) => (
          <span className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            {formatBookingWindow(a.reservedStartAt, a.reservedEndAt)}
          </span>
        ),
      },
      {
        key: "operator",
        header: "Operator",
        render: (a) =>
          a.operator?.id ? (
            <EntityLink type="employee" id={a.operator.id} className="text-xs">
              {a.operator.displayName}
            </EntityLink>
          ) : (
            <span className="text-xs text-slate-600 dark:text-slate-300">
              {a.operator?.displayName ||
                (a.operatorState === "REQUIRED_UNASSIGNED"
                  ? "Unassigned (Required)"
                  : a.operatorEmployeeId
                  ? "Assigned"
                  : "Not required")}
            </span>
          ),
      },
      {
        key: "status",
        header: "Status",
        render: (a) => (
          <StatusBadge
            label={ALLOCATION_STATUS_LABELS[a.status] || formatText(a.status || "RESERVED")}
            tone={ALLOCATION_STATUS_TONES[a.status] || "slate"}
            size="xs"
            pop
          />
        ),
      },
    ],
    [navigate]
  );

  const actions = useMemo(
    () => [
      {
        label: "View Details",
        icon: IconEye,
        onClick: (a) =>
          navigate(ROUTES.MACHINERY.ALLOCATION_DETAILS.replace(":id", a.id)),
      },
    ],
    [navigate]
  );

  return (
    <div className="space-y-6 pb-12">
      <PageHeaderBanner
        title="Machine Bookings & Handovers"
        breadcrumbs={[
          { label: "Machinery", to: ROUTES.MACHINERY.ROOT },
          { label: "Bookings & Handovers" },
        ]}
        actions={
          <RefreshButton
            onClick={() => loadAllocations()}
            loading={isLoadingAllocations}
            className="h-9 w-9 inline-flex items-center justify-center border border-slate-200 dark:border-slate-700/60"
          />
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          color="sky"
          icon={IconTruckDelivery}
          label="Total Bookings"
          value={allocations.length}
        />
        <StatCard
          color="blue"
          icon={IconCalendarEvent}
          label="Reserved"
          value={allocations.filter((a) => a.status === "RESERVED").length}
        />
        <StatCard
          color="teal"
          icon={IconTruck}
          label="On Site (Checked Out)"
          value={allocations.filter((a) => a.custodyOpen).length}
        />
        <StatCard
          color="rose"
          icon={IconAlertTriangle}
          label="Overdue"
          value={allocations.filter((a) => a.overdue).length}
        />
      </div>

      <ListFilterBar
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search by allocation code or machine..."
        filters={[
          {
            id: "al-status",
            label: "Status",
            value: statusFilter,
            onChange: setStatusFilter,
            options: ALLOCATION_STATUS_OPTIONS,
          },
          {
            id: "al-site",
            label: "Site",
            value: siteFilter,
            onChange: setSiteFilter,
            options: [
              { value: "ALL", label: "All Sites" },
              ...sites.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` })),
            ],
          },
        ]}
      />

      <DataTable
        columns={columns}
        data={filteredRows}
        actions={actions}
        loading={isLoadingAllocations}
        onRowClick={(a) =>
          navigate(ROUTES.MACHINERY.ALLOCATION_DETAILS.replace(":id", a.id))
        }
        empty={{
          icon: IconTruckDelivery,
          title: "No Bookings Found",
          description: "Approved machine requests will appear here as scheduled bookings.",
        }}
      />

      {allocationsNextCursor && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => loadAllocations(allocationsNextCursor)}
            disabled={isLoadingAllocations}
            className="btn btn-outline btn-sm"
          >
            Load More
          </button>
        </div>
      )}
    </div>
  );
}
