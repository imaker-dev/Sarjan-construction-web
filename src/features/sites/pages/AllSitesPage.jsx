import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";

import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import SlidingTabs from "@components/ui/SlidingTabs";
import DataTable from "@components/ui/DataTable";
import EntityLink from "@components/ui/EntityLink";
import ListFilterBar from "@components/ui/ListFilterBar";
import ModalAction from "@components/ui/ModalAction";
import SitesMapView from "../components/SitesMapView";

import { deleteSite, listSites } from "@store/slices/site.slice";
import { listProjects } from "@store/slices/project.slice";
import { useAccess } from "@hooks/useAccess";
import { PERMISSIONS } from "@constants/permissions";
import { ROUTES } from "@constants/routes";

import { IconMap, IconMapPin, IconTable } from "@tabler/icons-react";
import { formatDate } from "@utils/date.utils";
import { extractList } from "@utils/api.utils";
import { formatText } from "@utils/text.utils";
import { Plus, Eye, Trash2 } from "lucide-react";
import { handleResponse } from "@utils/async.utils";

const AllSitesPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { can, user } = useAccess();
  const isCompanyAdmin = Boolean(user?.isCompanyScoped);

  const { isListingSites, sitesData } = useSelector((state) => state.site);
  const { projectsData, isGettingProjectDetails } = useSelector((state) => state.project);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [projectFilter, setProjectFilter] = useState("ALL");
  const [viewMode, setViewMode] = useState("table");

  useEffect(() => {
    dispatch(listSites());
  }, [dispatch]);

  const sites = useMemo(() => extractList(sitesData), [sitesData]);

  const projects = useMemo(() => extractList(projectsData), [projectsData]);

  useEffect(() => {
    if (projects.length === 0) {
      dispatch(listProjects());
    }
  }, [dispatch, projects.length]);

  const canCreateSite = can({ permissions: [PERMISSIONS.SITE.CREATE] });
  const canArchiveSite = isCompanyAdmin && can({ permissions: [PERMISSIONS.SITE.STATUS] });
  const [deleteTarget, setDeleteTarget] = useState(null);

  const projectById = useMemo(() => {
    const map = new Map();
    for (const project of projects) {
      if (project?.id) map.set(project.id, project);
    }
    return map;
  }, [projects]);

  const getProject = (projectId) => projectById.get(projectId);

  const statusOptions = useMemo(() => {
    const counts = new Map();
    for (const s of sites) {
      const st = s.status || "UNKNOWN";
      counts.set(st, (counts.get(st) || 0) + 1);
    }
    const base = [
      { value: "ALL", label: "All", count: sites.length },
      { value: "ACTIVE", label: "Active", count: counts.get("ACTIVE") || 0 },
      { value: "INACTIVE", label: "Inactive", count: counts.get("INACTIVE") || 0 },
    ];
    for (const [st, count] of counts.entries()) {
      if (st !== "ACTIVE" && st !== "INACTIVE" && st !== "UNKNOWN") {
        base.push({ value: st, label: formatText(st), count });
      }
    }
    return base;
  }, [sites]);

  const projectOptions = useMemo(() => {
    const siteProjectIds = new Set(sites.map((s) => s.projectId).filter(Boolean));
    const relevantProjects =
      projects.length > 0
        ? projects.filter((p) => siteProjectIds.size === 0 || siteProjectIds.has(p.id))
        : [];
    return [
      { value: "ALL", label: "All Projects" },
      ...relevantProjects.map((p) => ({
        value: p.id,
        label: p.code ? `${p.name} (${p.code})` : p.name || p.id,
      })),
    ];
  }, [projects, sites]);

  const filteredSites = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return sites.filter((row) => {
      if (statusFilter !== "ALL" && row.status !== statusFilter) return false;
      if (projectFilter !== "ALL" && row.projectId !== projectFilter) {
        return false;
      }
      if (!q) return true;
      const project = projectById.get(row.projectId);
      const hay = [
        row.name,
        row.code,
        row.city,
        row.state,
        row.pinCode,
        project?.name,
        project?.code,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [sites, searchTerm, statusFilter, projectFilter, projectById]);

  const hasActiveFilters =
    Boolean(searchTerm.trim()) ||
    statusFilter !== "ALL" ||
    projectFilter !== "ALL";

  const handleResetFilters = useCallback(() => {
    setSearchTerm("");
    setStatusFilter("ALL");
    setProjectFilter("ALL");
  }, []);

  const columns = [
    {
      key: "name",
      header: "Site",
      render: (row) => (
        <div className="min-w-[190px]">
          <p className="font-semibold text-slate-800 dark:text-slate-100">
            <EntityLink type="site" id={row.id}>
              {row.name || "Untitled Site"}
            </EntityLink>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {row.code || "—"}
          </p>
        </div>
      ),
    },
    {
      key: "projectId",
      header: "Project",
      render: (row) => {
        const project = getProject(row.projectId);

        return (
          <div className="min-w-[170px]">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              {project?.name ? (
                <EntityLink type="project" id={row.projectId}>
                  {project.name}
                </EntityLink>
              ) : (
                "—"
              )}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {project?.code || "—"}
            </p>
          </div>
        );
      },
    },
    {
      key: "location",
      header: "Location",
      render: (row) => (
        <div className="min-w-[150px]">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            {[row.city, row.state].filter(Boolean).join(", ") || "—"}
          </p>
          {row.pinCode && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {row.pinCode}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "coordinates",
      header: "Coordinates",
      render: (row) => (
        <div className="min-w-[130px]">
          <p className="text-sm text-slate-700 dark:text-slate-200">
            {row.geoLatitude ?? "—"}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {row.geoLongitude ?? "—"}
          </p>
        </div>
      ),
    },
    {
      key: "geoFenceRadiusM",
      header: "Geofence",
      render: (row) => (
        <span className="text-sm text-slate-700 dark:text-slate-200">
          {row.geoFenceRadiusM != null ? `${row.geoFenceRadiusM} m` : "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => {
        const isActive = row.status === "ACTIVE";

        return (
          <span
            className={`inline-flex items-center rounded-md px-2.5 py-1 text-xs font-medium ${
              isActive
                ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400"
                : "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400"
            }`}
          >
            {formatText(row.status || "Unknown")}
          </span>
        );
      },
    },
    {
      key: "createdAt",
      header: "Created On",
      render: (row) => (
        <span className="whitespace-nowrap text-sm text-slate-600 dark:text-slate-300">
          {row.createdAt ? formatDate(row.createdAt) : "—"}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeaderBanner
        title={isCompanyAdmin ? "All Sites" : "Assigned Sites"}
        description={
          isCompanyAdmin
            ? "Manage and monitor all sites across your projects."
            : "View and manage sites within your assigned project scope."
        }
        action={
          canCreateSite
            ? {
                label: "Add Site",
                onClick: () => navigate(ROUTES.SITES.CREATE),
              }
            : undefined
        }
      />

      <ListFilterBar
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search by site name, code, city, state, or project..."
        statusValue={statusFilter}
        onStatusChange={setStatusFilter}
        statusOptions={statusOptions}
        filters={[
          {
            id: "site-project-filter",
            label: "Filter by project",
            value: projectFilter,
            onChange: setProjectFilter,
            options: projectOptions,
          },
        ]}
        totalCount={sites.length}
        filteredCount={filteredSites.length}
        onReset={handleResetFilters}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SlidingTabs
          variant="pill"
          size="sm"
          ariaLabel="Sites view mode"
          value={viewMode}
          onChange={setViewMode}
          tabs={[
            { value: "table", label: "Table View", icon: IconTable },
            { value: "map", label: "Map View", icon: IconMap },
          ]}
        />
        {canCreateSite && (
          <button
            type="button"
            onClick={() => navigate(ROUTES.SITES.CREATE)}
            className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
          >
            <Plus size={15} />
            <span>Add Site</span>
          </button>
        )}
      </div>

      {viewMode === "map" ? (
        <SitesMapView
          sites={filteredSites}
          onSelectSite={(site) => navigate(`${ROUTES.SITES.DETAILS}?siteId=${site.id}`)}
        />
      ) : (
      <DataTable
        title="Sites"
        columns={columns}
        data={filteredSites}
        actions={[
          {
            label: "View Details",
            icon: Eye,
            onClick: (row) => navigate(`${ROUTES.SITES.DETAILS}?siteId=${row.id}`),
          },
          ...(canArchiveSite
            ? [
                {
                  label: "Delete Site",
                  icon: Trash2,
                  danger: true,
                  hidden: (row) => row.status === "ARCHIVED",
                  onClick: (row) => setDeleteTarget(row),
                },
              ]
            : []),
        ]}
        loading={isCompanyAdmin ? isListingSites : isGettingProjectDetails}
        empty={{
          icon: IconMapPin,
          title: hasActiveFilters ? "No matching sites" : "No sites yet",
          description: hasActiveFilters
            ? "Try adjusting your search or clearing the active filters."
            : "Sites you create will show up here.",
        }}
      />
      )}

      <ModalAction
        id="delete-site-confirmation"
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onSubmit={async () => {
          if (!deleteTarget?.id) return;
          await handleResponse(
            dispatch(
              deleteSite({
                id: deleteTarget.id,
                expectedVersion: deleteTarget.version,
              }),
            ),
            () => setDeleteTarget(null),
          );
        }}
        title="Delete Site"
        desc="This site will be archived and hidden from all default lists and dropdowns. Historical records will stay intact."
        icon={Trash2}
        theme="danger"
        submitText="Delete Site"
        loadingText="Deleting..."
        submitDisabled={!deleteTarget}
        cancelText="Cancel"
      >
        <div className="rounded-xl border border-border bg-muted/30 p-4">
          <p className="text-sm font-semibold text-foreground">
            {deleteTarget?.name}
          </p>
          <p className="mt-0.5 text-xs font-mono text-muted-foreground">
            {deleteTarget?.code}
          </p>
        </div>
      </ModalAction>
    </div>
  );
};

export default AllSitesPage;
