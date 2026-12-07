import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { Eye, HardHat } from "lucide-react";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import ListFilterBar from "@components/ui/ListFilterBar";
import DataTable from "@components/ui/DataTable";
import StatusBadge from "@components/ui/StatusBadge";
import Alert from "@components/ui/Alert";
import { ROUTES } from "@constants/routes";
import { listLabours } from "@store/slices/labour.slice";
import { listSites } from "@store/slices/site.slice";
import { extractList } from "@utils/api.utils";
import { formatText } from "@utils/text.utils";
import { useLabourAccess } from "../labourAccess";

const SOURCE_FILTER_OPTIONS = [
  { value: "ALL", label: "All Sources" },
  { value: "INDIVIDUAL", label: "Individual" },
  { value: "CONTRACTOR", label: "Contractor" },
  { value: "SUBCONTRACTOR", label: "Subcontractor" },
];

export default function AllLaboursPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { isReadOnlyViewer, isProjectIncharge, isFinance } = useLabourAccess();

  const { labours, isListingLabours } = useSelector((state) => state.labour);
  const { sitesData } = useSelector((state) => state.site);
  const sites = useMemo(() => extractList(sitesData), [sitesData]);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [siteFilter, setSiteFilter] = useState("ALL");
  const [sourceFilter, setSourceFilter] = useState("ALL");

  const loadLabours = useCallback(() => {
    dispatch(listLabours({ limit: 100 }));
  }, [dispatch]);

  useEffect(() => {
    loadLabours();
    dispatch(listSites());
  }, [dispatch, loadLabours]);

  const statusOptions = useMemo(() => {
    const counts = new Map();
    for (const w of labours) {
      const st = w.status || w.employeeStatus || "ACTIVE";
      counts.set(st, (counts.get(st) || 0) + 1);
    }
    return [
      { value: "ALL", label: "All", count: labours.length },
      { value: "ACTIVE", label: "Active", count: counts.get("ACTIVE") || 0 },
      {
        value: "INACTIVE",
        label: "Inactive",
        count: counts.get("INACTIVE") || 0,
      },
    ];
  }, [labours]);

  const siteOptions = useMemo(
    () => [
      { value: "ALL", label: "All Sites" },
      ...sites.map((s) => ({
        value: s.id,
        label: s.code ? `${s.name} (${s.code})` : s.name,
      })),
    ],
    [sites],
  );

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return labours.filter((w) => {
      const st = w.status || w.employeeStatus || "ACTIVE";
      const rowSiteId = w.siteId || w.site?.id || w.activeEngagement?.siteId;
      const rowSource = w.source || w.activeEngagement?.source;

      if (statusFilter !== "ALL" && st !== statusFilter) return false;
      if (siteFilter !== "ALL" && rowSiteId !== siteFilter) return false;
      if (sourceFilter !== "ALL" && rowSource !== sourceFilter) return false;
      if (!q) return true;

      const hay = [
        w.displayName,
        w.employeeCode,
        w.labourId,
        w.cardSerialNo,
        w.tradeCategory,
        w.jobRole,
        w.site?.name,
        w.contractor?.name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [labours, searchTerm, statusFilter, siteFilter, sourceFilter]);

  const hasActiveFilters =
    Boolean(searchTerm.trim()) ||
    statusFilter !== "ALL" ||
    siteFilter !== "ALL" ||
    sourceFilter !== "ALL";

  const handleResetFilters = useCallback(() => {
    setSearchTerm("");
    setStatusFilter("ALL");
    setSiteFilter("ALL");
    setSourceFilter("ALL");
  }, []);

  const columns = useMemo(
    () => [
      {
        key: "displayName",
        header: "Worker",
        render: (w) => (
          <div className="leading-tight">
            <div className="text-[13.5px] font-semibold text-slate-800 dark:text-slate-100">
              {w.displayName || "—"}
            </div>
            <div className="mt-0.5 font-mono text-[12px] text-indigo-600 dark:text-indigo-400">
              {w.cardSerialNo || w.labourId || w.employeeCode || "—"}
            </div>
          </div>
        ),
      },
      {
        key: "trade",
        header: "Skill & Trade",
        render: (w) => (
          <div className="leading-tight text-xs">
            <div className="font-medium text-slate-700 dark:text-slate-200">
              {w.jobRole || w.tradeCategory || "—"}
            </div>
            <div className="mt-0.5 text-slate-400 dark:text-slate-500">
              {[w.skillCategory ? formatText(w.skillCategory) : null, w.skillLevel]
                .filter(Boolean)
                .join(" · ") || "—"}
            </div>
          </div>
        ),
      },
      {
        key: "source",
        header: "Source / Contractor",
        render: (w) => {
          const src = w.source || w.activeEngagement?.source;
          const ctrName =
            w.contractor?.name || w.activeEngagement?.contractor?.name;
          return (
            <div className="leading-tight text-xs">
              <div className="text-slate-700 dark:text-slate-200">
                {src ? formatText(src) : "—"}
              </div>
              {ctrName && (
                <div className="mt-0.5 text-slate-400 dark:text-slate-500">
                  {ctrName}
                </div>
              )}
            </div>
          );
        },
      },
      {
        key: "site",
        header: "Site",
        render: (w) => w.site?.name || w.activeEngagement?.site?.name || "—",
      },
      {
        key: "status",
        header: "Status",
        mobilePosition: "header",
        render: (w) => {
          const st = w.status || w.employeeStatus || "ACTIVE";
          return (
            <StatusBadge
              label={formatText(st)}
              tone={st === "ACTIVE" ? "emerald" : "slate"}
              size="xs"
            />
          );
        },
      },
    ],
    [],
  );

  const scopeNotice = isProjectIncharge
    ? "Project Incharge view is read-only — showing workers engaged on sites within your assigned project(s). Worker registration and QR gate scanning are handled on the Safety mobile app."
    : isFinance
      ? "Finance view is read-only — inspect worker records, attendance reports, and leave balances."
      : null;

  return (
    <div className="space-y-5">
      <PageHeaderBanner
        title="Labour Records"
        description="View registered site labour, attendance reports, leave balances, and engagement history. Worker onboarding and QR gate scans are performed on the Safety mobile app."
      />

      {isReadOnlyViewer && scopeNotice && (
        <Alert type="info" variant="flat" size="sm" description={scopeNotice} />
      )}

      <ListFilterBar
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search by Labour ID, name, trade, site, or contractor..."
        statusValue={statusFilter}
        onStatusChange={setStatusFilter}
        statusOptions={statusOptions}
        filters={[
          {
            id: "labour-site-filter",
            label: "Filter by site",
            value: siteFilter,
            onChange: setSiteFilter,
            options: siteOptions,
          },
          {
            id: "labour-source-filter",
            label: "Filter by source",
            value: sourceFilter,
            onChange: setSourceFilter,
            options: SOURCE_FILTER_OPTIONS,
          },
        ]}
        totalCount={labours.length}
        filteredCount={filteredRows.length}
        onReset={handleResetFilters}
      />

      <DataTable
        title="Labour Directory"
        columns={columns}
        data={filteredRows}
        loading={isListingLabours}
        actions={[
          {
            label: "View Full Report",
            icon: Eye,
            onClick: (row) =>
              navigate(
                `${ROUTES.LABOUR.DETAILS}?employeeId=${row.employeeId || row.id}`,
              ),
          },
        ]}
        empty={{
          icon: HardHat,
          title: hasActiveFilters
            ? "No matching workers"
            : "No labour records found",
          description: hasActiveFilters
            ? "Try adjusting your search or clearing active filters."
            : "Workers registered via the Safety mobile app will appear here.",
        }}
      />
    </div>
  );
}
