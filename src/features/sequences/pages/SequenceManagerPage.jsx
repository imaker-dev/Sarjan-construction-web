import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Edit, Hash } from "lucide-react";
import DataTable from "@components/ui/DataTable";
import ListFilterBar from "@components/ui/ListFilterBar";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import RefreshButton from "@components/ui/RefreshButton";
import StatusBadge from "@components/ui/StatusBadge";
import { listSequences, updateSequence } from "@store/slices/sequence.slice";
import { handleResponse } from "@utils/async.utils";
import { formatText } from "@utils/text.utils";
import EditSequenceModal from "../components/EditSequenceModal";

const ENTITY_LABELS = {
  HEAD_OFFICE: "Head Office",
  PROJECT: "Project",
  SITE: "Site",
  DEPARTMENT: "Department",
  EMPLOYEE: "Employee",
  CONTRACTOR: "Contractor",
  SUBCONTRACTOR: "Subcontractor",
  LABOUR: "Labour Worker & ID Card",
  CASH_VOUCHER: "Wallet Cash Voucher",
  PROJECT_BUDGET: "Project Budget",
  LEAVE_TYPE: "Leave Type",
  HOLIDAY_CALENDAR: "Holiday Calendar",
  SAFETY_HAZARD: "Safety Hazard",
  SAFETY_INCIDENT: "Safety Incident",
};

const RESET_TONE = {
  NEVER: "slate",
  YEARLY: "indigo",
  MONTHLY: "amber",
};

export default function SequenceManagerPage() {
  const dispatch = useDispatch();
  const { sequences, isListingSequences, isUpdatingSequence } = useSelector(
    (state) => state.sequence,
  );

  const [searchTerm, setSearchTerm] = useState("");
  const [resetFilter, setResetFilter] = useState("ALL");
  const [editTarget, setEditTarget] = useState(null);

  const fetchSequences = useCallback(() => {
    dispatch(listSequences());
  }, [dispatch]);

  useEffect(() => {
    fetchSequences();
  }, [fetchSequences]);

  const resetOptions = useMemo(() => {
    const counts = new Map();
    for (const s of sequences) {
      counts.set(s.resetPolicy, (counts.get(s.resetPolicy) || 0) + 1);
    }
    return [
      { value: "ALL", label: "All", count: sequences.length },
      { value: "NEVER", label: "Never Reset", count: counts.get("NEVER") || 0 },
      { value: "YEARLY", label: "Yearly", count: counts.get("YEARLY") || 0 },
      { value: "MONTHLY", label: "Monthly", count: counts.get("MONTHLY") || 0 },
    ];
  }, [sequences]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return sequences.filter((s) => {
      if (resetFilter !== "ALL" && s.resetPolicy !== resetFilter) return false;
      if (!q) return true;
      const label = ENTITY_LABELS[s.entityKey] || s.entityKey;
      return [label, s.entityKey, s.prefix, s.nextPreview, s.tokenPattern]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [sequences, searchTerm, resetFilter]);

  const handleSaveSequence = async (values) => {
    if (!editTarget?.entityKey) return;
    await handleResponse(
      dispatch(updateSequence({ entityKey: editTarget.entityKey, values })),
      () => {
        setEditTarget(null);
        fetchSequences();
      },
    );
  };

  const columns = useMemo(
    () => [
      {
        key: "entityKey",
        header: "Entity",
        render: (s) => (
          <div className="leading-tight">
            <div className="text-[13.5px] font-semibold text-slate-800 dark:text-slate-100">
              {ENTITY_LABELS[s.entityKey] || formatText(s.entityKey)}
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-slate-400 dark:text-slate-500">
              {s.entityKey}
            </div>
          </div>
        ),
      },
      {
        key: "nextPreview",
        header: "Next Preview",
        render: (s) => (
          <span className="inline-flex rounded-lg bg-indigo-50 px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
            {s.nextPreview || "—"}
          </span>
        ),
      },
      {
        key: "format",
        header: "Prefix & Padding",
        render: (s) => (
          <div className="text-xs">
            <div className="font-mono font-medium text-slate-700 dark:text-slate-200">
              {s.prefix}
              {s.separator ?? "-"}
              <span className="text-slate-400">
                ({s.padding} digits)
              </span>
            </div>
            {s.tokenPattern && (
              <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                Tokens: {s.tokenPattern}
              </div>
            )}
          </div>
        ),
      },
      {
        key: "nextNumber",
        header: "Next #",
        render: (s) => (
          <span className="font-mono text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200">
            {s.nextNumber ?? 1}
          </span>
        ),
      },
      {
        key: "resetPolicy",
        header: "Reset",
        render: (s) => (
          <StatusBadge
            label={formatText(s.resetPolicy || "NEVER")}
            tone={RESET_TONE[s.resetPolicy] || "slate"}
            size="xs"
          />
        ),
      },
      {
        key: "allowManualOverride",
        header: "Manual Override",
        render: (s) => (
          <StatusBadge
            label={s.allowManualOverride ? "Allowed" : "Auto Only"}
            tone={s.allowManualOverride ? "emerald" : "slate"}
            size="xs"
          />
        ),
      },
      {
        key: "isActive",
        header: "Status",
        render: (s) => (
          <StatusBadge
            label={s.isActive === false ? "Inactive" : "Active"}
            tone={s.isActive === false ? "rose" : "emerald"}
            size="xs"
          />
        ),
      },
      {
        key: "_edit",
        header: "Actions",
        render: (s) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setEditTarget({
                ...s,
                label: ENTITY_LABELS[s.entityKey] || formatText(s.entityKey),
              });
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Edit className="h-3.5 w-3.5" />
            Edit
          </button>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-5 pb-10">
      <PageHeaderBanner
        title="Code Sequence Manager"
        description="Customize auto-generated prefixes, padding, date/scope tokens, reset policies, and manual override permissions."
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <ListFilterBar
            searchValue={searchTerm}
            onSearchChange={setSearchTerm}
            searchPlaceholder="Search entity, prefix, token, or preview..."
            statusValue={resetFilter}
            onStatusChange={setResetFilter}
            statusOptions={resetOptions}
            totalCount={sequences.length}
            filteredCount={filteredRows.length}
            onReset={() => {
              setSearchTerm("");
              setResetFilter("ALL");
            }}
          />
        </div>
        <RefreshButton
          onClick={fetchSequences}
          loading={isListingSequences}
        />
      </div>

      <DataTable
        title="Predefined Entity Sequences"
        columns={columns}
        data={filteredRows}
        loading={isListingSequences && sequences.length === 0}
        empty={{
          icon: Hash,
          title: "No sequences found",
          description: "No code sequences matched your filter.",
        }}
      />

      <EditSequenceModal
        isOpen={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        sequence={editTarget}
        loading={isUpdatingSequence}
        onSubmit={handleSaveSequence}
      />
    </div>
  );
}
