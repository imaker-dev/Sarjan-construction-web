import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  IconChevronDown,
  IconChevronUp,
  IconDeviceFloppy,
  IconHistory,
  IconInfoCircle,
  IconRotateClockwise,
  IconShieldCheck,
} from "@tabler/icons-react";
import RefreshButton from "@components/ui/RefreshButton";
import StatusBadge from "@components/ui/StatusBadge";
import {
  getSelfApprovalPolicy,
  getSelfApprovalPolicyVersions,
  updateSelfApprovalPolicy,
} from "@store/slices/company.slice";
import { formatDate } from "@utils/date.utils";

const ACTOR_TYPES = [
  { key: "PI", label: "PI", title: "Project Incharge" },
  { key: "PD", label: "PD", title: "Project Director" },
  { key: "ADMIN", label: "Admin", title: "Company Owner / HO Admin" },
];

export default function SelfApprovalPolicyPanel({ mode = "policy" }) {
  const dispatch = useDispatch();
  const {
    selfApprovalPolicy,
    selfApprovalVersions,
    isLoadingSelfApprovalPolicy,
    isUpdatingSelfApprovalPolicy,
    isLoadingSelfApprovalVersions,
  } = useSelector((state) => state.company);

  // Track only explicit user edits keyed by `${action}:${actorType}` -> boolean
  const [draftChanges, setDraftChanges] = useState({});
  const [note, setNote] = useState("");
  const [expandedAction, setExpandedAction] = useState(null);

  useEffect(() => {
    if (mode === "policy") {
      dispatch(getSelfApprovalPolicy());
    } else {
      dispatch(getSelfApprovalPolicyVersions({ limit: 25 }));
    }
  }, [dispatch, mode]);

  const actions = useMemo(
    () => (Array.isArray(selfApprovalPolicy?.actions) ? selfApprovalPolicy.actions : []),
    [selfApprovalPolicy]
  );

  const pendingDeltaList = useMemo(() => {
    const deltas = [];
    for (const entry of actions) {
      for (const actor of ACTOR_TYPES) {
        const key = `${entry.action}:${actor.key}`;
        if (Object.prototype.hasOwnProperty.call(draftChanges, key)) {
          const original = Boolean(entry.grants?.[actor.key]);
          const next = Boolean(draftChanges[key]);
          if (next !== original) {
            deltas.push({ action: entry.action, actorType: actor.key, enabled: next });
          }
        }
      }
    }
    return deltas;
  }, [actions, draftChanges]);

  const isEnabled = (entry, actorKey) => {
    const key = `${entry.action}:${actorKey}`;
    if (Object.prototype.hasOwnProperty.call(draftChanges, key)) {
      return Boolean(draftChanges[key]);
    }
    return Boolean(entry.grants?.[actorKey]);
  };

  const handleToggle = (entry, actorKey) => {
    const key = `${entry.action}:${actorKey}`;
    const current = isEnabled(entry, actorKey);
    const original = Boolean(entry.grants?.[actorKey]);
    setDraftChanges((prev) => {
      const next = { ...prev };
      if (!current === original) {
        delete next[key];
      } else {
        next[key] = !current;
      }
      return next;
    });
  };

  const handleDiscard = () => {
    setDraftChanges({});
    setNote("");
  };

  const handleSave = async () => {
    if (pendingDeltaList.length === 0) return;
    try {
      await dispatch(
        updateSelfApprovalPolicy({
          expectedVersion: selfApprovalPolicy?.version ?? 0,
          changes: pendingDeltaList,
          ...(note.trim() ? { note: note.trim() } : {}),
        })
      ).unwrap();
      setDraftChanges({});
      setNote("");
      dispatch(getSelfApprovalPolicy());
    } catch (err) {
      const code = err?.error?.code || err?.code || err?.response?.data?.error?.code;
      if (code === "POLICY_VERSION_CONFLICT") {
        setDraftChanges({});
        dispatch(getSelfApprovalPolicy());
      }
    }
  };

  if (mode === "history") {
    return (
      <div className="rounded-xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-700/60">
          <div className="flex items-center gap-2.5">
            <IconHistory size={20} className="text-primary-500" />
            <div>
              <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                Self-Approval Policy History
              </h3>
              <p className="text-[12.5px] text-slate-400 dark:text-slate-500">
                Audited version log of every policy change across the company.
              </p>
            </div>
          </div>
          <RefreshButton
            onClick={() => dispatch(getSelfApprovalPolicyVersions({ limit: 25 }))}
            loading={isLoadingSelfApprovalVersions}
            label="Refresh"
          />
        </div>

        {isLoadingSelfApprovalVersions && selfApprovalVersions.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            Loading policy history...
          </div>
        ) : selfApprovalVersions.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No policy changes recorded yet (all actions default to OFF).
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-700/60">
            {selfApprovalVersions.map((ver) => {
              const changes = Array.isArray(ver.changes) ? ver.changes : [];
              return (
                <div key={ver.version} className="space-y-2 px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <StatusBadge label={`v${ver.version}`} tone="indigo" size="xs" />
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        {ver.createdAt ? formatDate(ver.createdAt) : "—"}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-400">
                      By: {ver.changedByPrincipalId || "—"}
                    </span>
                  </div>
                  {ver.note && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {ver.note}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    {changes.map((c, idx) => (
                      <span
                        key={`${ver.version}-${c.action}-${c.actorType}-${idx}`}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                          c.enabled
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                            : "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300"
                        }`}
                      >
                        <code className="font-mono text-[10px]">{c.action}</code>
                        <span>• {c.actorType}</span>
                        <span className="font-semibold">{c.enabled ? "ON" : "OFF"}</span>
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {selfApprovalPolicy?.openTasksRule && (
        <div className="flex items-start gap-2.5 rounded-xl border border-primary-100 bg-primary-50/60 px-4 py-3 text-xs text-primary-900 dark:border-primary-500/25 dark:bg-primary-500/10 dark:text-primary-200">
          <IconInfoCircle size={16} className="mt-0.5 shrink-0 text-primary-500" />
          <p className="leading-relaxed">{selfApprovalPolicy.openTasksRule}</p>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
        {/* Header Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-700/60">
          <div className="flex items-center gap-2.5">
            <IconShieldCheck size={20} className="text-primary-500" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                  Self-Approval Policy Matrix
                </h3>
                <StatusBadge
                  label={`v${selfApprovalPolicy?.version ?? 0}`}
                  tone="slate"
                  size="xs"
                />
                {pendingDeltaList.length > 0 && (
                  <StatusBadge
                    label={`${pendingDeltaList.length} unsaved`}
                    tone="amber"
                    size="xs"
                  />
                )}
              </div>
              <p className="text-[12.5px] text-slate-400 dark:text-slate-500">
                Every action defaults OFF. Updating requires an active Company Owner or HO Admin role.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <RefreshButton
              onClick={() => {
                setDraftChanges({});
                dispatch(getSelfApprovalPolicy());
              }}
              loading={isLoadingSelfApprovalPolicy}
              label="Refresh"
            />
            {pendingDeltaList.length > 0 && (
              <button
                type="button"
                onClick={handleDiscard}
                disabled={isUpdatingSelfApprovalPolicy}
                className="btn btn-outline btn-xs inline-flex items-center gap-1"
              >
                <IconRotateClockwise size={13} />
                <span>Discard</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSave}
              disabled={
                pendingDeltaList.length === 0 ||
                isUpdatingSelfApprovalPolicy ||
                isLoadingSelfApprovalPolicy
              }
              className="btn btn-primary btn-xs inline-flex items-center gap-1.5"
            >
              <IconDeviceFloppy size={14} />
              <span>
                {isUpdatingSelfApprovalPolicy ? "Saving..." : "Save Changes"}
              </span>
            </button>
          </div>
        </div>

        {/* Optional Change Note Bar (shown when edits are staged) */}
        {pendingDeltaList.length > 0 && (
          <div className="border-b border-amber-100 bg-amber-50/50 px-5 py-3 dark:border-amber-500/20 dark:bg-amber-500/10">
            <label
              htmlFor="self-approval-note"
              className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300"
            >
              Change Note (Optional, max 500 chars)
            </label>
            <input
              id="self-approval-note"
              type="text"
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Explain why these self-approval grants are being updated..."
              className="h-9 w-full rounded-lg border border-amber-200 bg-white px-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20 dark:border-amber-500/30 dark:bg-slate-900/50 dark:text-slate-100"
            />
          </div>
        )}

        {/* Matrix */}
        {isLoadingSelfApprovalPolicy && actions.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            Loading self-approval policy...
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-700/60">
            {/* Column Headers (desktop) */}
            <div className="hidden grid-cols-[minmax(0,1fr)_80px_80px_80px_40px] items-center gap-3 bg-slate-50/70 px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-800/40 dark:text-slate-400 md:grid">
              <span>Approval Action</span>
              {ACTOR_TYPES.map((t) => (
                <span key={t.key} className="text-center" title={t.title}>
                  {t.label}
                </span>
              ))}
              <span className="sr-only">Details</span>
            </div>

            {actions.map((entry) => {
              const isOpen = expandedAction === entry.action;
              const req = entry.requiredAuthority || {};
              return (
                <div key={entry.action} className="px-5 py-3.5">
                  <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-[minmax(0,1fr)_80px_80px_80px_40px]">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                          {entry.label}
                        </span>
                        <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10.5px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                          {entry.action}
                        </code>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {entry.description}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 md:contents">
                      {ACTOR_TYPES.map((actor) => {
                        const checked = isEnabled(entry, actor.key);
                        const dirty = Object.prototype.hasOwnProperty.call(
                          draftChanges,
                          `${entry.action}:${actor.key}`
                        );
                        return (
                          <div
                            key={actor.key}
                            className="flex items-center gap-2 md:justify-center"
                          >
                            <span className="text-[11px] font-medium text-slate-500 md:hidden">
                              {actor.label}
                            </span>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={checked}
                              aria-label={`${entry.label} for ${actor.title}`}
                              title={`${actor.title}: ${checked ? "ON" : "OFF"}${dirty ? " (unsaved)" : ""}`}
                              onClick={() => handleToggle(entry, actor.key)}
                              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                                checked ? "bg-emerald-500" : "bg-slate-200 dark:bg-slate-700"
                              } ${dirty ? "ring-2 ring-amber-400 ring-offset-1 dark:ring-offset-[#1C2536]" : ""}`}
                            >
                              <span
                                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                                  checked ? "translate-x-5" : "translate-x-0"
                                }`}
                              />
                            </button>
                          </div>
                        );
                      })}

                      <div className="ml-auto md:ml-0 md:flex md:justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedAction((prev) =>
                              prev === entry.action ? null : entry.action
                            )
                          }
                          aria-expanded={isOpen}
                          aria-label={`Required authority details for ${entry.label}`}
                          title="View required authority & preserved checks"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-700 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                        >
                          {isOpen ? <IconChevronUp size={15} /> : <IconChevronDown size={15} />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="mt-3 grid grid-cols-1 gap-3 rounded-xl border border-slate-200/70 bg-slate-50/70 p-4 text-xs dark:border-slate-700/60 dark:bg-slate-800/30 md:grid-cols-2">
                      <div>
                        <p className="font-semibold text-slate-700 dark:text-slate-200">
                          Creator Identity Governed
                        </p>
                        <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                          {entry.creatorIdentity || "—"}
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold text-slate-700 dark:text-slate-200">
                          Scope Rule (Still Required)
                        </p>
                        <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                          {req.scopeRule || "—"}
                        </p>
                      </div>
                      {Array.isArray(req.apiPermissions) && req.apiPermissions.length > 0 && (
                        <div>
                          <p className="font-semibold text-slate-700 dark:text-slate-200">
                            API Permissions Required
                          </p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {req.apiPermissions.map((p) => (
                              <code
                                key={p}
                                className="rounded bg-white px-1.5 py-0.5 font-mono text-[10.5px] text-slate-600 border border-slate-200/70 dark:bg-slate-900/50 dark:text-slate-300 dark:border-slate-700"
                              >
                                {p}
                              </code>
                            ))}
                          </div>
                        </div>
                      )}
                      {Array.isArray(req.operations) && req.operations.length > 0 && (
                        <div>
                          <p className="font-semibold text-slate-700 dark:text-slate-200">
                            Operations Required
                          </p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {req.operations.map((op) => (
                              <code
                                key={op}
                                className="rounded bg-white px-1.5 py-0.5 font-mono text-[10.5px] text-slate-600 border border-slate-200/70 dark:bg-slate-900/50 dark:text-slate-300 dark:border-slate-700"
                              >
                                {op}
                              </code>
                            ))}
                          </div>
                        </div>
                      )}
                      {Array.isArray(req.preservedChecks) && req.preservedChecks.length > 0 && (
                        <div className="md:col-span-2">
                          <p className="font-semibold text-slate-700 dark:text-slate-200">
                            Preserved Controls (Never Bypassed)
                          </p>
                          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-600 dark:text-slate-400">
                            {req.preservedChecks.map((check) => (
                              <li key={check}>{check}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
