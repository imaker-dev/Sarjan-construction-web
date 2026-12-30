import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Eye,
  MapPin,
  User,
  UserCheck,
} from "lucide-react";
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

const ACRONYMS = new Map([
  ["ppe", "PPE"],
  ["gps", "GPS"],
  ["loto", "LOTO"],
  ["ehs", "EHS"],
  ["hse", "HSE"],
  ["tbt", "TBT"],
]);

function formatCategoryLabel(raw) {
  if (!raw) return null;
  const formatted = formatText(raw);
  return formatted
    .split(/\s+/)
    .map((word) => ACRONYMS.get(word.toLowerCase()) || word)
    .join(" ");
}

function cleanLocationLabel(raw) {
  if (!raw) return null;
  // Strip inline "(GPS: ...)" coordinates from table rows; full GPS lives in details view.
  const cleaned = String(raw)
    .replace(/\s*\(GPS:[^)]*\)/gi, "")
    .trim();
  return cleaned || null;
}

function getPhotoCount(h) {
  if (typeof h?.photoCount === "number") return h.photoCount;
  if (Array.isArray(h?.photos)) return h.photos.length;
  if (Array.isArray(h?.documentIds)) return h.documentIds.length;
  if (Array.isArray(h?.attachmentDocumentIds)) return h.attachmentDocumentIds.length;
  return 0;
}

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
    const list = !q
      ? hazards
      : hazards.filter((h) => {
          const sName = h.site?.name || siteById.get(h.siteId)?.name || "";
          const reporterName =
            h.reportedBy?.displayName ||
            h.reportedByEmployee?.displayName ||
            h.reporterName ||
            "";
          return [
            h.code,
            h.title,
            h.category,
            h.location,
            h.zone,
            h.floor,
            sName,
            reporterName,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(q);
        });

    // Always guarantee newest reported date first.
    return [...list].sort((a, b) => {
      const ta = a?.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tb = b?.createdAt ? new Date(b.createdAt).getTime() : 0;
      if (tb !== ta) return tb - ta;
      return String(b?.code || "").localeCompare(String(a?.code || ""));
    });
  }, [hazards, searchTerm, siteById]);

  const columns = useMemo(
    () => [
      {
        key: "title",
        header: "Hazard",
        render: (h) => {
          const isClosed = h.status === "CLOSED";
          const photos = getPhotoCount(h);
          const reporter =
            h.reportedBy?.displayName ||
            h.reportedByEmployee?.displayName ||
            h.reporterName ||
            null;
          const categoryLabel = formatCategoryLabel(h.category);
          const locationLabel = cleanLocationLabel(h.location);
          const placeText = [locationLabel, h.zone].filter(Boolean).join(", ");

          return (
            <div className={`min-w-0 space-y-1 ${isClosed ? "opacity-65" : ""}`}>
              {/* Primary line: Title + subtle mono code */}
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={`${ROUTES.SAFETY.HAZARD_DETAILS}?hazardId=${h.id}`}
                  className="truncate text-[13.5px] font-semibold text-slate-900 transition-colors hover:text-primary-600 dark:text-slate-100 dark:hover:text-primary-400"
                >
                  {h.title}
                </Link>
                {h.code && (
                  <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-slate-500 tabular-nums dark:bg-slate-800 dark:text-slate-400">
                    {h.code}
                  </span>
                )}
              </div>

              {/* Secondary line: evenly spaced icon metadata */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-slate-500 dark:text-slate-400">
                {categoryLabel && (
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    {categoryLabel}
                  </span>
                )}
                {placeText && (
                  <span className="inline-flex min-w-0 items-center gap-1">
                    <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                    <span className="truncate">{placeText}</span>
                  </span>
                )}
                {reporter && (
                  <span className="inline-flex items-center gap-1">
                    <User className="h-3 w-3 shrink-0 text-slate-400" />
                    <span>{reporter}</span>
                  </span>
                )}
                {photos > 0 && (
                  <span
                    title={`${photos} photo${photos === 1 ? "" : "s"} attached`}
                    className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400"
                  >
                    <Camera className="h-3 w-3 shrink-0 text-primary-500" />
                    <span className="tabular-nums font-medium">{photos}</span>
                  </span>
                )}
              </div>
            </div>
          );
        },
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
          <span className="whitespace-nowrap text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {h.createdAt ? formatDate(h.createdAt) : "—"}
          </span>
        ),
      },
    ],
    [siteId, siteById],
  );

  const rowActions = useCallback(
    (h) => [
      {
        label: h.status === "RESOLUTION_SUBMITTED" ? "Verify Resolution" : "View Details",
        icon: Eye,
        onClick: () => navigate(`${ROUTES.SAFETY.HAZARD_DETAILS}?hazardId=${h.id}`),
      },
      {
        label: "Claim / Accept",
        icon: UserCheck,
        hidden: () => h.status !== "OPEN",
        onClick: () => navigate(`${ROUTES.SAFETY.HAZARD_DETAILS}?hazardId=${h.id}`),
      },
      {
        label: "Close Hazard",
        icon: CheckCircle2,
        hidden: () => h.status === "CLOSED",
        onClick: () => navigate(`${ROUTES.SAFETY.HAZARD_DETAILS}?hazardId=${h.id}`),
      },
    ],
    [navigate],
  );

  return (
    <div className="space-y-4">
      <ListFilterBar
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search code, title, location, reporter..."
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

      <DataTable
        title="Safety Hazards"
        headerExtra={
          <RefreshButton
            onClick={() => fetchHazards()}
            loading={isListingHazards}
          />
        }
        columns={columns}
        data={filteredRows}
        actions={rowActions}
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
