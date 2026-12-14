import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Bell,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  FileText,
  History,
  MapPin,
  Play,
  QrCode,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import DataTable from "@components/ui/DataTable";
import EntityLink from "@components/ui/EntityLink";
import ListFilterBar from "@components/ui/ListFilterBar";
import ModalBasic from "@components/ui/ModalBasic";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import StatusBadge from "@components/ui/StatusBadge";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import { PERMISSIONS } from "@constants/permissions";
import { ROUTES } from "@constants/routes";
import { useAccess } from "@hooks/useAccess";
import { fetchSiteTeam } from "@store/slices/site.slice";
import {
  clearTvtQrResult,
  clearTvtSessionDetails,
  closeTvtScheduledSession,
  createTvtCorrection,
  exportTvtSession,
  getTvtSessionDetails,
  getTvtSessionRoster,
  listTvtCorrections,
  listTvtSessionReminders,
  markTvtManualAttendance,
  markTvtQrAttendance,
  startTvtScheduledSession,
} from "@store/slices/tvt.slice";
import { extractList } from "@utils/api.utils";
import { handleResponse } from "@utils/async.utils";
import { formatDate } from "@utils/date.utils";
import { downloadFile } from "@utils/download.utils";
import { formatText } from "@utils/text.utils";

const SESSION_STATUS_TONE = {
  SCHEDULED: "indigo",
  OPEN: "emerald",
  CLOSED: "slate",
  CANCELLED: "rose",
};

const ATTENDANCE_STATUS_DISPLAY = {
  PRESENT: { label: "P · Present", tone: "emerald" },
  ABSENT: { label: "A · Absent", tone: "rose" },
  PENDING: { label: "Unmarked", tone: "slate" },
};

const REMINDER_STATUS_TONE = {
  SENT: "emerald",
  SKIPPED_NO_RECIPIENTS: "slate",
  PENDING: "amber",
  FAILED: "rose",
};

function makeIdempotencyKey(prefix) {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function TvtSessionDetailsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("sessionId");

  const { can, isCompanyAdmin } = useAccess();
  const canConduct =
    isCompanyAdmin || can({ permissions: [PERMISSIONS.TVT.SESSION_CONDUCT] });
  const canRecord =
    isCompanyAdmin || can({ permissions: [PERMISSIONS.TVT.ATTENDANCE_RECORD] });
  const canCorrect =
    isCompanyAdmin || can({ permissions: [PERMISSIONS.TVT.ATTENDANCE_CORRECT] });

  const {
    sessionDetails,
    roster,
    rosterNextCursor,
    corrections,
    sessionReminders,
    lastQrResult,
    isFetchingSessionDetails,
    isFetchingRoster,
    isMarkingAttendance,
    isTransitioningSession,
    isFetchingCorrections,
    isSavingCorrection,
    isFetchingReminders,
    isExportingSession,
  } = useSelector((state) => state.tvt);

  const { siteTeamData } = useSelector((state) => state.site);
  const siteMembers = useMemo(() => extractList(siteTeamData), [siteTeamData]);

  const [activeTab, setActiveTab] = useState("roster");
  const [searchTerm, setSearchTerm] = useState("");
  const [rosterStatusFilter, setRosterStatusFilter] = useState("ALL");
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState([]);

  // QR scan & walk-in states
  const [qrValue, setQrValue] = useState("");
  const [walkInEmployeeId, setWalkInEmployeeId] = useState("");

  // Correction modal state
  const [correctionTarget, setCorrectionTarget] = useState(null);
  const [correctionStatus, setCorrectionStatus] = useState("PRESENT");
  const [correctionReason, setCorrectionReason] = useState("");

  const loadSession = useCallback(() => {
    if (!sessionId) return;
    dispatch(getTvtSessionDetails(sessionId));
  }, [dispatch, sessionId]);

  const loadRoster = useCallback(
    ({ cursor = null, append = false } = {}) => {
      if (!sessionId) return;
      dispatch(
        getTvtSessionRoster({
          id: sessionId,
          limit: 100,
          ...(rosterStatusFilter !== "ALL" ? { status: rosterStatusFilter } : {}),
          ...(cursor ? { cursor } : {}),
          append,
        }),
      );
    },
    [dispatch, sessionId, rosterStatusFilter],
  );

  useEffect(() => {
    if (!sessionId) return undefined;
    loadSession();
    return () => {
      dispatch(clearTvtSessionDetails());
      dispatch(clearTvtQrResult());
    };
  }, [dispatch, sessionId, loadSession]);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  useEffect(() => {
    if (sessionDetails?.siteId) {
      dispatch(
        fetchSiteTeam({
          siteId: sessionDetails.siteId,
          params: { status: "ACTIVE" },
        }),
      );
    }
  }, [dispatch, sessionDetails?.siteId]);

  useEffect(() => {
    if (!sessionId) return;
    if (activeTab === "corrections") {
      dispatch(listTvtCorrections(sessionId));
    } else if (activeTab === "reminders") {
      dispatch(listTvtSessionReminders(sessionId));
    }
  }, [dispatch, sessionId, activeTab]);

  const filteredRoster = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return roster.filter((row) => {
      if (!q) return true;
      return (
        row.displayName?.toLowerCase().includes(q) ||
        row.employeeCode?.toLowerCase().includes(q) ||
        row.labourId?.toLowerCase().includes(q)
      );
    });
  }, [roster, searchTerm]);

  const pendingVisibleEmployeeIds = useMemo(
    () =>
      filteredRoster
        .filter((r) => r.status === "PENDING" && r.employeeId)
        .map((r) => r.employeeId),
    [filteredRoster],
  );

  const rosterEmployeeIdSet = useMemo(
    () => new Set(roster.map((r) => r.employeeId).filter(Boolean)),
    [roster],
  );

  const walkInOptions = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const m of siteMembers) {
      const empId = m.employeeId || m.employee?.id || m.id;
      if (!empId || seen.has(empId) || rosterEmployeeIdSet.has(empId)) continue;
      seen.add(empId);
      const name =
        m.displayName || m.employee?.displayName || m.name || m.employeeCode || empId;
      const code = m.employeeCode || m.employee?.employeeCode;
      list.push({
        value: empId,
        label: code ? `${name} (${code})` : name,
      });
    }
    return list;
  }, [siteMembers, rosterEmployeeIdSet]);

  const allowsManual =
    sessionDetails?.attendanceMethod === "MANUAL" ||
    sessionDetails?.attendanceMethod === "BOTH";
  const allowsQr =
    sessionDetails?.attendanceMethod === "QR" ||
    sessionDetails?.attendanceMethod === "BOTH";
  const isOpen = sessionDetails?.status === "OPEN";
  const isScheduled = sessionDetails?.status === "SCHEDULED";
  const isClosed = sessionDetails?.status === "CLOSED";

  const handleStartSession = async () => {
    if (!sessionDetails) return;
    await handleResponse(
      dispatch(
        startTvtScheduledSession({
          id: sessionDetails.id,
          values: { expectedVersion: sessionDetails.version ?? 0 },
        }),
      ),
      () => {
        loadSession();
        loadRoster();
      },
    );
  };

  const handleCloseSession = async () => {
    if (!sessionDetails) return;
    await handleResponse(
      dispatch(
        closeTvtScheduledSession({
          id: sessionDetails.id,
          values: { expectedVersion: sessionDetails.version ?? 0 },
        }),
      ),
      () => {
        setSelectedEmployeeIds([]);
        loadSession();
        loadRoster();
      },
    );
  };

  const toggleEmployeeSelection = (empId) => {
    setSelectedEmployeeIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId],
    );
  };

  const toggleSelectAllPending = () => {
    const allSelected =
      pendingVisibleEmployeeIds.length > 0 &&
      pendingVisibleEmployeeIds.every((id) => selectedEmployeeIds.includes(id));
    if (allSelected) {
      setSelectedEmployeeIds((prev) =>
        prev.filter((id) => !pendingVisibleEmployeeIds.includes(id)),
      );
    } else {
      setSelectedEmployeeIds((prev) =>
        Array.from(new Set([...prev, ...pendingVisibleEmployeeIds])),
      );
    }
  };

  const handleBatchManualMark = async () => {
    if (!sessionId || selectedEmployeeIds.length === 0) return;
    await handleResponse(
      dispatch(
        markTvtManualAttendance({
          id: sessionId,
          values: {
            employeeIds: selectedEmployeeIds,
            idempotencyKey: makeIdempotencyKey("tvt-manual"),
          },
        }),
      ),
      () => {
        setSelectedEmployeeIds([]);
        loadSession();
        loadRoster();
      },
    );
  };

  const handleWalkInManualMark = async (e) => {
    e.preventDefault();
    if (!sessionId || !walkInEmployeeId) return;
    await handleResponse(
      dispatch(
        markTvtManualAttendance({
          id: sessionId,
          values: {
            employeeIds: [walkInEmployeeId],
            idempotencyKey: makeIdempotencyKey("tvt-walkin"),
          },
        }),
      ),
      () => {
        setWalkInEmployeeId("");
        loadSession();
        loadRoster();
      },
    );
  };

  const handleQrSubmit = async (e) => {
    e.preventDefault();
    const trimmed = qrValue.trim();
    if (!sessionId || !trimmed) return;
    await handleResponse(
      dispatch(
        markTvtQrAttendance({
          id: sessionId,
          values: {
            qrValue: trimmed,
            idempotencyKey: makeIdempotencyKey("tvt-qr"),
          },
        }),
      ),
      () => {
        setQrValue("");
        loadSession();
        loadRoster();
      },
    );
  };

  const openCorrectionModal = (row) => {
    setCorrectionTarget(row);
    setCorrectionStatus(row.status === "PRESENT" ? "ABSENT" : "PRESENT");
    setCorrectionReason("");
  };

  const handleSubmitCorrection = async (e) => {
    e.preventDefault();
    if (!sessionId || !correctionTarget || !correctionReason.trim()) return;
    await handleResponse(
      dispatch(
        createTvtCorrection({
          id: sessionId,
          values: {
            expectationId: correctionTarget.id,
            toStatus: correctionStatus,
            reason: correctionReason.trim(),
            expectedVersion: sessionDetails?.version ?? 0,
          },
        }),
      ),
      () => {
        setCorrectionTarget(null);
        setCorrectionReason("");
        loadSession();
        loadRoster();
        dispatch(listTvtCorrections(sessionId));
      },
    );
  };

  const rosterColumns = useMemo(
    () => [
      ...(isOpen && canRecord && allowsManual
        ? [
            {
              key: "_select",
              header: (
                <input
                  type="checkbox"
                  aria-label="Select all pending"
                  checked={
                    pendingVisibleEmployeeIds.length > 0 &&
                    pendingVisibleEmployeeIds.every((id) =>
                      selectedEmployeeIds.includes(id),
                    )
                  }
                  onChange={toggleSelectAllPending}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
              ),
              render: (r) =>
                r.status === "PENDING" ? (
                  <input
                    type="checkbox"
                    aria-label={`Select ${r.displayName || r.employeeCode}`}
                    checked={selectedEmployeeIds.includes(r.employeeId)}
                    onChange={() => toggleEmployeeSelection(r.employeeId)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                ) : (
                  <span className="text-xs text-slate-300 dark:text-slate-600">—</span>
                ),
            },
          ]
        : []),
      {
        key: "worker",
        header: "Worker",
        render: (r) => (
          <div className="leading-tight">
            <div className="flex flex-wrap items-center gap-2">
              <EntityLink
                type={r.labourId ? "labour" : "employee"}
                id={r.employeeId}
                className="text-[13.5px] font-semibold text-slate-800 dark:text-slate-100"
              >
                {r.displayName || "—"}
              </EntityLink>
              {r.expected === false && (
                <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
                  Walk-in
                </span>
              )}
            </div>
            <div className="mt-0.5 text-xs tabular-nums text-slate-400 dark:text-slate-500">
              {[r.employeeCode, r.labourId].filter(Boolean).join(" · ") || r.employeeId}
            </div>
          </div>
        ),
      },
      {
        key: "status",
        header: "Attendance",
        mobilePosition: "header",
        render: (r) => {
          const meta =
            ATTENDANCE_STATUS_DISPLAY[r.status] || ATTENDANCE_STATUS_DISPLAY.PENDING;
          return <StatusBadge label={meta.label} tone={meta.tone} size="xs" />;
        },
      },
      {
        key: "markMethod",
        header: "Method",
        render: (r) =>
          r.markMethod ? (
            <StatusBadge
              label={r.markMethod}
              tone={r.markMethod === "QR" ? "indigo" : "slate"}
              size="xs"
            />
          ) : (
            <span className="text-xs text-slate-400">—</span>
          ),
      },
      {
        key: "markedAt",
        header: "Marked At",
        render: (r) => (
          <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {r.markedAt ? formatDate(r.markedAt, { withTime: true }) : "—"}
          </span>
        ),
      },
      ...(isClosed && canCorrect
        ? [
            {
              key: "_actions",
              header: "",
              render: (r) => (
                <button
                  type="button"
                  onClick={() => openCorrectionModal(r)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <History className="h-3.5 w-3.5" />
                  Correct
                </button>
              ),
            },
          ]
        : []),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      isOpen,
      isClosed,
      canRecord,
      canCorrect,
      allowsManual,
      selectedEmployeeIds,
      pendingVisibleEmployeeIds,
    ],
  );

  const correctionColumns = useMemo(
    () => [
      {
        key: "expectationId",
        header: "Worker / Expectation",
        render: (c) => {
          const match = roster.find((r) => r.id === c.expectationId);
          return (
            <div className="leading-tight">
              <div className="text-[13.5px] font-semibold text-slate-800 dark:text-slate-100">
                {match?.displayName || c.displayName || c.expectationId}
              </div>
              {match?.employeeCode && (
                <div className="mt-0.5 text-xs tabular-nums text-slate-400">
                  {match.employeeCode}
                </div>
              )}
            </div>
          );
        },
      },
      {
        key: "transition",
        header: "Change",
        render: (c) => (
          <div className="flex items-center gap-1.5 text-xs font-medium">
            <StatusBadge
              label={c.fromStatus}
              tone={c.fromStatus === "PRESENT" ? "emerald" : "rose"}
              size="xs"
            />
            <span className="text-slate-400">→</span>
            <StatusBadge
              label={c.toStatus}
              tone={c.toStatus === "PRESENT" ? "emerald" : "rose"}
              size="xs"
            />
          </div>
        ),
      },
      {
        key: "reason",
        header: "Reason",
        render: (c) => (
          <span className="text-xs text-slate-600 dark:text-slate-300">
            {c.reason}
          </span>
        ),
      },
      {
        key: "correctedAt",
        header: "Corrected At",
        render: (c) => (
          <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {c.correctedAt ? formatDate(c.correctedAt, { withTime: true }) : "—"}
          </span>
        ),
      },
    ],
    [roster],
  );

  const reminderColumns = useMemo(
    () => [
      {
        key: "offsetMinutes",
        header: "Offset",
        render: (r) => (
          <span className="text-[13px] font-semibold tabular-nums text-slate-800 dark:text-slate-100">
            -{r.offsetMinutes} min before start
          </span>
        ),
      },
      {
        key: "dueAt",
        header: "Due At",
        render: (r) => (
          <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {r.dueAt ? formatDate(r.dueAt, { withTime: true }) : "—"}
          </span>
        ),
      },
      {
        key: "status",
        header: "Dispatch Status",
        render: (r) => (
          <StatusBadge
            label={formatText(r.status || "PENDING")}
            tone={REMINDER_STATUS_TONE[r.status] || "slate"}
            size="xs"
          />
        ),
      },
      {
        key: "recipientCount",
        header: "Recipients",
        render: (r) => (
          <span className="text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200">
            {r.recipientCount ?? 0}
          </span>
        ),
      },
      {
        key: "dispatchedAt",
        header: "Dispatched At",
        render: (r) => (
          <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {r.dispatchedAt ? formatDate(r.dispatchedAt, { withTime: true }) : "—"}
          </span>
        ),
      },
    ],
    [],
  );

  if (!sessionId) {
    return (
      <div className="space-y-4">
        <PageHeaderBanner
          title="TVT Session Details"
          description="No session selected."
        />
        <button
          type="button"
          onClick={() => navigate(ROUTES.TVT.ROOT)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#1C2536] dark:text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to TVT Sessions
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeaderBanner
        title={sessionDetails?.title || "TVT Session Details"}
        description={
          sessionDetails?.topic ||
          sessionDetails?.description ||
          "Scheduled Toolbox Talk roster, QR/manual attendance, corrections & reminder dispatches"
        }
      />

      {/* Top Action & Summary Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => navigate(ROUTES.TVT.ROOT)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
              <StatusBadge
                label={formatText(sessionDetails?.status || "LOADING")}
                tone={SESSION_STATUS_TONE[sessionDetails?.status] || "slate"}
                size="xs"
              />
              {sessionDetails?.scheduleId && (
                <span className="rounded bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
                  From Recurring Schedule
                </span>
              )}
              {sessionDetails?.attendanceMethod && (
                <StatusBadge
                  label={`Method: ${sessionDetails.attendanceMethod}`}
                  tone="slate"
                  size="xs"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-xs text-slate-500 dark:text-slate-400">
              {sessionDetails?.scheduledStartAt && (
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  {formatDate(sessionDetails.scheduledStartAt, { withTime: true })}
                  {sessionDetails.scheduledEndAt
                    ? ` → ${formatDate(sessionDetails.scheduledEndAt, { withTime: true })}`
                    : ""}
                </span>
              )}
              {sessionDetails?.meetingPoint && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  {sessionDetails.meetingPoint}
                </span>
              )}
              {sessionDetails?.trainerName && (
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-slate-400" />
                  Trainer: {sessionDetails.trainerName}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Users className="h-3.5 w-3.5 text-slate-400" />
                Expected: {sessionDetails?.expectedCount ?? roster.length}
              </span>
              {sessionDetails?.timezone && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  {sessionDetails.timezone}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                if (!sessionId) return;
                const safeTitle = (sessionDetails?.title || "tvt-session")
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "-")
                  .replace(/^-|-$/g, "");
                await handleResponse(
                  dispatch(
                    exportTvtSession({
                      id: sessionId,
                      params: {
                        format: "csv",
                        status: rosterStatusFilter || "ALL",
                      },
                    }),
                  ),
                  (res) => {
                    downloadFile({
                      data: res.payload,
                      fileName: `${safeTitle || "tvt-session"}.csv`,
                    });
                  },
                );
              }}
              disabled={isExportingSession || !sessionDetails}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>

            <button
              type="button"
              onClick={async () => {
                if (!sessionId) return;
                const safeTitle = (sessionDetails?.title || "tvt-session")
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "-")
                  .replace(/^-|-$/g, "");
                await handleResponse(
                  dispatch(
                    exportTvtSession({
                      id: sessionId,
                      params: {
                        format: "pdf",
                        status: rosterStatusFilter || "ALL",
                      },
                    }),
                  ),
                  (res) => {
                    downloadFile({
                      data: res.payload,
                      fileName: `${safeTitle || "tvt-session"}.pdf`,
                    });
                  },
                );
              }}
              disabled={isExportingSession || !sessionDetails}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <FileText className="h-3.5 w-3.5" />
              Export PDF
            </button>

            <button
              type="button"
              onClick={() => {
                loadSession();
                loadRoster();
              }}
              disabled={isFetchingSessionDetails || isFetchingRoster}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isFetchingSessionDetails ? "animate-spin" : ""}`}
              />
              Refresh
            </button>

            {canConduct && isScheduled && (
              <button
                type="button"
                onClick={handleStartSession}
                disabled={isTransitioningSession}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                Start Session
              </button>
            )}

            {canConduct && isOpen && (
              <button
                type="button"
                onClick={handleCloseSession}
                disabled={isTransitioningSession}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Close Session
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800/60">
        {[
          { key: "roster", label: "Roster & Attendance", icon: ClipboardCheck },
          { key: "corrections", label: "Corrections", icon: History },
          { key: "reminders", label: "Reminder Dispatches", icon: Bell },
        ].map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? "bg-white text-slate-800 shadow-sm dark:bg-[#1C2536] dark:text-white"
                  : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Roster & Attendance */}
      {activeTab === "roster" && (
        <div className="space-y-4">
          {isOpen && canRecord && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {allowsQr && (
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
                  <div className="mb-2 flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                      <QrCode className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-[14px] font-semibold text-slate-800 dark:text-white">
                        Session-Bound QR Scan
                      </h3>
                      <p className="text-[12px] text-slate-400 dark:text-slate-500">
                        Scan or paste a worker&apos;s active labour QR code
                      </p>
                    </div>
                  </div>
                  <form onSubmit={handleQrSubmit} className="flex items-end gap-2">
                    <div className="flex-1">
                      <InputField
                        label="QR Card Value"
                        name="qrValue"
                        placeholder="Scan or enter QR card value..."
                        value={qrValue}
                        onChange={(e) => setQrValue(e.target.value)}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isMarkingAttendance || !qrValue.trim()}
                      className="mb-0.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      Mark QR
                    </button>
                  </form>
                  {lastQrResult && (
                    <div className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                      <span className="font-semibold">{lastQrResult.outcome}:</span>{" "}
                      {lastQrResult.displayName} ({lastQrResult.employeeCode}
                      {lastQrResult.labourId ? ` · ${lastQrResult.labourId}` : ""})
                    </div>
                  )}
                </div>
              )}

              {allowsManual && (
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
                  <div className="mb-2 flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                      <UserPlus className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-[14px] font-semibold text-slate-800 dark:text-white">
                        Add Walk-in / Site Worker
                      </h3>
                      <p className="text-[12px] text-slate-400 dark:text-slate-500">
                        Mark an un-rostered site worker directly as Present
                      </p>
                    </div>
                  </div>
                  <form
                    onSubmit={handleWalkInManualMark}
                    className="flex items-end gap-2"
                  >
                    <div className="flex-1">
                      <SelectField
                        label="Site Worker"
                        name="walkInEmployeeId"
                        value={walkInEmployeeId}
                        onChange={(e) => setWalkInEmployeeId(e.target.value)}
                        options={[
                          { value: "", label: "Select site worker..." },
                          ...walkInOptions,
                        ]}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isMarkingAttendance || !walkInEmployeeId}
                      className="mb-0.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      Mark Walk-in
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <ListFilterBar
                searchValue={searchTerm}
                onSearchChange={setSearchTerm}
                searchPlaceholder="Search worker name, code, or labour ID..."
                statusValue={rosterStatusFilter}
                onStatusChange={setRosterStatusFilter}
                statusOptions={[
                  { value: "ALL", label: "All Roster" },
                  { value: "PENDING", label: "Pending" },
                  { value: "PRESENT", label: "Present (P)" },
                  { value: "ABSENT", label: "Absent (A)" },
                ]}
                totalCount={roster.length}
                filteredCount={filteredRoster.length}
                onReset={() => {
                  setSearchTerm("");
                  setRosterStatusFilter("ALL");
                }}
              />
            </div>

            {isOpen && canRecord && allowsManual && selectedEmployeeIds.length > 0 && (
              <button
                type="button"
                onClick={handleBatchManualMark}
                disabled={isMarkingAttendance}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
              >
                <UserCheck className="h-4 w-4" />
                Mark Present ({selectedEmployeeIds.length})
              </button>
            )}
          </div>

          <DataTable
            columns={rosterColumns}
            data={filteredRoster}
            loading={isFetchingRoster}
            empty={{
              icon: Users,
              title: "No roster entries",
              description:
                "No workers match the current filter for this TVT session.",
            }}
          />

          {rosterNextCursor && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => loadRoster({ cursor: rosterNextCursor, append: true })}
                disabled={isFetchingRoster}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Load more workers
              </button>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Post-Close Corrections */}
      {activeTab === "corrections" && (
        <div className="space-y-4">
          {!isClosed && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
              Corrections are only available after the session is{" "}
              <span className="font-semibold">CLOSED</span>. While open, mark
              attendance directly on the Roster &amp; Attendance tab.
            </div>
          )}

          {isClosed && canCorrect && (
            <div className="space-y-2">
              <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                Roster Rows (Click Correct to adjust)
              </h3>
              <DataTable
                columns={rosterColumns}
                data={filteredRoster}
                loading={isFetchingRoster}
                empty={{
                  icon: Users,
                  title: "No roster rows",
                  description: "No roster records to correct.",
                }}
              />
            </div>
          )}

          <div className="space-y-2">
            <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
              Immutable Correction Audit History
            </h3>
            <DataTable
              columns={correctionColumns}
              data={corrections}
              loading={isFetchingCorrections}
              empty={{
                icon: History,
                title: "No corrections recorded",
                description:
                  "Any post-close attendance corrections will appear here permanently.",
              }}
            />
          </div>
        </div>
      )}

      {/* Tab 3: Reminder Dispatches */}
      {activeTab === "reminders" && (
        <DataTable
          columns={reminderColumns}
          data={sessionReminders}
          loading={isFetchingReminders}
          empty={{
            icon: Bell,
            title: "No reminder dispatches yet",
            description:
              "Configured reminder offsets appear here once claimed by the 60s worker.",
          }}
        />
      )}

      {/* Post-Close Correction Modal */}
      <ModalBasic
        isOpen={Boolean(correctionTarget)}
        onClose={() => setCorrectionTarget(null)}
        title="Correct TVT Attendance"
        description={
          correctionTarget
            ? `Adjust attendance for ${correctionTarget.displayName || correctionTarget.employeeCode}`
            : ""
        }
        size="sm"
      >
        <form onSubmit={handleSubmitCorrection} className="space-y-4 p-6">
          <SelectField
            label="New Status"
            name="toStatus"
            value={correctionStatus}
            onChange={(e) => setCorrectionStatus(e.target.value)}
            options={[
              { value: "PRESENT", label: "PRESENT (P)" },
              { value: "ABSENT", label: "ABSENT (A)" },
            ]}
            required
          />
          <TextareaField
            label="Reason"
            name="reason"
            required
            rows={3}
            placeholder="e.g. Badge reader confirmed worker left before close"
            value={correctionReason}
            onChange={(e) => setCorrectionReason(e.target.value)}
          />
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700/60">
            <button
              type="button"
              onClick={() => setCorrectionTarget(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingCorrection || !correctionReason.trim()}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {isSavingCorrection ? "Saving..." : "Submit Correction"}
            </button>
          </div>
        </form>
      </ModalBasic>
    </div>
  );
}
