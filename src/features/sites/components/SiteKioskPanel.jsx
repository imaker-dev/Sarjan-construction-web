import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useFormik } from "formik";
import * as Yup from "yup";
import {
  IconLogin,
  IconLogout,
  IconCloudUpload,
  IconSearch,
  IconUsers,
  IconCheck,
  IconAlertTriangle,
  IconX,
  IconNotes,
} from "@tabler/icons-react";
import StatusBadge from "@components/ui/StatusBadge";
import RefreshButton from "@components/ui/RefreshButton";
import ModalBasic from "@components/ui/ModalBasic";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { fetchSiteTeam } from "@store/slices/site.slice";
import {
  batchPunchIn,
  batchPunchOut,
  getAttendanceSessions,
  syncAttendance,
} from "@store/slices/attendance.slice";
import { extractList } from "@utils/api.utils";
import { formatDate, getTodayIsoDate } from "@utils/date.utils";

const DIRECTION_OPTIONS = [
  { label: "Punch In", value: "IN" },
  { label: "Punch Out", value: "OUT" },
];

const ATTENDANCE_FILTERS = [
  { key: "ALL", label: "All" },
  { key: "NOT_IN", label: "Not Punched In" },
  { key: "IN", label: "Punched In" },
  { key: "OUT", label: "Punched Out" },
];

const getInitials = (name = "") => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const getWorkerAttendanceState = (session) => {
  if (!session) return "NOT_IN";
  if (session.punchOutAt || session.status === "COMPLETED") return "OUT";
  return "IN";
};

const createClientSessionId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `kiosk-${Math.random().toString(36).slice(2, 10)}`;

export default function SiteKioskPanel({ site }) {
  const dispatch = useDispatch();
  const siteId = site?.id;
  const { siteTeam: teamItems, isLoadingSiteTeam: isLoadingTeam } = useSelector(
    (state) => state.site
  );
  const {
    attendanceSessions,
    isFetchingSessions,
    isBatchPunchingIn,
    isBatchPunchingOut,
    isSyncingAttendance,
  } = useSelector((state) => state.attendance);

  const [punchMode, setPunchMode] = useState("IN");
  const [selectedIds, setSelectedIds] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [remarks, setRemarks] = useState("Site kiosk roll-call");
  const [batchResult, setBatchResult] = useState(null);
  const [isSyncOpen, setIsSyncOpen] = useState(false);

  const loadData = useCallback(() => {
    if (!siteId) return;
    dispatch(fetchSiteTeam({ siteId, params: { status: "ACTIVE" } }));
    dispatch(
      getAttendanceSessions({
        siteId,
        businessDate: getTodayIsoDate(),
      })
    );
  }, [dispatch, siteId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const sessionsList = useMemo(
    () => extractList(attendanceSessions, "sessions"),
    [attendanceSessions]
  );

  // Map each employeeId to their most relevant today session (prefer active session if multiple)
  const sessionByEmployeeId = useMemo(() => {
    const map = new Map();
    for (const s of sessionsList) {
      const empId = s.employeeId || s.employee?.id;
      if (!empId) continue;
      const existing = map.get(empId);
      if (!existing || (!s.punchOutAt && existing.punchOutAt)) {
        map.set(empId, s);
      }
    }
    return map;
  }, [sessionsList]);

  const enrichedWorkers = useMemo(
    () =>
      teamItems.map((emp) => {
        const session = sessionByEmployeeId.get(emp.id) || null;
        const attendanceState = getWorkerAttendanceState(session);
        return {
          ...emp,
          session,
          attendanceState,
        };
      }),
    [teamItems, sessionByEmployeeId]
  );

  const counts = useMemo(() => {
    const tally = { ALL: enrichedWorkers.length, NOT_IN: 0, IN: 0, OUT: 0 };
    for (const w of enrichedWorkers) {
      tally[w.attendanceState] = (tally[w.attendanceState] || 0) + 1;
    }
    return tally;
  }, [enrichedWorkers]);

  const filteredWorkers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedWorkers.filter((w) => {
      if (statusFilter !== "ALL" && w.attendanceState !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const name = (w.displayName || "").toLowerCase();
      const code = (w.employeeCode || "").toLowerCase();
      const dept = (w.departmentName || w.designation || "").toLowerCase();
      return name.includes(q) || code.includes(q) || dept.includes(q);
    });
  }, [enrichedWorkers, statusFilter, searchQuery]);

  const eligibleIds = useMemo(() => {
    const targetState = punchMode === "IN" ? "NOT_IN" : "IN";
    return filteredWorkers
      .filter((w) => w.attendanceState === targetState)
      .map((w) => w.id);
  }, [filteredWorkers, punchMode]);

  const mismatchCount = useMemo(() => {
    const targetState = punchMode === "IN" ? "NOT_IN" : "IN";
    const byId = new Map(enrichedWorkers.map((w) => [w.id, w.attendanceState]));
    return selectedIds.filter((id) => byId.get(id) !== targetState).length;
  }, [enrichedWorkers, selectedIds, punchMode]);

  const workerOptions = useMemo(
    () =>
      teamItems.map((e) => ({
        label: e.employeeCode
          ? `${e.displayName} (${e.employeeCode})`
          : e.displayName,
        value: e.id,
      })),
    [teamItems]
  );

  const syncFormik = useFormik({
    initialValues: {
      employeeId: "",
      direction: "IN",
      occurredAt: "",
      clientSessionId: "",
    },
    validationSchema: Yup.object({
      employeeId: Yup.string().required("Worker is required"),
      direction: Yup.string()
        .oneOf(["IN", "OUT"])
        .required("Direction is required"),
      occurredAt: Yup.string().required("Timestamp is required"),
      clientSessionId: Yup.string()
        .trim()
        .required("Client session ID is required"),
    }),
    onSubmit: async (values, { resetForm }) => {
      if (!siteId) return;
      try {
        const res = await dispatch(
          syncAttendance({
            siteId,
            employeeId: values.employeeId,
            direction: values.direction,
            occurredAt: new Date(values.occurredAt).toISOString(),
            clientSessionId: values.clientSessionId.trim(),
            latitude: Number(site?.geoLatitude || 23.0225),
            longitude: Number(site?.geoLongitude || 72.5714),
          })
        ).unwrap();
        setBatchResult({
          mode: values.direction,
          succeeded: 1,
          failed: 0,
          raw: res?.data || res,
        });
        resetForm();
        setIsSyncOpen(false);
        loadData();
      } catch {
        // handled in slice
      }
    },
  });

  const handleOpenSyncModal = () => {
    syncFormik.resetForm({
      values: {
        employeeId: "",
        direction: "IN",
        occurredAt: new Date().toISOString().slice(0, 16),
        clientSessionId: createClientSessionId(),
      },
    });
    setIsSyncOpen(true);
  };

  const handleModeChange = (nextMode) => {
    if (nextMode === punchMode) return;
    setPunchMode(nextMode);
    setSelectedIds([]);
  };

  const toggleId = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const visibleSelectedCount = useMemo(
    () => filteredWorkers.filter((w) => selectedIds.includes(w.id)).length,
    [filteredWorkers, selectedIds]
  );

  const allVisibleSelected =
    filteredWorkers.length > 0 && visibleSelectedCount === filteredWorkers.length;

  const toggleAllVisible = () => {
    const visibleIds = filteredWorkers.map((w) => w.id);
    if (allVisibleSelected) {
      const visibleSet = new Set(visibleIds);
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const selectEligible = () => {
    setSelectedIds(eligibleIds);
  };

  const runBatch = async () => {
    if (!siteId || selectedIds.length === 0) return;
    const payload = {
      siteId,
      employeeIds: selectedIds,
      latitude: Number(site?.geoLatitude || 23.0225),
      longitude: Number(site?.geoLongitude || 72.5714),
      ...(remarks.trim() ? { remarks: remarks.trim() } : {}),
    };
    try {
      const res =
        punchMode === "IN"
          ? await dispatch(batchPunchIn(payload)).unwrap()
          : await dispatch(batchPunchOut(payload)).unwrap();
      const data = res?.data || res || {};
      const results = Array.isArray(data.results) ? data.results : [];
      const failedItems = Array.isArray(data.failed)
        ? data.failed
        : results.filter((r) => r.success === false || r.error);
      const succeededCount =
        data.succeeded ??
        (results.length > 0
          ? results.length - failedItems.length
          : selectedIds.length - failedItems.length);

      setBatchResult({
        mode: punchMode,
        succeeded: succeededCount,
        failed: failedItems.length,
        failedItems,
      });
      setSelectedIds([]);
      loadData();
    } catch {
      // handled in slice
    }
  };

  const isSubmitting =
    punchMode === "IN" ? isBatchPunchingIn : isBatchPunchingOut;
  const isRefreshing = isLoadingTeam || isFetchingSessions;

  return (
    <div className="space-y-4">
      {/* Header + Mode Switcher */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
            <IconUsers size={20} />
          </div>
          <div>
            <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
              Bulk Attendance
            </h3>
            <p className="text-[12.5px] text-slate-400 dark:text-slate-500">
              Mark punch in or punch out for workers at{" "}
              <span className="font-medium text-slate-600 dark:text-slate-300">
                {site?.name || "this site"}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Segmented Mode Toggle */}
          <div className="inline-flex rounded-xl border border-slate-200/80 bg-slate-100/80 p-1 dark:border-slate-700/60 dark:bg-slate-800/60">
            <button
              type="button"
              onClick={() => handleModeChange("IN")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                punchMode === "IN"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              }`}
            >
              <IconLogin size={14} />
              <span>Punch In</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeChange("OUT")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                punchMode === "OUT"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              }`}
            >
              <IconLogout size={14} />
              <span>Punch Out</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleOpenSyncModal}
            className="btn btn-outline btn-sm h-9 inline-flex items-center gap-1.5"
          >
            <IconCloudUpload size={15} />
            <span>Offline Sync</span>
          </button>

          <RefreshButton
            onClick={loadData}
            loading={isRefreshing}
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700/60"
          />
        </div>
      </div>

      {/* Filter Pills + Search + Remarks */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {ATTENDANCE_FILTERS.map((f) => {
              const active = statusFilter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setStatusFilter(f.key)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200/70 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-700/70"
                  }`}
                >
                  <span>{f.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-white text-slate-500 dark:bg-slate-700 dark:text-slate-300"
                    }`}
                  >
                    {counts[f.key] ?? 0}
                  </span>
                </button>
              );
            })}
          </div>

          {eligibleIds.length > 0 && (
            <button
              type="button"
              onClick={selectEligible}
              className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-indigo-600 transition-colors hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-500/10"
            >
              {punchMode === "IN"
                ? `Select Not Punched In (${eligibleIds.length})`
                : `Select Punched In (${eligibleIds.length})`}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          <div className="relative">
            <IconSearch
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search worker by name or code..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-primary-500 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/30 dark:border-slate-700/60 dark:bg-slate-800/50 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-800"
            />
          </div>

          <div className="relative">
            <IconNotes
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              id="kioskRemarks"
              name="kioskRemarks"
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Roll-call remarks (optional)..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-primary-500 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/30 dark:border-slate-700/60 dark:bg-slate-800/50 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-800"
            />
          </div>
        </div>
      </div>

      {/* Batch Result Feedback */}
      {batchResult && (
        <div
          className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 text-xs ${
            batchResult.failed > 0
              ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-700/40 dark:bg-amber-500/10 dark:text-amber-300"
              : "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-700/40 dark:bg-emerald-500/10 dark:text-emerald-300"
          }`}
        >
          <div className="flex items-start gap-2.5">
            {batchResult.failed > 0 ? (
              <IconAlertTriangle size={16} className="mt-0.5 shrink-0" />
            ) : (
              <IconCheck size={16} className="mt-0.5 shrink-0" />
            )}
            <div className="space-y-1">
              <p className="font-semibold">
                {batchResult.mode === "OUT" ? "Punch Out" : "Punch In"} completed:{" "}
                <span className="tabular-nums">{batchResult.succeeded}</span>{" "}
                succeeded
                {batchResult.failed > 0 && (
                  <>
                    , <span className="tabular-nums">{batchResult.failed}</span>{" "}
                    failed
                  </>
                )}
                .
              </p>
              {batchResult.failedItems?.length > 0 && (
                <ul className="list-disc pl-4 text-[11px] opacity-90">
                  {batchResult.failedItems.slice(0, 5).map((item, idx) => (
                    <li key={item.employeeId || idx}>
                      {item.displayName || item.employeeId || "Worker"}:{" "}
                      {item.error || item.message || "Failed"}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setBatchResult(null)}
            aria-label="Dismiss result"
            className="rounded p-1 opacity-70 hover:opacity-100"
          >
            <IconX size={14} />
          </button>
        </div>
      )}

      {/* Worker List */}
      <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-500 dark:border-slate-700/60 dark:text-slate-400">
          <label className="inline-flex cursor-pointer items-center gap-2.5">
            <input
              type="checkbox"
              checked={allVisibleSelected}
              onChange={toggleAllVisible}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800"
            />
            <span>
              Select All ({filteredWorkers.length})
            </span>
          </label>
          <span>Today&apos;s Status</span>
        </div>

        {isLoadingTeam && teamItems.length === 0 ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-700/60">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center justify-between px-4 py-3 animate-pulse">
                <div className="flex items-center gap-3">
                  <div className="h-4 w-4 rounded bg-slate-200 dark:bg-slate-700" />
                  <div className="h-9 w-9 rounded-full bg-slate-200 dark:bg-slate-700" />
                  <div className="space-y-1.5">
                    <div className="h-3 w-36 rounded bg-slate-200 dark:bg-slate-700" />
                    <div className="h-2.5 w-24 rounded bg-slate-100 dark:bg-slate-800" />
                  </div>
                </div>
                <div className="h-5 w-24 rounded-full bg-slate-200 dark:bg-slate-700" />
              </div>
            ))}
          </div>
        ) : filteredWorkers.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
            <IconUsers size={28} className="text-slate-300 dark:text-slate-600" />
            <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-200">
              No workers found
            </p>
            <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
              {teamItems.length === 0
                ? "No active workers are assigned to this site yet."
                : "Try clearing your search or switching the status filter."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-700/60">
            {filteredWorkers.map((emp) => {
              const isSelected = selectedIds.includes(emp.id);
              const s = emp.session;
              const state = emp.attendanceState;

              const statusBadgeProps =
                state === "IN"
                  ? {
                      label: s?.punchInAt
                        ? `Punched In · ${formatDate(s.punchInAt, "shortTime")}`
                        : "Punched In",
                      tone: "emerald",
                    }
                  : state === "OUT"
                    ? {
                        label: s?.punchOutAt
                          ? `Punched Out · ${formatDate(s.punchOutAt, "shortTime")}`
                          : "Punched Out",
                        tone: "indigo",
                      }
                    : {
                        label: "Not Punched In",
                        tone: "slate",
                      };

              return (
                <label
                  key={emp.id}
                  className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-3 transition-colors ${
                    isSelected
                      ? "bg-indigo-50/50 dark:bg-indigo-500/10"
                      : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleId(emp.id)}
                      className="h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800"
                    />
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600 dark:bg-slate-700/70 dark:text-slate-200">
                      {getInitials(emp.displayName)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                          {emp.displayName}
                        </span>
                        {(emp.departmentName || emp.designation) && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                            {emp.departmentName || emp.designation}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-400 dark:text-slate-500">
                        {emp.employeeCode || "No code"}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0">
                    <StatusBadge
                      label={statusBadgeProps.label}
                      tone={statusBadgeProps.tone}
                      size="xs"
                    />
                  </div>
                </label>
              );
            })}
          </div>
        )}
        {/* Card Footer Action Bar (always visible, zero layout shift) */}
        <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700/60 dark:bg-slate-800/30">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-white tabular-nums">
              <IconUsers size={15} className="text-indigo-500" />
              {selectedIds.length}{" "}
              {selectedIds.length === 1 ? "Worker" : "Workers"} Selected
            </span>
            <span className="text-slate-400">·</span>
            <span className="text-slate-500 dark:text-slate-400">
              {selectedIds.length === 0 ? (
                "Select workers above to mark attendance."
              ) : (
                <>
                  Ready to mark{" "}
                  <strong className="text-slate-700 dark:text-slate-200">
                    {punchMode === "IN" ? "Punch In" : "Punch Out"}
                  </strong>
                  .
                </>
              )}
            </span>
            {selectedIds.length > 0 && mismatchCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
                <IconAlertTriangle size={12} />
                {mismatchCount}{" "}
                {punchMode === "IN"
                  ? "already punched in/out"
                  : "not currently punched in"}
              </span>
            )}
          </div>

          <div className="flex items-center justify-end gap-2">
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                disabled={isSubmitting}
                className="btn btn-outline btn-sm h-9"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={runBatch}
              disabled={selectedIds.length === 0 || isSubmitting}
              className={`btn btn-sm h-9 inline-flex items-center gap-1.5 text-white disabled:cursor-not-allowed disabled:opacity-50 ${
                punchMode === "IN"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-indigo-600 hover:bg-indigo-700"
              }`}
            >
              {punchMode === "IN" ? (
                <IconLogin size={15} />
              ) : (
                <IconLogout size={15} />
              )}
              <span className="tabular-nums">
                {isSubmitting
                  ? "Processing..."
                  : `${punchMode === "IN" ? "Punch In" : "Punch Out"} (${selectedIds.length})`}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Offline Sync Modal */}
      <ModalBasic
        isOpen={isSyncOpen}
        onClose={() => setIsSyncOpen(false)}
        title="Replay Offline Kiosk Punch"
        description="Idempotently sync a queued offline punch using its clientSessionId."
        size="md"
      >
        <form onSubmit={syncFormik.handleSubmit} className="space-y-4 p-6">
          <SelectField
            id="syncEmployeeId"
            name="employeeId"
            label="Worker"
            required
            placeholder="Select worker"
            options={workerOptions}
            value={syncFormik.values.employeeId}
            onChange={syncFormik.handleChange}
            error={syncFormik.touched.employeeId && syncFormik.errors.employeeId}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SelectField
              id="syncDirection"
              name="direction"
              label="Direction"
              required
              options={DIRECTION_OPTIONS}
              value={syncFormik.values.direction}
              onChange={syncFormik.handleChange}
            />
            <InputField
              id="syncOccurredAt"
              name="occurredAt"
              type="datetime-local"
              label="Occurred At"
              required
              value={syncFormik.values.occurredAt}
              onChange={syncFormik.handleChange}
              error={syncFormik.touched.occurredAt && syncFormik.errors.occurredAt}
            />
          </div>
          <InputField
            id="syncClientSessionId"
            name="clientSessionId"
            label="Client Session ID (Idempotency Key)"
            required
            value={syncFormik.values.clientSessionId}
            onChange={syncFormik.handleChange}
            error={
              syncFormik.touched.clientSessionId &&
              syncFormik.errors.clientSessionId
            }
          />
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setIsSyncOpen(false)}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={isSyncingAttendance}
            >
              {isSyncingAttendance ? "Syncing..." : "Sync Offline Punch"}
            </button>
          </div>
        </form>
      </ModalBasic>
    </div>
  );
}
