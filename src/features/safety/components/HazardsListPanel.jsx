import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, Eye } from "lucide-react";
import DataTable from "@components/ui/DataTable";
import EntityLink from "@components/ui/EntityLink";
import ListFilterBar from "@components/ui/ListFilterBar";
import RefreshButton from "@components/ui/RefreshButton";
import StatusBadge from "@components/ui/StatusBadge";
import { ROUTES } from "@constants/routes";
import { listProjects } from "@store/slices/project.slice";
import { listHazards } from "@store/slices/safety.slice";
import { listSites } from "@store/slices/site.slice";
import { extractList } from "@utils/api.utils";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";
import {
  HAZARD_SEVERITY_TONE,
  HAZARD_STATUS_TONE,
} from "../safety.constants";

const SEVERITY_OPTIONS = [
  { value: "ALL", label: "All Severities" },
  { value: "CRITICAL", label: "Critical" },
  { value: "HIGH", label: "High" },
  { value: "MEDIUM", label: "Medium" },
  { value: "LOW", label: "Low" },
];

export default function HazardsListPanel({ siteId = null }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { hazards, hazardsNextCursor, isListingHazards } = useSelector(
    (state) => state.safety,
  );
  const { projectsData } = useSelector((state) => state.project);
  const { sitesData } = useSelector((state) => state.site);

  const projects = useMemo(() => extractList(projectsData), [projectsData]);
  const sites = useMemo(() => extractList(sitesData), [sitesData]);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [severityFilter, setSeverityFilter] = useState("ALL");
  const [projectFilter, setProjectFilter] = useState("ALL");
  const [siteFilter, setSiteFilter] = useState("ALL");

  const fetchHazards = useCallback(
    ({ cursor = null, append = false } = {}) => {
      const params = {
        limit: 50,
        ...(siteId
          ? { siteId }
          : siteFilter !== "ALL"
            ? { siteId: siteFilter }
            : {}),
        ...(!siteId && projectFilter !== "ALL"
          ? { projectId: projectFilter }
          : {}),
        ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
        ...(severityFilter !== "ALL" ? { severity: severityFilter } : {}),
        ...(cursor ? { cursor } : {}),
        append,
      };
      dispatch(listHazards(params));
    },
    [dispatch, siteId, siteFilter, projectFilter, statusFilter, severityFilter],
  );

  useEffect(() => {
    fetchHazards();
  }, [fetchHazards]);

  useEffect(() => {
    if (!siteId && projects.length === 0) dispatch(listProjects());
    if (!siteId && sites.length === 0) dispatch(listSites());
  }, [dispatch, siteId, projects.length, sites.length]);

  const siteById = useMemo(() => {
    const map = new Map();
    for (const s of sites) {
      if (s?.id) map.set(s.id, s);
    }
    return map;
  }, [sites]);

  const statusOptions = useMemo(() => {
    const counts = new Map();
    for (const h of hazards) {
      counts.set(h.status, (counts.get(h.status) || 0) + 1);
    }
    return [
      { value: "ALL", label: "All", count: hazards.length },
      { value: "OPEN", label: "Open", count: counts.get("OPEN") || 0 },
      {
        value: "IN_PROGRESS",
        label: "In Progress",
        count: counts.get("IN_PROGRESS") || 0,
      },
      {
        value: "RESOLUTION_SUBMITTED",
        label: "Pending Verify",
        count: counts.get("RESOLUTION_SUBMITTED") || 0,
      },
      {
        value: "RETURNED",
        label: "Returned",
        count: counts.get("RETURNED") || 0,
      },
      { value: "CLOSED", label: "Closed", count: counts.get("CLOSED") || 0 },
    ];
  }, [hazards]);

  const projectOptions = useMemo(
    () => [
      { value: "ALL", label: "All Projects" },
      ...projects.map((p) => ({
        value: p.id,
        label: p.code ? `${p.name} (${p.code})` : p.name,
      })),
    ],
    [projects],
  );

  const siteOptions = useMemo(() => {
    const filteredSites =
      projectFilter !== "ALL"
        ? sites.filter((s) => s.projectId === projectFilter)
        : sites;
    return [
      { value: "ALL", label: "All Sites" },
      ...filteredSites.map((s) => ({
        value: s.id,
        label: s.code ? `${s.name} (${s.code})` : s.name,
      })),
    ];
  }, [sites, projectFilter]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return hazards;
    return hazards.filter((h) => {
      const sName = h.site?.name || siteById.get(h.siteId)?.name || "";
      return [
        h.code,
        h.title,
        h.category,
        h.location,
        h.zone,
        h.floor,
        sName,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [hazards, searchTerm, siteById]);

  const columns = useMemo(
    () => [
      {
        key: "title",
        header: "Hazard",
        render: (h) => (
          <div className="leading-tight">
            <div className="flex flex-wrap items-center gap-2">
              {h.code && (
                <Link
                  to={`${ROUTES.SAFETY.HAZARD_DETAILS}?hazardId=${h.id}`}
                  className="font-mono text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  {h.code}
                </Link>
              )}
              <Link
                to={`${ROUTES.SAFETY.HAZARD_DETAILS}?hazardId=${h.id}`}
                className="text-[13.5px] font-semibold text-slate-800 hover:text-indigo-600 hover:underline dark:text-slate-100 dark:hover:text-indigo-400"
              >
                {h.title}
              </Link>
            </div>
            <div className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
              {[
                h.category ? formatText(h.category) : null,
                h.location,
                h.zone,
              ]
                .filter(Boolean)
                .join(" · ") || "—"}
            </div>
          </div>
        ),
      },
      ...(!siteId
        ? [
            {
              key: "siteId",
              header: "Site",
              render: (h) => (
                <EntityLink type="site" id={h.siteId}>
                  {h.site?.name || siteById.get(h.siteId)?.name || "—"}
                </EntityLink>
              ),
            },
          ]
        : []),
      {
        key: "severity",
        header: "Severity",
        render: (h) => (
          <StatusBadge
            label={formatText(h.severity || "MEDIUM")}
            tone={HAZARD_SEVERITY_TONE[h.severity] || "slate"}
            size="xs"
          />
        ),
      },
      {
        key: "status",
        header: "Status",
        mobilePosition: "header",
        render: (h) => (
          <StatusBadge
            label={formatText(h.status || "OPEN")}
            tone={HAZARD_STATUS_TONE[h.status] || "slate"}
            size="xs"
          />
        ),
      },
      {
        key: "createdAt",
        header: "Reported",
        render: (h) => (
          <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {h.createdAt ? formatDate(h.createdAt) : "—"}
          </span>
        ),
      },
      {
        key: "_action",
        header: "",
        render: (h) => (
          <button
            type="button"
            onClick={() =>
              navigate(`${ROUTES.SAFETY.HAZARD_DETAILS}?hazardId=${h.id}`)
            }
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
              h.status === "RESOLUTION_SUBMITTED"
                ? "bg-amber-500 text-white hover:bg-amber-600"
                : "border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            {h.status === "RESOLUTION_SUBMITTED" ? "Verify" : "View"}
          </button>
        ),
      },
    ],
    [siteId, siteById, navigate],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <ListFilterBar
            searchValue={searchTerm}
            onSearchChange={setSearchTerm}
            searchPlaceholder="Search hazard code, title, category, or location..."
            statusValue={statusFilter}
            onStatusChange={setStatusFilter}
            statusOptions={statusOptions}
            filters={[
              {
                id: "hazard-severity-filter",
                label: "Severity",
                value: severityFilter,
                onChange: setSeverityFilter,
                options: SEVERITY_OPTIONS,
              },
              ...(!siteId
                ? [
                    {
                      id: "hazard-project-filter",
                      label: "Project",
                      value: projectFilter,
                      onChange: (val) => {
                        setProjectFilter(val);
                        setSiteFilter("ALL");
                      },
                      options: projectOptions,
                    },
                    {
                      id: "hazard-site-filter",
                      label: "Site",
                      value: siteFilter,
                      onChange: setSiteFilter,
                      options: siteOptions,
                    },
                  ]
                : []),
            ]}
            totalCount={hazards.length}
            filteredCount={filteredRows.length}
            onReset={() => {
              setSearchTerm("");
              setStatusFilter("ALL");
              setSeverityFilter("ALL");
              setProjectFilter("ALL");
              setSiteFilter("ALL");
            }}
          />
        </div>
        <RefreshButton
          onClick={() => fetchHazards()}
          loading={isListingHazards}
        />
      </div>

      <DataTable
        title="Safety Hazards"
        columns={columns}
        data={filteredRows}
        loading={isListingHazards && hazards.length === 0}
        empty={{
          icon: AlertTriangle,
          title: "No safety hazards found",
          description:
            "Hazards reported on the Safety mobile app will appear here for tracking and verification.",
        }}
      />

      {hazardsNextCursor && (
        <div className="flex justify-center">
          <button
            type="button"
            disabled={isListingHazards}
            onClick={() =>
              fetchHazards({ cursor: hazardsNextCursor, append: true })
            }
            className="btn btn-outline btn-sm"
          >
            {isListingHazards ? "Loading..." : "Load More Hazards"}
          </button>
        </div>
      )}
    </div>
  );
}
