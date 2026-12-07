import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Pencil, Plus, Users } from "lucide-react";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import ListFilterBar from "@components/ui/ListFilterBar";
import DataTable from "@components/ui/DataTable";
import StatusBadge from "@components/ui/StatusBadge";
import Alert from "@components/ui/Alert";
import {
  createLabourContractor,
  listLabourContractors,
  updateLabourContractor,
} from "@store/slices/labour.slice";
import { formatText } from "@utils/text.utils";
import { handleResponse } from "@utils/async.utils";
import { useLabourAccess } from "../labourAccess";
import ContractorModal from "../components/ContractorModal";

const TYPE_FILTER_OPTIONS = [
  { value: "ALL", label: "All Types" },
  { value: "CONTRACTOR", label: "Contractor" },
  { value: "SUBCONTRACTOR", label: "Subcontractor" },
];

export default function ContractorsListPage() {
  const dispatch = useDispatch();
  const { canManageContractors } = useLabourAccess();
  const {
    contractors,
    isListingContractors,
    isCreatingContractor,
    isUpdatingContractor,
  } = useSelector((state) => state.labour);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [modalState, setModalState] = useState({ open: false, contractor: null });

  const loadContractors = useCallback(() => {
    dispatch(listLabourContractors({ limit: 100 }));
  }, [dispatch]);

  useEffect(() => {
    loadContractors();
  }, [loadContractors]);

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

  const contractorById = useMemo(() => {
    const map = new Map();
    for (const c of contractors) {
      if (c?.id) map.set(c.id, c);
    }
    return map;
  }, [contractors]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return contractors.filter((c) => {
      if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
      if (typeFilter !== "ALL" && c.type !== typeFilter) return false;
      if (!q) return true;
      const hay = [
        c.code,
        c.name,
        c.workOrderRef,
        c.contactName,
        c.contactPhone,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [contractors, searchTerm, statusFilter, typeFilter]);

  const hasActiveFilters =
    Boolean(searchTerm.trim()) ||
    statusFilter !== "ALL" ||
    typeFilter !== "ALL";

  const handleResetFilters = useCallback(() => {
    setSearchTerm("");
    setStatusFilter("ALL");
    setTypeFilter("ALL");
  }, []);

  const handleSubmit = async (values) => {
    if (modalState.contractor?.id) {
      await handleResponse(
        dispatch(
          updateLabourContractor({ id: modalState.contractor.id, values }),
        ),
        () => {
          setModalState({ open: false, contractor: null });
          loadContractors();
        },
      );
    } else {
      await handleResponse(dispatch(createLabourContractor(values)), () => {
        setModalState({ open: false, contractor: null });
        loadContractors();
      });
    }
  };

  const columns = useMemo(
    () => [
      {
        key: "name",
        header: "Contractor",
        render: (c) => (
          <div className="leading-tight">
            <div className="text-[13.5px] font-semibold text-slate-800 dark:text-slate-100">
              {c.name}
            </div>
            <div className="mt-0.5 font-mono text-[12px] text-slate-400 dark:text-slate-500">
              {c.code}
            </div>
          </div>
        ),
      },
      {
        key: "type",
        header: "Type",
        render: (c) => {
          const parent = c.parentContractorId
            ? contractorById.get(c.parentContractorId)
            : null;
          return (
            <div className="leading-tight">
              <StatusBadge
                label={formatText(c.type)}
                tone={c.type === "CONTRACTOR" ? "indigo" : "slate"}
                size="xs"
              />
              {parent && (
                <div className="mt-1 text-[11.5px] text-slate-400 dark:text-slate-500">
                  Parent: {parent.name}
                </div>
              )}
            </div>
          );
        },
      },
      {
        key: "workOrderRef",
        header: "Work Order",
        render: (c) => c.workOrderRef || "—",
      },
      {
        key: "contact",
        header: "Contact",
        render: (c) =>
          c.contactName || c.contactPhone ? (
            <div className="leading-tight text-xs">
              <div className="text-slate-700 dark:text-slate-200">
                {c.contactName || "—"}
              </div>
              {c.contactPhone && (
                <div className="mt-0.5 text-slate-400 dark:text-slate-500">
                  {c.contactPhone}
                </div>
              )}
            </div>
          ) : (
            "—"
          ),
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
    [contractorById],
  );

  const actions = useMemo(
    () =>
      canManageContractors
        ? [
            {
              label: "Edit",
              icon: Pencil,
              onClick: (row) => setModalState({ open: true, contractor: row }),
            },
          ]
        : undefined,
    [canManageContractors],
  );

  return (
    <div className="space-y-5">
      <PageHeaderBanner
        title="Labour Contractors"
        description="Company-wide contractor and subcontractor registry for labour onboarding."
      />

      {!canManageContractors && (
        <Alert
          type="info"
          variant="flat"
          size="sm"
          description="Read-only contractor registry view. Creating or editing contractors requires Company / HO Admin access."
        />
      )}

      <ListFilterBar
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search by code, name, work order ref, or contact..."
        statusValue={statusFilter}
        onStatusChange={setStatusFilter}
        statusOptions={statusOptions}
        filters={[
          {
            id: "contractor-type-filter",
            label: "Filter by type",
            value: typeFilter,
            onChange: setTypeFilter,
            options: TYPE_FILTER_OPTIONS,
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
        loading={isListingContractors}
        headerActions={
          canManageContractors
            ? [
                {
                  label: "Add Contractor",
                  icon: Plus,
                  variant: "primary",
                  onClick: () => setModalState({ open: true, contractor: null }),
                },
              ]
            : []
        }
        empty={{
          icon: Users,
          title: hasActiveFilters
            ? "No matching contractors"
            : "No contractors yet",
          description: hasActiveFilters
            ? "Try adjusting your search or clearing active filters."
            : "Add a contractor or subcontractor before linking contractor labour.",
        }}
      />

      {canManageContractors && (
        <ContractorModal
          isOpen={modalState.open}
          onClose={() => setModalState({ open: false, contractor: null })}
          contractor={modalState.contractor}
          contractors={contractors}
          loading={isCreatingContractor || isUpdatingContractor}
          onSubmit={handleSubmit}
        />
      )}
    </div>
  );
}
