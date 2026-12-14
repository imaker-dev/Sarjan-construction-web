import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { Eye, HardHat } from "lucide-react";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import Avatar from "@components/ui/Avatar";
import ListFilterBar from "@components/ui/ListFilterBar";
import DataTable from "@components/ui/DataTable";
import EntityLink from "@components/ui/EntityLink";
import StatusBadge from "@components/ui/StatusBadge";
import CursorPaginationBar from "../components/CursorPaginationBar";
import { ROUTES } from "@constants/routes";
import { listLabourContractors, listLabours } from "@store/slices/labour.slice";
import { listSites } from "@store/slices/site.slice";
import { extractList } from "@utils/api.utils";
import { formatText } from "@utils/text.utils";

const SOURCE_FILTER_OPTIONS = [
  { value: "ALL", label: "All Sources" },
  { value: "INDIVIDUAL", label: "Individual" },
  { value: "CONTRACTOR", label: "Contractor" },
  { value: "SUBCONTRACTOR", label: "Subcontractor" },
];

const SKILL_LEVEL_OPTIONS = [
  { value: "ALL", label: "All Skill Levels" },
  { value: "UNSKILLED", label: "Unskilled" },
  { value: "SEMI_SKILLED", label: "Semi-Skilled" },
  { value: "SKILLED", label: "Skilled" },
  { value: "HIGHLY_SKILLED", label: "Highly Skilled" },
  { value: "SUPERVISORY", label: "Supervisory" },
];

export default function AllLaboursPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { labours, laboursNextCursor, contractors, isListingLabours } =
    useSelector((state) => state.labour);
  const { sitesData } = useSelector((state) => state.site);
  const sites = useMemo(() => extractList(sitesData), [sitesData]);

  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [siteFilter, setSiteFilter] = useState("ALL");
  const [sourceFilter, setSourceFilter] = useState("ALL");
  const [contractorFilter, setContractorFilter] = useState("ALL");
  const [tradeFilter, setTradeFilter] = useState("ALL");
  const [skillFilter, setSkillFilter] = useState("ALL");
  const [onlyIncomplete, setOnlyIncomplete] = useState(false);

  const [limit, setLimit] = useState(20);
  const [cursorStack, setCursorStack] = useState([null]);
  const currentCursor = cursorStack[cursorStack.length - 1];

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = searchTerm.trim();
      setDebouncedSearch((prev) => {
        if (prev !== next) setCursorStack([null]);
        return next;
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const applyFilter = (setter) => (value) => {
    setter(value);
    setCursorStack([null]);
  };

  const loadLabours = useCallback(() => {
    dispatch(
      listLabours({
        limit,
        ...(currentCursor ? { cursor: currentCursor } : {}),
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
        ...(siteFilter !== "ALL" ? { siteId: siteFilter } : {}),
        ...(sourceFilter !== "ALL" ? { source: sourceFilter } : {}),
        ...(contractorFilter !== "ALL" ? { contractorId: contractorFilter } : {}),
        ...(tradeFilter !== "ALL" ? { tradeCategory: tradeFilter } : {}),
        ...(skillFilter !== "ALL" ? { skillLevel: skillFilter } : {}),
        ...(onlyIncomplete ? { onlyIncomplete: true } : {}),
      }),
    );
  }, [
    dispatch,
    limit,
    currentCursor,
    debouncedSearch,
    statusFilter,
    siteFilter,
    sourceFilter,
    contractorFilter,
    tradeFilter,
    skillFilter,
    onlyIncomplete,
  ]);

  useEffect(() => {
    loadLabours();
  }, [loadLabours]);

  useEffect(() => {
    if (sites.length === 0) dispatch(listSites());
    if (contractors.length === 0) dispatch(listLabourContractors({ limit: 100 }));
  }, [dispatch, sites.length, contractors.length]);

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

  const contractorOptions = useMemo(
    () => [
      { value: "ALL", label: "All Contractors" },
      ...contractors.map((c) => ({
        value: c.id,
        label: c.code ? `${c.name} (${c.code})` : c.name,
      })),
    ],
    [contractors],
  );

  const tradeOptions = useMemo(() => {
    const set = new Set();
    for (const w of labours) {
      if (w.tradeCategory) set.add(w.tradeCategory);
    }
    return [
      { value: "ALL", label: "All Trades" },
      ...Array.from(set)
        .sort()
        .map((t) => ({ value: t, label: formatText(t) })),
    ];
  }, [labours]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return labours.filter((w) => {
      const st = w.status || w.employeeStatus || "ACTIVE";
      const rowSiteId = w.siteId || w.site?.id || w.activeEngagement?.siteId;
      const rowSource = w.source || w.activeEngagement?.source;
      const rowContractorId =
        w.contractorId || w.contractor?.id || w.activeEngagement?.contractorId;

      if (statusFilter !== "ALL" && st !== statusFilter) return false;
      if (siteFilter !== "ALL" && rowSiteId !== siteFilter) return false;
      if (sourceFilter !== "ALL" && rowSource !== sourceFilter) return false;
      if (contractorFilter !== "ALL" && rowContractorId !== contractorFilter) {
        return false;
      }
      if (tradeFilter !== "ALL" && w.tradeCategory !== tradeFilter) {
        return false;
      }
      if (skillFilter !== "ALL" && w.skillLevel !== skillFilter) return false;
      if (!q) return true;

      const hay = [
        w.displayName,
        w.employeeCode,
        w.labourId,
        w.cardSerialNo,
        w.contactPhone,
        w.designation,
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
  }, [
    labours,
    searchTerm,
    statusFilter,
    siteFilter,
    sourceFilter,
    contractorFilter,
    tradeFilter,
    skillFilter,
  ]);

  const hasActiveFilters =
    Boolean(searchTerm.trim()) ||
    statusFilter !== "ALL" ||
    siteFilter !== "ALL" ||
    sourceFilter !== "ALL" ||
    contractorFilter !== "ALL" ||
    tradeFilter !== "ALL" ||
    skillFilter !== "ALL" ||
    onlyIncomplete;

  const handleResetFilters = useCallback(() => {
    setSearchTerm("");
    setDebouncedSearch("");
    setStatusFilter("ALL");
    setSiteFilter("ALL");
    setSourceFilter("ALL");
    setContractorFilter("ALL");
    setTradeFilter("ALL");
    setSkillFilter("ALL");
    setOnlyIncomplete(false);
    setCursorStack([null]);
  }, []);

  const columns = useMemo(
    () => [
      {
        key: "displayName",
        header: "Worker",
        render: (w) => (
          <div className="flex items-center gap-3">
            <Avatar
              src={w.photoUrl || undefined}
              name={w.displayName || "Worker"}
              size={34}
            />
            <div className="leading-tight">
              <div className="text-[13.5px] font-semibold text-slate-800 dark:text-slate-100">
                <EntityLink type="labour" id={w.employeeId || w.id}>
                  {w.displayName || "—"}
                </EntityLink>
              </div>
              <div className="mt-0.5 font-mono text-[12px] text-indigo-600 dark:text-indigo-400">
                {w.cardSerialNo || w.labourId || w.employeeCode || "—"}
              </div>
              {w.contactPhone && (
                <div className="mt-0.5 text-[11.5px] text-slate-400 dark:text-slate-500">
                  {w.contactPhone}
                </div>
              )}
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
              {w.jobRole || w.designation || w.tradeCategory || "—"}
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
          const ctrId =
            w.contractorId || w.contractor?.id || w.activeEngagement?.contractorId;
          const ctrName =
            w.contractor?.name || w.activeEngagement?.contractor?.name;
          return (
            <div className="leading-tight text-xs">
              <div className="text-slate-700 dark:text-slate-200">
                {src ? formatText(src) : "—"}
              </div>
              {ctrName && (
                <div className="mt-0.5 text-slate-400 dark:text-slate-500">
                  <EntityLink type="contractor" id={ctrId}>
                    {ctrName}
                  </EntityLink>
                </div>
              )}
            </div>
          );
        },
      },
      {
        key: "site",
        header: "Site",
        render: (w) => {
          const sId = w.siteId || w.site?.id || w.activeEngagement?.siteId;
          const sName = w.site?.name || w.activeEngagement?.site?.name;
          return sName ? (
            <EntityLink type="site" id={sId}>
              {sName}
            </EntityLink>
          ) : (
            "—"
          );
        },
      },
      {
        key: "onboardingPendingCount",
        header: "Pending",
        render: (w) => {
          if (w.onboardingPendingCount == null) return "—";
          const count = Number(w.onboardingPendingCount);
          return count === 0 ? (
            <StatusBadge label="Complete" tone="emerald" size="xs" />
          ) : (
            <StatusBadge
              label={`${count} pending`}
              tone={count >= 3 ? "rose" : "amber"}
              size="xs"
            />
          );
        },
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

  return (
    <div className="space-y-5">
      <PageHeaderBanner
        title="Labour Records"
        description="View registered site labour, attendance reports, leave balances, and engagement history."
      />

      <ListFilterBar
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search by Labour ID, name, trade, site, or contractor..."
        statusValue={statusFilter}
        onStatusChange={applyFilter(setStatusFilter)}
        statusOptions={statusOptions}
        filters={[
          {
            id: "labour-site-filter",
            label: "Filter by site",
            value: siteFilter,
            onChange: applyFilter(setSiteFilter),
            options: siteOptions,
          },
          {
            id: "labour-source-filter",
            label: "Filter by source",
            value: sourceFilter,
            onChange: applyFilter(setSourceFilter),
            options: SOURCE_FILTER_OPTIONS,
          },
          {
            id: "labour-contractor-filter",
            label: "Filter by contractor",
            value: contractorFilter,
            onChange: applyFilter(setContractorFilter),
            options: contractorOptions,
          },
          {
            id: "labour-trade-filter",
            label: "Filter by trade",
            value: tradeFilter,
            onChange: applyFilter(setTradeFilter),
            options: tradeOptions,
          },
          {
            id: "labour-skill-filter",
            label: "Filter by skill level",
            value: skillFilter,
            onChange: applyFilter(setSkillFilter),
            options: SKILL_LEVEL_OPTIONS,
          },
        ]}
        toggles={[
          {
            id: "labour-pending-only",
            label: "Pending Only",
            checked: onlyIncomplete,
            onChange: applyFilter(setOnlyIncomplete),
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

      <CursorPaginationBar
        page={cursorStack.length}
        limit={limit}
        itemCount={filteredRows.length}
        hasPrev={cursorStack.length > 1}
        hasNext={Boolean(laboursNextCursor)}
        loading={isListingLabours}
        onLimitChange={(nextLimit) => {
          setLimit(nextLimit);
          setCursorStack([null]);
        }}
        onPrev={() => setCursorStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev))}
        onNext={() => {
          if (laboursNextCursor) {
            setCursorStack((prev) => [...prev, laboursNextCursor]);
          }
        }}
      />
    </div>
  );
}
