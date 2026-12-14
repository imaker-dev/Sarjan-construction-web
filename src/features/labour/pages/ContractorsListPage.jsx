import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { Eye, Users } from "lucide-react";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import ListFilterBar from "@components/ui/ListFilterBar";
import DataTable from "@components/ui/DataTable";
import EntityLink from "@components/ui/EntityLink";
import StatusBadge from "@components/ui/StatusBadge";
import CursorPaginationBar from "../components/CursorPaginationBar";
import { ROUTES } from "@constants/routes";
import { listLabourContractors } from "@store/slices/labour.slice";
import { listProjects } from "@store/slices/project.slice";
import { listSites } from "@store/slices/site.slice";
import { extractList } from "@utils/api.utils";
import { formatText } from "@utils/text.utils";

const TYPE_FILTER_OPTIONS = [
  { value: "ALL", label: "All Types" },
  { value: "CONTRACTOR", label: "Contractor" },
  { value: "SUBCONTRACTOR", label: "Subcontractor" },
];

const DAY_MS = 86_400_000;

function getComplianceWarning(c) {
  const dates = [
    { label: "Labour Licence", value: c.labourLicenceValidUntil },
    { label: "WC Policy", value: c.wcPolicyValidUntil },
  ].filter((d) => d.value);

  if (dates.length === 0) return null;

  const now = Date.now();
  let hasExpired = false;
  let hasExpiringSoon = false;

  for (const d of dates) {
    const ts = new Date(d.value).getTime();
    if (Number.isNaN(ts)) continue;
    const diffDays = (ts - now) / DAY_MS;
    if (diffDays < 0) hasExpired = true;
    else if (diffDays <= 30) hasExpiringSoon = true;
  }

  if (hasExpired) return { label: "Compliance Expired", tone: "rose" };
  if (hasExpiringSoon) return { label: "Expiring ≤ 30d", tone: "amber" };
  return null;
}

export default function ContractorsListPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { contractors, contractorsNextCursor, isListingContractors } =
    useSelector((state) => state.labour);
  const { projectsData } = useSelector((state) => state.project);
  const { sitesData } = useSelector((state) => state.site);
  const projects = useMemo(() => extractList(projectsData), [projectsData]);
  const sites = useMemo(() => extractList(sitesData), [sitesData]);

  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [siteFilter, setSiteFilter] = useState("ALL");
  const [projectFilter, setProjectFilter] = useState("ALL");
  const [tradeFilter, setTradeFilter] = useState("ALL");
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

  const fetchContractors = useCallback(() => {
    const params = {
      limit,
      ...(currentCursor ? { cursor: currentCursor } : {}),
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
      ...(typeFilter !== "ALL" ? { type: typeFilter } : {}),
      ...(siteFilter !== "ALL" ? { siteId: siteFilter } : {}),
      ...(projectFilter !== "ALL" ? { projectId: projectFilter } : {}),
      ...(tradeFilter !== "ALL" ? { tradeCategory: tradeFilter } : {}),
      ...(onlyIncomplete ? { onlyIncomplete: true } : {}),
    };
    dispatch(listLabourContractors(params));
  }, [
    dispatch,
    limit,
    currentCursor,
    debouncedSearch,
    statusFilter,
    typeFilter,
    siteFilter,
    projectFilter,
    tradeFilter,
    onlyIncomplete,
  ]);

  useEffect(() => {
    fetchContractors();
  }, [fetchContractors]);

  useEffect(() => {
    if (sites.length === 0) dispatch(listSites());
    if (projects.length === 0) dispatch(listProjects());
  }, [dispatch, sites.length, projects.length]);

  const siteById = useMemo(() => {
    const map = new Map();
    for (const s of sites) {
      if (s?.id) map.set(s.id, s);
    }
    return map;
  }, [sites]);

  const contractorById = useMemo(() => {
    const map = new Map();
    for (const c of contractors) {
      if (c?.id) map.set(c.id, c);
    }
    return map;
  }, [contractors]);

  const statusOptions = useMemo(() => {
    const counts = new Map();
    for (const c of contractors) {
      const st = c.status || "UNKNOWN";
      counts.set(st, (counts.get(st) || 0) + 1);
    }
    return [
      { value: "ALL", label: "All", count: contractors.length },
      { value: "ACTIVE", label: "Active", count: counts.get("ACTIVE") || 0 },
      {
        value: "INACTIVE",
        label: "Inactive",
        count: counts.get("INACTIVE") || 0,
      },
    ];
  }, [contractors]);

  const siteFilterOptions = useMemo(
    () => [
      { value: "ALL", label: "All Sites" },
      ...sites.map((s) => ({
        value: s.id,
        label: s.code ? `${s.name} (${s.code})` : s.name,
      })),
    ],
    [sites],
  );

  const projectFilterOptions = useMemo(
    () => [
      { value: "ALL", label: "All Projects" },
      ...projects.map((p) => ({
        value: p.id,
        label: p.code ? `${p.name} (${p.code})` : p.name,
      })),
    ],
    [projects],
  );

  const tradeFilterOptions = useMemo(() => {
    const set = new Set();
    for (const c of contractors) {
      if (Array.isArray(c.tradeCategories)) {
        for (const t of c.tradeCategories) {
          if (t) set.add(t);
        }
      }
    }
    return [
      { value: "ALL", label: "All Trades" },
      ...Array.from(set)
        .sort()
        .map((t) => ({ value: t, label: formatText(t) })),
    ];
  }, [contractors]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return contractors.filter((c) => {
      if (projectFilter !== "ALL" && c.projectId !== projectFilter) {
        return false;
      }
      if (
        tradeFilter !== "ALL" &&
        (!Array.isArray(c.tradeCategories) ||
          !c.tradeCategories.includes(tradeFilter))
      ) {
        return false;
      }
      if (!q) return true;
      const hay = [
        c.code,
        c.name,
        c.workOrderRef,
        c.contactName,
        c.contactPhone,
        c.city,
        c.gstNumber,
        c.panNumber,
        ...(Array.isArray(c.tradeCategories) ? c.tradeCategories : []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [contractors, searchTerm, projectFilter, tradeFilter]);

  const hasActiveFilters =
    Boolean(searchTerm.trim()) ||
    statusFilter !== "ALL" ||
    typeFilter !== "ALL" ||
    siteFilter !== "ALL" ||
    projectFilter !== "ALL" ||
    tradeFilter !== "ALL" ||
    onlyIncomplete;

  const handleResetFilters = useCallback(() => {
    setSearchTerm("");
    setDebouncedSearch("");
    setStatusFilter("ALL");
    setTypeFilter("ALL");
    setSiteFilter("ALL");
    setProjectFilter("ALL");
    setTradeFilter("ALL");
    setOnlyIncomplete(false);
    setCursorStack([null]);
  }, []);

  const columns = useMemo(
    () => [
      {
        key: "name",
        header: "Code & Name",
        render: (c) => {
          const parent = c.parentContractorId
            ? contractorById.get(c.parentContractorId)
            : null;
          return (
            <div className="leading-tight">
              <div className="flex flex-wrap items-center gap-2">
                <EntityLink
                  type="contractor"
                  id={c.id}
                  className="text-[13.5px] font-semibold text-slate-800 dark:text-slate-100"
                >
                  {c.name}
                </EntityLink>
                <StatusBadge
                  label={formatText(c.type)}
                  tone={c.type === "CONTRACTOR" ? "indigo" : "slate"}
                  size="xs"
                />
              </div>
              <div className="mt-0.5 font-mono text-[12px] text-slate-400 dark:text-slate-500">
                {c.code}
                {parent ? (
                  <>
                    {" · Parent: "}
                    <EntityLink type="contractor" id={parent.id}>
                      {parent.name}
                    </EntityLink>
                  </>
                ) : (
                  ""
                )}
              </div>
            </div>
          );
        },
      },
      {
        key: "contact",
        header: "Contact",
        render: (c) =>
          c.contactName || c.contactPhone || c.city ? (
            <div className="leading-tight text-xs">
              <div className="font-medium text-slate-700 dark:text-slate-200">
                {c.contactName || "—"}
              </div>
              <div className="mt-0.5 text-slate-400 dark:text-slate-500">
                {[c.contactPhone, c.city].filter(Boolean).join(" · ") || "—"}
              </div>
            </div>
          ) : (
            "—"
          ),
      },
      {
        key: "tradeCategories",
        header: "Trades",
        render: (c) => {
          const trades = Array.isArray(c.tradeCategories)
            ? c.tradeCategories
            : [];
          if (trades.length === 0) return "—";
          return (
            <div className="flex flex-wrap gap-1">
              {trades.slice(0, 3).map((t) => (
                <span
                  key={t}
                  className="rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                >
                  {formatText(t)}
                </span>
              ))}
              {trades.length > 3 && (
                <span className="text-[10.5px] text-slate-400">
                  +{trades.length - 3}
                </span>
              )}
            </div>
          );
        },
      },
      {
        key: "siteIds",
        header: "Site Scope",
        render: (c) => {
          const ids = Array.isArray(c.siteIds) ? c.siteIds : [];
          if (ids.length === 0) {
            return <StatusBadge label="All Sites" tone="indigo" size="xs" />;
          }
          const resolved = ids
            .map((id) => siteById.get(id)?.name)
            .filter(Boolean);
          return (
            <div className="text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-200 tabular-nums">
                {ids.length} {ids.length === 1 ? "site" : "sites"}
              </span>
              {resolved.length > 0 && (
                <div className="mt-0.5 line-clamp-1 text-[11px] text-slate-400 dark:text-slate-500">
                  {resolved.join(", ")}
                </div>
              )}
            </div>
          );
        },
      },
      {
        key: "tax",
        header: "Tax & Compliance",
        render: (c) => {
          const warning = getComplianceWarning(c);
          return (
            <div className="space-y-1 text-xs">
              <div className="font-mono text-slate-700 dark:text-slate-200">
                {c.gstNumber || "—"}
              </div>
              {warning && (
                <StatusBadge
                  label={warning.label}
                  tone={warning.tone}
                  size="xs"
                />
              )}
            </div>
          );
        },
      },
      {
        key: "onboardingPendingCount",
        header: "Pending",
        render: (c) => {
          if (c.onboardingPendingCount == null) return "—";
          const count = Number(c.onboardingPendingCount);
          return count === 0 ? (
            <StatusBadge label="Complete" tone="emerald" size="xs" />
          ) : (
            <StatusBadge
              label={`${count} pending`}
              tone={count >= 4 ? "rose" : "amber"}
              size="xs"
            />
          );
        },
      },
      {
        key: "status",
        header: "Status",
        mobilePosition: "header",
        render: (c) => (
          <StatusBadge
            label={formatText(c.status)}
            tone={c.status === "ACTIVE" ? "emerald" : "slate"}
            size="xs"
          />
        ),
      },
    ],
    [contractorById, siteById],
  );

  const actions = useMemo(
    () => [
      {
        label: "View Details",
        icon: Eye,
        onClick: (row) =>
          navigate(`${ROUTES.LABOUR.CONTRACTOR_DETAILS}?contractorId=${row.id}`),
      },
    ],
    [navigate],
  );

  return (
    <div className="space-y-5">
      <PageHeaderBanner
        title="Labour Contractors"
        description="View company contractors, subcontractors, site scope, tax, and compliance records."
      />

      <ListFilterBar
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search by code, name, city, GST, PAN, or trade..."
        statusValue={statusFilter}
        onStatusChange={applyFilter(setStatusFilter)}
        statusOptions={statusOptions}
        filters={[
          {
            id: "contractor-type-filter",
            label: "Filter by type",
            value: typeFilter,
            onChange: applyFilter(setTypeFilter),
            options: TYPE_FILTER_OPTIONS,
          },
          {
            id: "contractor-site-filter",
            label: "Filter by site",
            value: siteFilter,
            onChange: applyFilter(setSiteFilter),
            options: siteFilterOptions,
          },
          {
            id: "contractor-project-filter",
            label: "Filter by project",
            value: projectFilter,
            onChange: applyFilter(setProjectFilter),
            options: projectFilterOptions,
          },
          {
            id: "contractor-trade-filter",
            label: "Filter by trade",
            value: tradeFilter,
            onChange: applyFilter(setTradeFilter),
            options: tradeFilterOptions,
          },
        ]}
        toggles={[
          {
            id: "contractor-pending-only",
            label: "Pending Only",
            checked: onlyIncomplete,
            onChange: applyFilter(setOnlyIncomplete),
          },
        ]}
        totalCount={contractors.length}
        filteredCount={filteredRows.length}
        onReset={handleResetFilters}
      />

      <DataTable
        title="Contractors & Subcontractors"
        columns={columns}
        data={filteredRows}
        actions={actions}
        loading={isListingContractors && contractors.length === 0}
        empty={{
          icon: Users,
          title: hasActiveFilters
            ? "No matching contractors"
            : "No contractors found",
          description: hasActiveFilters
            ? "Try adjusting your search or clearing active filters."
            : "Contractors onboarded via the mobile app will appear here.",
        }}
      />

      <CursorPaginationBar
        page={cursorStack.length}
        limit={limit}
        itemCount={filteredRows.length}
        hasPrev={cursorStack.length > 1}
        hasNext={Boolean(contractorsNextCursor)}
        loading={isListingContractors}
        onLimitChange={(nextLimit) => {
          setLimit(nextLimit);
          setCursorStack([null]);
        }}
        onPrev={() => setCursorStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev))}
        onNext={() => {
          if (contractorsNextCursor) {
            setCursorStack((prev) => [...prev, contractorsNextCursor]);
          }
        }}
      />
    </div>
  );
}
