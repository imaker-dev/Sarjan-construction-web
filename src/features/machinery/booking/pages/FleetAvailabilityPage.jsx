import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  IconAlertTriangle,
  IconCalendarEvent,
  IconCircleCheck,
  IconEye,
  IconTractor,
  IconTruck,
} from "@tabler/icons-react";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import DataTable from "@components/ui/DataTable";
import ListFilterBar from "@components/ui/ListFilterBar";
import ModalBasic from "@components/ui/ModalBasic";
import RefreshButton from "@components/ui/RefreshButton";
import StatCard from "@components/ui/StatCard";
import StatusBadge from "@components/ui/StatusBadge";
import EntityLink from "@components/ui/EntityLink";
import { InputField } from "@components/fields/InputField";
import { listFleetAvailability } from "@store/slices/machineryBooking.slice";
import { listMachineryCategories } from "@store/slices/machinery.slice";
import { listSites } from "@store/slices/site.slice";
import { extractList } from "@utils/api.utils";
import { ROUTES } from "@constants/routes";
import { formatText } from "@utils/text.utils";
import MachineAvailabilityScheduleTab from "../components/MachineAvailabilityScheduleTab";
import {
  AVAILABILITY_STATE_LABELS,
  AVAILABILITY_STATE_TONES,
  BOOKING_CONDITION_OPTIONS,
  BOOKING_OWNERSHIP_OPTIONS,
  formatBookingDateTime,
  toLocalIsoBoundary,
} from "../booking.constants";

export default function FleetAvailabilityPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const {
    availability,
    availabilityNextCursor,
    isLoadingAvailability,
  } = useSelector((state) => state.machineryBooking);
  const { categories } = useSelector((state) => state.machinery);
  const { sitesData } = useSelector((state) => state.site);
  const sites = useMemo(() => extractList(sitesData), [sitesData]);

  const [siteFilter, setSiteFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [ownershipFilter, setOwnershipFilter] = useState("ALL");
  const [conditionFilter, setConditionFilter] = useState("ALL");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [timelineMachine, setTimelineMachine] = useState(null);

  useEffect(() => {
    if (!sites.length) dispatch(listSites());
    if (!categories.length) dispatch(listMachineryCategories());
  }, [dispatch, sites.length, categories.length]);

  const invalidRange = Boolean(fromDate && toDate && toDate < fromDate);

  const loadAvailability = useCallback(
    (cursor = null) => {
      if (invalidRange) return;
      const q = searchTerm.trim();
      const fromIso = toLocalIsoBoundary(fromDate, false);
      const toIso = toLocalIsoBoundary(toDate, true);
      dispatch(
        listFleetAvailability({
          append: Boolean(cursor),
          ...(cursor ? { cursor } : {}),
          ...(siteFilter !== "ALL" ? { siteId: siteFilter } : {}),
          ...(categoryFilter !== "ALL" ? { categoryId: categoryFilter } : {}),
          ...(ownershipFilter !== "ALL" ? { ownershipType: ownershipFilter } : {}),
          ...(conditionFilter !== "ALL" ? { condition: conditionFilter } : {}),
          ...(availableOnly ? { availableOnly: true } : {}),
          ...(q ? { q } : {}),
          ...(fromIso ? { from: fromIso } : {}),
          ...(toIso ? { to: toIso } : {}),
          limit: 50,
        })
      );
    },
    [
      dispatch,
      searchTerm,
      fromDate,
      toDate,
      siteFilter,
      categoryFilter,
      ownershipFilter,
      conditionFilter,
      availableOnly,
      invalidRange,
    ]
  );

  useEffect(() => {
    loadAvailability();
  }, [loadAvailability]);

  const columns = useMemo(
    () => [
      {
        key: "machine",
        header: "Machine",
        render: (row) => {
          const m = row.machine || row;
          const site = row.site;
          return (
            <div>
              <EntityLink type="machine" id={m.id}>
                <span className="font-semibold text-xs block text-slate-800 dark:text-slate-100">
                  {m.name || "Unnamed Machine"}
                </span>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {m.code || "No code"}
                  {m.capacityValue != null
                    ? ` • ${Number(m.capacityValue).toLocaleString()} ${m.capacityUnit || ""}`.trimEnd()
                    : ""}
                </span>
              </EntityLink>
              {(m.category?.name || site?.name) && (
                <span className="block text-[10px] text-slate-400 mt-0.5">
                  {[m.category?.name, site?.name].filter(Boolean).join(" • ")}
                </span>
              )}
            </div>
          );
        },
      },
      {
        key: "availabilityNow",
        header: "Live Availability & Readiness",
        render: (row) => (
          <div className="flex flex-col items-start gap-1">
            <div className="flex flex-wrap items-center gap-1">
              <StatusBadge
                label={
                  AVAILABILITY_STATE_LABELS[row.availabilityNow] ||
                  formatText(row.availabilityNow || "UNAVAILABLE")
                }
                tone={AVAILABILITY_STATE_TONES[row.availabilityNow] || "slate"}
                size="xs"
              />
              {row.readiness?.state && (
                <StatusBadge
                  label={
                    row.readiness.state === "READY"
                      ? "Ready"
                      : formatText(row.readiness.state)
                  }
                  tone={row.readiness.state === "READY" ? "emerald" : "rose"}
                  size="xs"
                />
              )}
            </div>
            {row.flags?.length > 0 && (
              <span className="text-[10px] text-amber-700 dark:text-amber-300">
                {row.flags.map((f) => formatText(f)).join(", ")}
              </span>
            )}
            {row.currentAllocation?.code && (
              <span className="text-[10px] text-slate-500 dark:text-slate-400">
                Active: <strong className="font-mono">{row.currentAllocation.code}</strong>
                {row.currentAllocation.late ? " (Overdue)" : ""}
              </span>
            )}
          </div>
        ),
      },
      {
        key: "estimatedNextAvailableAt",
        header: "Next Available / Next Booking",
        render: (row) => {
          const nextAt = row.estimatedNextAvailableAt || row.expectedReleaseAt;
          return (
            <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums space-y-0.5">
              <span className="block">
                {nextAt
                  ? formatBookingDateTime(nextAt)
                  : row.availabilityNow === "AVAILABLE"
                  ? "Available now"
                  : "On site (no set return time)"}
              </span>
              {row.nextReservation?.reservedStartAt && (
                <span className="block text-[10px] text-indigo-600 dark:text-indigo-400">
                  Next: {row.nextReservation.code || "Booking"} at{" "}
                  {formatBookingDateTime(row.nextReservation.reservedStartAt)}
                </span>
              )}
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
        label: "View Timeline & Schedule",
        icon: IconCalendarEvent,
        onClick: (row) => setTimelineMachine(row.machine || row),
      },
      {
        label: "View Machine",
        icon: IconEye,
        onClick: (row) => {
          const m = row.machine || row;
          navigate(`${ROUTES.MACHINERY.DETAILS}?machineId=${m.id}`);
        },
      },
    ],
    [navigate]
  );

  return (
    <div className="space-y-6 pb-12">
      <PageHeaderBanner
        title="Fleet Availability"
        breadcrumbs={[
          { label: "Machinery", to: ROUTES.MACHINERY.ROOT },
          { label: "Fleet Availability" },
        ]}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          color="sky"
          icon={IconTractor}
          label="Total Machines"
          value={availability.length}
        />
        <StatCard
          color="teal"
          icon={IconCircleCheck}
          label="Available Now"
          value={availability.filter((r) => r.availabilityNow === "AVAILABLE").length}
        />
        <StatCard
          color="blue"
          icon={IconTruck}
          label="In Use / Reserved"
          value={
            availability.filter((r) =>
              ["IN_USE", "HANDED_OVER", "RESERVED_NOW"].includes(r.availabilityNow)
            ).length
          }
        />
        <StatCard
          color="rose"
          icon={IconAlertTriangle}
          label="Blocked / Hold"
          value={
            availability.filter((r) =>
              ["SAFETY_HOLD", "NOT_READY", "LATE_RETURN", "UNAVAILABLE"].includes(
                r.availabilityNow
              )
            ).length
          }
        />
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-40">
            <InputField
              type="date"
              label="Window From"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </div>
          <div className="w-40">
            <InputField
              type="date"
              label="Window To"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>
          <label className="mb-2 inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => setAvailableOnly(e.target.checked)}
            />
            <span>Show available machines only</span>
          </label>
        </div>
        {invalidRange && (
          <p className="w-full text-xs text-amber-700 dark:text-amber-300">
            End date must be on or after the start date.
          </p>
        )}

        <div className="flex items-center gap-2">
          <RefreshButton
            onClick={() => loadAvailability()}
            loading={isLoadingAvailability}
            className="h-9 w-9 inline-flex items-center justify-center border border-slate-200 dark:border-slate-700/60"
          />
        </div>
      </div>

      <ListFilterBar
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search by machine code, name, make, or model..."
        filters={[
          {
            id: "avail-site",
            label: "Site",
            value: siteFilter,
            onChange: setSiteFilter,
            options: [
              { value: "ALL", label: "All Sites" },
              ...sites.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` })),
            ],
          },
          {
            id: "avail-category",
            label: "Category",
            value: categoryFilter,
            onChange: setCategoryFilter,
            options: [
              { value: "ALL", label: "All Categories" },
              ...categories.map((c) => ({ value: c.id, label: c.name })),
            ],
          },
          {
            id: "avail-ownership",
            label: "Ownership",
            value: ownershipFilter,
            onChange: setOwnershipFilter,
            options: [
              { value: "ALL", label: "All Ownerships" },
              ...BOOKING_OWNERSHIP_OPTIONS,
            ],
          },
          {
            id: "avail-condition",
            label: "Condition",
            value: conditionFilter,
            onChange: setConditionFilter,
            options: [
              { value: "ALL", label: "All Conditions" },
              ...BOOKING_CONDITION_OPTIONS,
            ],
          },
        ]}
      />

      <DataTable
        columns={columns}
        data={availability}
        actions={actions}
        loading={isLoadingAvailability}
        onRowClick={(row) => setTimelineMachine(row.machine || row)}
        empty={{
          icon: IconTractor,
          title: "No Matching Machines",
          description: "No machines match your filters, or you may not have access to this site's fleet. Try clearing filters.",
        }}
      />

      {availabilityNextCursor && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => loadAvailability(availabilityNextCursor)}
            disabled={isLoadingAvailability}
            className="btn btn-outline btn-sm"
          >
            Load More
          </button>
        </div>
      )}

      <ModalBasic
        isOpen={Boolean(timelineMachine)}
        onClose={() => setTimelineMachine(null)}
        title={
          timelineMachine
            ? `Schedule — ${timelineMachine.name}${
                timelineMachine.code ? ` (${timelineMachine.code})` : ""
              }`
            : "Machine Schedule"
        }
        size="xl"
      >
        <div className="max-h-[78vh] overflow-y-auto p-6">
          {timelineMachine && (
            <MachineAvailabilityScheduleTab machineId={timelineMachine.id} />
          )}
        </div>
      </ModalBasic>
    </div>
  );
}
