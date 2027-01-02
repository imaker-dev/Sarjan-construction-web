import { useCallback, useMemo, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  History,
  UserCheck,
  UserMinus,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import Avatar from "@components/ui/Avatar";
import ModalBasic from "@components/ui/ModalBasic";
import StatusBadge from "@components/ui/StatusBadge";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import tvtApi from "@store/api/tvt.api";
import { formatDate } from "@utils/date.utils";
import { extractApiError } from "@utils/error.handlers";
import { formatText } from "@utils/text.utils";

const STATE_META = {
  ASSIGNED: { label: "Assigned", tone: "emerald" },
  NEEDS_ATTENTION: { label: "Needs Attention", tone: "rose" },
  UNASSIGNED: { label: "Unassigned", tone: "amber" },
};

function formatEligibilityError(err) {
  const details = err?.response?.data?.error?.details;
  if (Array.isArray(details?.reasons) && details.reasons.length > 0) {
    return `Employee ineligible: ${details.reasons.map((r) => formatText(String(r).replace(":", " — "))).join(", ")}`;
  }
  return extractApiError(err, "Failed to update session assignment");
}

export default function TvtSessionAssignmentCard({
  session,
  siteMembers = [],
  canManage = false,
  onUpdated,
}) {
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [ledger, setLedger] = useState([]);
  const [loadingLedger, setLoadingLedger] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [mode, setMode] = useState("assign"); // assign | clear
  const [employeeId, setEmployeeId] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const sessionId = session?.id;
  const currentAssigneeId = session?.assignedToEmployeeId || null;
  const isEditable =
    canManage &&
    (session?.status === "SCHEDULED" || session?.status === "OPEN");

  const memberById = useMemo(() => {
    const map = new Map();
    for (const m of siteMembers) {
      const emp = m?.employee || m;
      if (emp?.id) map.set(emp.id, emp);
    }
    return map;
  }, [siteMembers]);

  const employeeOptions = useMemo(() => {
    const opts = [];
    const seen = new Set();
    for (const m of siteMembers) {
      const emp = m?.employee || m;
      if (!emp?.id || seen.has(emp.id)) continue;
      if (emp.status && emp.status !== "ACTIVE") continue;
      seen.add(emp.id);
      const label = [
        emp.displayName || emp.name || emp.id,
        emp.employeeCode ? `(${emp.employeeCode})` : null,
        emp.designation ? `— ${emp.designation}` : null,
      ]
        .filter(Boolean)
        .join(" ");
      opts.push({ value: emp.id, label });
    }
    return opts;
  }, [siteMembers]);

  const currentAssignee = currentAssigneeId
    ? memberById.get(currentAssigneeId) || null
    : null;
  const assignmentState = !currentAssigneeId
    ? "UNASSIGNED"
    : session?.assignmentState === "NEEDS_ATTENTION"
      ? "NEEDS_ATTENTION"
      : "ASSIGNED";
  const stateMeta = STATE_META[assignmentState];

  const loadLedger = useCallback(async () => {
    if (!sessionId) return;
    setLoadingLedger(true);
    try {
      const res = await tvtApi.listSessionAssignmentsApi(sessionId);
      const payload = res?.data?.data ?? res?.data;
      setLedger(Array.isArray(payload) ? payload : []);
    } catch {
      setLedger([]);
    } finally {
      setLoadingLedger(false);
    }
  }, [sessionId]);

  const handleToggleLedger = () => {
    setLedgerOpen((prev) => {
      const next = !prev;
      if (next) loadLedger();
      return next;
    });
  };

  const openAssignModal = () => {
    setMode("assign");
    setEmployeeId(currentAssigneeId || "");
    setReason("");
    setModalOpen(true);
  };

  const openClearModal = () => {
    setMode("clear");
    setEmployeeId("");
    setReason("");
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!sessionId) return;

    const trimmedReason = reason.trim();
    const needsReason = mode === "clear" || Boolean(currentAssigneeId);
    if (needsReason && !trimmedReason) {
      toast.error("Please provide a reason for this assignment change.");
      return;
    }
    if (mode === "assign" && !employeeId) {
      toast.error("Please select a Safety-department employee.");
      return;
    }

    setSaving(true);
    try {
      await tvtApi.assignSessionApi({
        id: sessionId,
        values: {
          employeeId: mode === "clear" ? null : employeeId,
          ...(trimmedReason ? { reason: trimmedReason } : {}),
          expectedVersion: session?.version ?? 0,
        },
      });
      toast.success(
        mode === "clear"
          ? "Session responsibility cleared."
          : currentAssigneeId
            ? "Session reassigned successfully."
            : "Responsible employee assigned.",
      );
      setModalOpen(false);
      onUpdated?.();
      if (ledgerOpen) loadLedger();
    } catch (err) {
      toast.error(formatEligibilityError(err));
    } finally {
      setSaving(false);
    }
  };

  const resolveName = (id) => {
    if (!id) return "Unassigned";
    const emp = memberById.get(id);
    if (!emp) return `Employee ${String(id).slice(0, 6)}`;
    return emp.employeeCode
      ? `${emp.displayName || emp.name} (${emp.employeeCode})`
      : emp.displayName || emp.name;
  };

  return (
    <>
      <section className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {currentAssigneeId ? (
              <Avatar
                src={currentAssignee?.photoUrl}
                name={currentAssignee?.displayName || "Assigned"}
                size={40}
              />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <AlertTriangle size={18} />
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Responsible Employee
                </span>
                <StatusBadge
                  label={stateMeta.label}
                  tone={stateMeta.tone}
                  size="xs"
                />
              </div>
              <p className="mt-0.5 truncate text-sm font-semibold text-slate-800 dark:text-white">
                {currentAssigneeId
                  ? resolveName(currentAssigneeId)
                  : "Not assigned yet"}
              </p>
              {session?.assignedAt && (
                <p className="text-[11px] text-slate-400">
                  Assigned {formatDate(session.assignedAt, "shortTime")}
                </p>
              )}
              {assignmentState === "NEEDS_ATTENTION" && (
                <p className="mt-0.5 text-[11px] text-rose-500 dark:text-rose-400">
                  Assignee is no longer eligible — reassign to restore actions.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isEditable && (
              <>
                <button
                  type="button"
                  onClick={openAssignModal}
                  className="btn btn-primary btn-xs inline-flex items-center gap-1"
                >
                  {currentAssigneeId ? (
                    <>
                      <UserCheck size={13} />
                      Reassign
                    </>
                  ) : (
                    <>
                      <UserPlus size={13} />
                      Assign
                    </>
                  )}
                </button>
                {currentAssigneeId && (
                  <button
                    type="button"
                    onClick={openClearModal}
                    className="btn btn-outline btn-xs inline-flex items-center gap-1 text-rose-600 dark:text-rose-400"
                  >
                    <UserMinus size={13} />
                    Clear
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={handleToggleLedger}
              className="btn btn-outline btn-xs inline-flex items-center gap-1"
            >
              <History size={13} />
              <span>History</span>
              {ledgerOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          </div>
        </div>

        {/* Collapsible Assignment History Ledger */}
        {ledgerOpen && (
          <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-700/60">
            {loadingLedger ? (
              <p className="text-xs text-slate-400">
                Loading assignment history...
              </p>
            ) : ledger.length === 0 ? (
              <p className="text-xs text-slate-400">
                No assignment changes recorded for this session.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {ledger.map((row) => (
                  <li
                    key={row.id}
                    className="flex flex-wrap items-start justify-between gap-2 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge
                          label={formatText(row.action || "ASSIGNED")}
                          tone={
                            row.action === "UNASSIGNED"
                              ? "amber"
                              : row.action === "REASSIGNED"
                                ? "indigo"
                                : "emerald"
                          }
                          size="xs"
                        />
                        <span className="text-slate-600 dark:text-slate-300">
                          {row.fromEmployeeId
                            ? `${resolveName(row.fromEmployeeId)} → `
                            : ""}
                          <span className="font-medium text-slate-800 dark:text-slate-100">
                            {resolveName(row.toEmployeeId)}
                          </span>
                        </span>
                      </div>
                      {row.reason && (
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          Reason: {row.reason}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 tabular-nums text-[11px] text-slate-400">
                      {row.createdAt
                        ? formatDate(row.createdAt, "shortTime")
                        : "—"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      <ModalBasic
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          mode === "clear"
            ? "Clear Assigned Employee"
            : currentAssigneeId
              ? "Reassign Session Responsibility"
              : "Assign Responsible Employee"
        }
        description={
          mode === "clear"
            ? "This returns the session to Unassigned so any eligible Safety operator can conduct it."
            : "The server validates that the selected employee is active, has a login, belongs to a SAFETY department covering this site, and holds conduct/attendance operations."
        }
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {mode === "assign" && (
            <SelectField
              label="Safety-Department Employee"
              required
              placeholder="Select employee"
              options={employeeOptions}
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
            />
          )}

          <TextareaField
            label={
              mode === "clear" || currentAssigneeId
                ? "Reason"
                : "Reason (Optional)"
            }
            required={mode === "clear" || Boolean(currentAssigneeId)}
            rows={3}
            placeholder={
              mode === "clear"
                ? "e.g. No single assignee available today"
                : "e.g. Ramesh on leave — reassigned to Sara"
            }
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700/60">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={saving}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`btn btn-sm ${
                mode === "clear"
                  ? "bg-rose-600 text-white hover:bg-rose-700"
                  : "btn-primary"
              }`}
            >
              {saving
                ? "Saving..."
                : mode === "clear"
                  ? "Confirm Clear"
                  : currentAssigneeId
                    ? "Confirm Reassign"
                    : "Confirm Assign"}
            </button>
          </div>
        </form>
      </ModalBasic>
    </>
  );
}
