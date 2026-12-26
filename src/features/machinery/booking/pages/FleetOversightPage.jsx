import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconEye,
  IconShieldCheck,
  IconTractor,
  IconTruck,
} from "@tabler/icons-react";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import DataTable from "@components/ui/DataTable";
import ListFilterBar from "@components/ui/ListFilterBar";
import RefreshButton from "@components/ui/RefreshButton";
import StatCard from "@components/ui/StatCard";
import StatusBadge from "@components/ui/StatusBadge";
import EntityLink from "@components/ui/EntityLink";
import PermissionLock from "@components/ui/PermissionLock";
import OversightMachineDrawer from "../components/OversightMachineDrawer";
import { listMachineryCategories } from "@store/slices/machinery.slice";
import { listSites } from "@store/slices/site.slice";
import machineryBookingApi from "@store/api/machineryBooking.api";
import useAccess from "@hooks/useAccess";
import { extractList } from "@utils/api.utils";
import { ROUTES } from "@constants/routes";
import { formatText } from "@utils/text.utils";
import {
  AVAILABILITY_STATE_LABELS,
  AVAILABILITY_STATE_TONES,
  formatBookingDateTime,
  formatBookingErrorMessage,
  hasMachineryOperation,
} from "../booking.constants";

export default function FleetOversightPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useAccess();
  const canOversee = hasMachineryOperation(user, "MACHINERY_SCHEDULE_VIEW");

  const { categories } = useSelector((state) => state.machinery);
  const { sitesData } = useSelector((state) => state.site);
  const sites = useMemo(() => extractList(sitesData), [sitesData]);

  const [items, setItems] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [siteFilter, setSiteFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedItem, setSelectedItem] = useState(null);

  useEffect(() => {
    if (!sites.length) dispatch(listSites());
    if (!categories.length) dispatch(listMachineryCategories());
  }, [dispatch, sites.length, categories.length]);

  const loadOversight = useCallback(
    async (cursor = null) => {
      if (!canOversee) return;
      setLoading(true);
      setError(null);
      try {
        const q = searchTerm.trim();
        const res = await machineryBookingApi.listOversightMachinesApi({
          ...(cursor ? { cursor } : {}),
          ...(siteFilter !== "ALL" ? { siteId: siteFilter } : {}),
          ...(categoryFilter !== "ALL" ? { categoryId: categoryFilter } : {}),
          ...(q ? { q } : {}),
          limit: 50,
        });
        const rows = extractList(res.data, "items");
        setItems((prev) => (cursor ? [...prev, ...rows] : rows));
        setNextCursor(res.data?.nextCursor ?? null);
      } catch (err) {
        setError(formatBookingErrorMessage(err, "Failed to load fleet oversight"));
      } finally {
        setLoading(false);
      }
    },
    [canOversee, categoryFilter, searchTerm, siteFilter]
  );

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadOversight(null);
    });
    return () => {
      active = false;
    };
  }, [loadOversight]);

  const columns = useMemo(
    () => [
      {
        key: "machine",
        header: "Machine",
        render: (row) => (
          <div>
            <span className="font-semibold text-xs block text-slate-800 dark:text-slate-100">
              {row.machine?.name || "Unnamed Machine"}
            </span>
            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {row.machine?.code || "—"}
              {row.machine?.category?.name ? ` • ${row.machine.category.name}` : ""}
            </span>
          </div>
        ),
      },
      {
        key: "site",
        header: "Site & Department",
        render: (row) => (
          <div className="text-xs">
            {row.site?.id ? (
              <EntityLink type="site" id={row.site.id} className="font-medium block">
                {row.site.name}
              </EntityLink>
            ) : (
              <span className="text-slate-400 block">—</span>
            )}
            {row.responsibleDepartment?.name && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {row.responsibleDepartment.name}
              </span>
            )}
          </div>
        ),
      },
      {
        key: "status",
        header: "Availability & Readiness",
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
                  label={row.readiness.state === "READY" ? "Ready" : formatText(row.readiness.state)}
                  tone={row.readiness.state === "READY" ? "emerald" : "rose"}
                  size="xs"
                />
              )}
            </div>
            {(row.activeSafetyHolds > 0 || row.openMaintenanceEpisodes > 0) && (
              <span className="text-[10px] text-amber-700 dark:text-amber-300">
                {[
                  row.activeSafetyHolds > 0 ? `${row.activeSafetyHolds} hold(s)` : null,
                  row.openMaintenanceEpisodes > 0
                    ? `${row.openMaintenanceEpisodes} maintenance`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" • ")}
              </span>
            )}
          </div>
        ),
      },
      {
        key: "booking",
        header: "Current Booking",
        render: (row) =>
          row.currentAllocation ? (
            <div className="text-xs">
              <span className="font-mono font-semibold block">
                {row.currentAllocation.code}
                {row.currentAllocation.late ? " (Overdue)" : ""}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {[
                  row.currentAllocation.requestingDepartment?.name,
                  row.currentAllocation.operator?.displayName,
                ]
                  .filter(Boolean)
                  .join(" • ") || formatText(row.currentAllocation.status)}
              </span>
            </div>
          ) : (
            <span className="text-xs text-slate-400">None</span>
          ),
      },
      {
        key: "nextAvailable",
        header: "Next Available",
        render: (row) => (
          <span className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            {row.estimatedNextAvailableAt
              ? formatBookingDateTime(row.estimatedNextAvailableAt)
              : row.availabilityNow === "AVAILABLE"
              ? "Available now"
              : "—"}
          </span>
        ),
      },
    ],
    []
  );

  const actions = useMemo(
    () => [
      {
        label: "Inspect Oversight & Activity",
        icon: IconShieldCheck,
        onClick: (row) => setSelectedItem(row),
      },
      {
        label: "Open Machine Page",
        icon: IconEye,
        onClick: (row) =>
          navigate(`${ROUTES.MACHINERY.DETAILS}?machineId=${row.machine?.id}`),
      },
    ],
    [navigate]
  );

  return (
    <div className="space-y-6 pb-12">
      <PageHeaderBanner
        title="Fleet Oversight"
        breadcrumbs={[
          { label: "Machinery", to: ROUTES.MACHINERY.ROOT },
          { label: "Fleet Oversight" },
        ]}
        actions={
          <RefreshButton
            onClick={() => loadOversight(null)}
            loading={loading}
            className="h-9 w-9 inline-flex items-center justify-center border border-slate-200 dark:border-slate-700/60"
          />
        }
      />

      {!canOversee ? (
        <PermissionLock
          allowed={false}
          reason="Requires MACHINERY_SCHEDULE_VIEW operation on an active site/project scope to view Fleet Oversight."
        >
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-700/60 dark:bg-[#1C2536]">
            Fleet Oversight is restricted to authorized site/project supervisors.
          </div>
        </PermissionLock>
      ) : (
        <>
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              color="sky"
              icon={IconTractor}
              label="Covered Machines"
              value={items.length}
            />
            <StatCard
              color="teal"
              icon={IconCircleCheck}
              label="Safety Ready"
              value={items.filter((r) => r.readiness?.state === "READY").length}
            />
            <StatCard
              color="blue"
              icon={IconTruck}
              label="In Use"
              value={
                items.filter((r) =>
                  ["IN_USE", "HANDED_OVER", "RESERVED_NOW"].includes(r.availabilityNow)
                ).length
              }
            />
            <StatCard
              color="amber"
              icon={IconAlertTriangle}
              label="Holds / Maintenance"
              value={
                items.filter(
                  (r) => r.activeSafetyHolds > 0 || r.openMaintenanceEpisodes > 0
                ).length
              }
            />
          </div>

          <ListFilterBar
            searchValue={searchTerm}
            onSearchChange={setSearchTerm}
            searchPlaceholder="Search by machine code or name..."
            filters={[
              {
                id: "oversight-site",
                label: "Site",
                value: siteFilter,
                onChange: setSiteFilter,
                options: [
                  { value: "ALL", label: "All Covered Sites" },
                  ...sites.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` })),
                ],
              },
              {
                id: "oversight-cat",
                label: "Category",
                value: categoryFilter,
                onChange: setCategoryFilter,
                options: [
                  { value: "ALL", label: "All Categories" },
                  ...categories.map((c) => ({ value: c.id, label: c.name })),
                ],
              },
            ]}
          />

          <DataTable
            columns={columns}
            data={items}
            actions={actions}
            loading={loading}
            onRowClick={(row) => setSelectedItem(row)}
            empty={{
              icon: IconShieldCheck,
              title: "No Machines in Oversight Scope",
              description: "Registered machines within your covered sites will appear here.",
            }}
          />

          {nextCursor && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => loadOversight(nextCursor)}
                disabled={loading}
                className="btn btn-outline btn-sm"
              >
                Load More
              </button>
            </div>
          )}
        </>
      )}

      <OversightMachineDrawer
        machineId={selectedItem?.machine?.id || null}
        initialItem={selectedItem}
        onClose={() => setSelectedItem(null)}
      />
    </div>
  );
}
