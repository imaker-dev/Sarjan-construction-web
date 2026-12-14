import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Building2, Eye, Pencil, Plus, Settings2, Trash2 } from "lucide-react";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import ListFilterBar from "@components/ui/ListFilterBar";
import {
  deleteDepartment,
  listDepartments,
  updateDepartmentStatus,
} from "@store/slices/department.slice";
import DataTable from "@components/ui/DataTable";
import EntityLink from "@components/ui/EntityLink";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "@constants/routes";
import { formatText } from "@utils/text.utils";
import { formatDate } from "@utils/date.utils";
import { extractList } from "@utils/api.utils";
import ModalAction from "@components/ui/ModalAction";
import { handleResponse } from "@utils/async.utils";

const AllDepartmentsPage = ({ onView, onEdit, onDelete }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [statusConfirmation, setStatusConfirmation] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [scopeFilter, setScopeFilter] = useState("ALL");

  const { isListingDepartments, departmentsData, isUpdatingDepartmentStatus } =
    useSelector((state) => state.department);

  useEffect(() => {
    dispatch(listDepartments());
  }, [dispatch]);

  const rows = useMemo(() => extractList(departmentsData), [departmentsData]);

  const statusOptions = useMemo(() => {
    const counts = new Map();
    for (const d of rows) {
      const st = d.status || "UNKNOWN";
      counts.set(st, (counts.get(st) || 0) + 1);
    }
    const base = [
      { value: "ALL", label: "All", count: rows.length },
      { value: "ACTIVE", label: "Active", count: counts.get("ACTIVE") || 0 },
      { value: "INACTIVE", label: "Inactive", count: counts.get("INACTIVE") || 0 },
    ];
    for (const [st, count] of counts.entries()) {
      if (st !== "ACTIVE" && st !== "INACTIVE" && st !== "UNKNOWN") {
        base.push({ value: st, label: formatText(st), count });
      }
    }
    return base;
  }, [rows]);

  const categoryOptions = useMemo(() => {
    const map = new Map();
    for (const d of rows) {
      if (d.category && !map.has(d.category)) {
        map.set(d.category, d.categoryLabel || formatText(d.category));
      }
    }
    return [
      { value: "ALL", label: "All Categories" },
      ...Array.from(map.entries()).map(([value, label]) => ({ value, label })),
    ];
  }, [rows]);

  const scopeOptions = useMemo(() => {
    const defaults = ["COMPANY", "HEAD_OFFICE", "PROJECT", "SITE"];
    const present = Array.from(
      new Set(rows.map((d) => d.scopeType).filter(Boolean)),
    );
    const merged = Array.from(new Set([...present, ...defaults]));
    return [
      { value: "ALL", label: "All Scopes" },
      ...merged.map((val) => ({ value: val, label: formatText(val) })),
    ];
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return rows.filter((d) => {
      if (statusFilter !== "ALL" && d.status !== statusFilter) return false;
      if (categoryFilter !== "ALL" && d.category !== categoryFilter) {
        return false;
      }
      if (scopeFilter !== "ALL" && d.scopeType !== scopeFilter) return false;
      if (!q) return true;
      const hay = [
        d.name,
        d.code,
        d.category,
        d.categoryLabel,
        d.scopeType,
        d.baseHeadOffice?.name,
        d.baseHeadOffice?.code,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [rows, searchTerm, statusFilter, categoryFilter, scopeFilter]);

  const hasActiveFilters =
    Boolean(searchTerm.trim()) ||
    statusFilter !== "ALL" ||
    categoryFilter !== "ALL" ||
    scopeFilter !== "ALL";

  const handleResetFilters = useCallback(() => {
    setSearchTerm("");
    setStatusFilter("ALL");
    setCategoryFilter("ALL");
    setScopeFilter("ALL");
  }, []);

  const handleStatusToggle = (department) => {
    const nextStatus = department.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";

    setStatusConfirmation({
      department,
      nextStatus,
    });
  };

  const handleConfirmStatusChange = async () => {
    if (!statusConfirmation) return;

    const { department, nextStatus } = statusConfirmation;
    await handleResponse(
      dispatch(
        updateDepartmentStatus({
          id: department.id,
          values: {
            to: nextStatus,
            expectedVersion: department.version,
          },
        }),
      ),
      () => {
        setStatusConfirmation(null);
      },
    );
  };

  const handleCloseStatusConfirmation = () => {
    if (isUpdatingDepartmentStatus) return;

    setStatusConfirmation(null);
  };

  const COLUMNS = [
    {
      key: "name",
      header: "Department",
      render: (d) => (
        <div className="leading-tight">
          <div className="text-[13.5px] font-medium text-slate-800 dark:text-slate-100">
            <EntityLink type="department" id={d.id}>
              {d.name}
            </EntityLink>
          </div>
          <div className="text-[12.5px] text-slate-400 dark:text-slate-500">
            {d.code}
          </div>
        </div>
      ),
    },
    {
      key: "category",
      header: "Category",
      render: (d) => d.categoryLabel || formatText(d.category),
    },
    {
      key: "scopeType",
      header: "Scope",
      render: (d) => formatText(d.scopeType),
    },
    {
      key: "baseHeadOffice",
      header: "Base Head Office",
      render: (d) =>
        d.baseHeadOffice ? (
          <div className="leading-tight">
            <div className="text-[13.5px] font-medium text-slate-800 dark:text-slate-100">
              {d.baseHeadOffice.name}
            </div>
            <div className="text-[12.5px] text-slate-400 dark:text-slate-500">
              {d.baseHeadOffice.code}
            </div>
          </div>
        ) : (
          <span className="text-[12.5px] text-slate-400 dark:text-slate-500">
            Not assigned
          </span>
        ),
    },

    {
      key: "status",
      header: "Status",
      mobilePosition: "header",
      render: (d) => (
        <div className="flex items-center gap-2.5">
          <div className="form-switch">
            <input
              type="checkbox"
              id={`department-status-${d.id}`}
              className="sr-only"
              checked={d.status === "ACTIVE"}
              disabled={
                isUpdatingDepartmentStatus ||
                !["ACTIVE", "DRAFT", "INACTIVE"].includes(d.status)
              }
              onChange={() => handleStatusToggle(d)}
            />

            <label htmlFor={`department-status-${d.id}`}>
              <span aria-hidden="true" />
              <span className="sr-only">Toggle department status</span>
            </label>
          </div>

          <span className="text-xs text-slate-500 dark:text-slate-400">
            {formatText(d.status)}
          </span>
        </div>
      ),
    },

    {
      key: "createdAt",
      header: "Created",
      className: "whitespace-nowrap text-slate-500 dark:text-slate-400",
      render: (d) => formatDate(d.createdAt),
    },
  ];

  const actions = useMemo(
    () => [
      {
        label: "View",
        icon: Eye,
        onClick: (d) =>
          navigate(ROUTES.DEPARTMENTS.DETAILS + `?departmentId=${d.id}`),
      },

      {
        label: "Edit",
        icon: Pencil,
        onClick: (department) =>
          navigate(ROUTES.DEPARTMENTS.EDIT + "?departmentId=" + department.id),
      },
      {
        label: "Manage Operations",
        icon: Settings2,
        onClick: (department) =>
          navigate(
            `${ROUTES.DEPARTMENTS.OPERATIONS}?departmentId=${department.id}`,
          ),
      },
      {
        label: "Archive / Delete",
        icon: Trash2,
        hidden: (d) => d.status === "ARCHIVED",
        onClick: (d) => setDeleteTarget(d),
        danger: true,
      },
    ],
    [navigate],
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget?.id) return;
    await handleResponse(
      dispatch(
        deleteDepartment({
          id: deleteTarget.id,
          expectedVersion: deleteTarget.version,
        }),
      ),
      () => setDeleteTarget(null),
    );
  };

  return (
    <div className="space-y-5">
      <PageHeaderBanner title="All Departments" />
      <ListFilterBar
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search by department name, code, category, or head office..."
        statusValue={statusFilter}
        onStatusChange={setStatusFilter}
        statusOptions={statusOptions}
        filters={[
          {
            id: "department-category-filter",
            label: "Filter by category",
            value: categoryFilter,
            onChange: setCategoryFilter,
            options: categoryOptions,
          },
          {
            id: "department-scope-filter",
            label: "Filter by scope",
            value: scopeFilter,
            onChange: setScopeFilter,
            options: scopeOptions,
          },
        ]}
        totalCount={rows.length}
        filteredCount={filteredRows.length}
        onReset={handleResetFilters}
      />
      <DataTable
        title="Departments"
        columns={COLUMNS}
        data={filteredRows}
        actions={actions}
        loading={isListingDepartments}
        headerActions={[
          {
            label: "Add Department",
            icon: Plus,
            variant: "primary",
            onClick: () => navigate(ROUTES.DEPARTMENTS.CREATE),
          },
        ]}
        empty={{
          icon: Building2,
          title: hasActiveFilters
            ? "No matching departments"
            : "No departments yet",
          description: hasActiveFilters
            ? "Try adjusting your search or clearing the active filters."
            : "Departments you create will show up here.",
        }}
      />

      <ModalAction
        id="department-status-confirmation"
        isOpen={!!statusConfirmation}
        onClose={handleCloseStatusConfirmation}
        onSubmit={handleConfirmStatusChange}
        title={
          statusConfirmation?.nextStatus === "ACTIVE"
            ? statusConfirmation?.department?.status === "INACTIVE"
              ? "Reactivate Department"
              : "Activate Department"
            : "Deactivate Department"
        }
        submitText={
          statusConfirmation?.nextStatus === "ACTIVE"
            ? "Activate Department"
            : "Archive Department"
        }
        desc="Are you sure you want to change this department's status?"
        theme={
          statusConfirmation?.nextStatus === "ACTIVE" ? "success" : "warning"
        }
        loadingText="Updating Status..."
        loading={isUpdatingDepartmentStatus}
        submitDisabled={!statusConfirmation}
        cancelText="Cancel"
      >
        <div className="rounded-xl border border-border bg-muted/30 p-4">
          <p className="text-sm font-semibold text-foreground">
            {statusConfirmation?.department?.name}
          </p>

          <p className="mt-0.5 text-xs text-muted-foreground">
            {statusConfirmation?.department?.code}
          </p>
        </div>

        <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
          {statusConfirmation?.nextStatus === "ACTIVE"
            ? statusConfirmation?.department?.status === "INACTIVE"
              ? "This department will be reactivated and become available for operations again."
              : "This department will be activated and become available for use."
            : "This department will be deactivated and temporarily unavailable for active operations."}
        </p>
      </ModalAction>

      <ModalAction
        id="delete-department-confirmation"
        isOpen={Boolean(deleteTarget)}
        onClose={() => !isUpdatingDepartmentStatus && setDeleteTarget(null)}
        onSubmit={handleConfirmDelete}
        title="Archive Department"
        submitText="Archive Department"
        desc="Are you sure you want to archive this department?"
        icon={Trash2}
        theme="danger"
        loadingText="Archiving..."
        loading={isUpdatingDepartmentStatus}
        submitDisabled={!deleteTarget}
        cancelText="Cancel"
      >
        <div className="rounded-xl border border-border bg-muted/30 p-4">
          <p className="text-sm font-semibold text-foreground">
            {deleteTarget?.name}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {deleteTarget?.code}
          </p>
        </div>
      </ModalAction>
    </div>
  );
};

export default AllDepartmentsPage;
