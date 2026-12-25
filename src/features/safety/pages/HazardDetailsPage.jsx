import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Edit,
  History,
  Image as ImageIcon,
  RotateCcw,
  ShieldAlert,
  UserPlus,
} from "lucide-react";
import DataTable from "@components/ui/DataTable";
import EntityLink from "@components/ui/EntityLink";
import ModalBasic from "@components/ui/ModalBasic";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import RefreshButton from "@components/ui/RefreshButton";
import StatusBadge from "@components/ui/StatusBadge";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import { PERMISSIONS } from "@constants/permissions";
import { ROUTES } from "@constants/routes";
import { useAccess } from "@hooks/useAccess";
import { useQueryParams } from "@hooks/useQueryParams";
import { listProjects } from "@store/slices/project.slice";
import {
  assignHazard,
  clearHazardDetails,
  createSafetyAction,
  escalateSafetyAction,
  getHazardDetails,
  getHazardEvents,
  listSafetyActions,
  reopenHazard,
  updateHazard,
  verifyHazard,
} from "@store/slices/safety.slice";
import { fetchSiteTeam, listSites } from "@store/slices/site.slice";
import { extractList } from "@utils/api.utils";
import { handleResponse } from "@utils/async.utils";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";
import HazardEvidenceGallery from "../components/HazardEvidenceGallery";
import {
  HAZARD_SEVERITY_TONE,
  HAZARD_STATUS_TONE,
} from "../safety.constants";

const SEVERITY_OPTIONS = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
  { value: "CRITICAL", label: "Critical" },
];

const PRIORITY_OPTIONS = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
  { value: "CRITICAL", label: "Critical" },
];

const EVENT_TONE = {
  REPORTED: "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400",
  ASSIGNED: "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400",
  RESOLUTION_SUBMITTED:
    "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
  VERIFIED_CLOSED:
    "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
  CLOSED:
    "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
  RETURNED: "bg-rose-50 text-rose-500 dark:bg-rose-500/15 dark:text-rose-400",
  REOPENED: "bg-rose-50 text-rose-500 dark:bg-rose-500/15 dark:text-rose-400",
};

const InfoRow = ({ label, value }) => (
  <div className="flex items-start justify-between gap-4 border-b border-slate-100 py-2.5 text-xs last:border-b-0 dark:border-slate-700/50">
    <span className="shrink-0 text-slate-400 dark:text-slate-500">{label}</span>
    <span className="text-right font-medium text-slate-800 dark:text-slate-100">
      {value || "—"}
    </span>
  </div>
);

function makeIdempotencyKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `capa-admin-${crypto.randomUUID()}`;
  }
  return `capa-admin-${Math.random().toString(36).slice(2, 10)}`;
}

export default function HazardDetailsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { get } = useQueryParams();
  const hazardId = get("hazardId");

  const { can, roles } = useAccess();
  const isAdminRole = roles.some((r) =>
    ["COMPANY_OWNER", "HO_ADMIN", "PROJECT_DIRECTOR", "PROJECT_INCHARGE"].includes(r),
  );
  const canManage =
    isAdminRole || can({ permissions: [PERMISSIONS.SAFETY.HAZARD_MANAGE] });
  const canEditOpen =
    isAdminRole || can({ permissions: [PERMISSIONS.SAFETY.HAZARD_CREATE] });
  const canReview =
    isAdminRole || can({ permissions: [PERMISSIONS.SAFETY.HAZARD_REVIEW] });
  const canCreateCapa =
    isAdminRole || can({ permissions: [PERMISSIONS.SAFETY.ACTION_CREATE] });
  const canEscalateCapa =
    isAdminRole || can({ permissions: [PERMISSIONS.SAFETY.ACTION_ESCALATE] });

  const {
    hazardDetails,
    hazardEvents,
    safetyActions,
    isFetchingHazardDetails,
    isFetchingHazardEvents,
    isMutatingHazard,
    isListingActions,
    isMutatingAction,
  } = useSelector((state) => state.safety);

  const { projectsData } = useSelector((state) => state.project);
  const { sitesData, siteTeamData } = useSelector((state) => state.site);
  const projects = useMemo(() => extractList(projectsData), [projectsData]);
  const sites = useMemo(() => extractList(sitesData), [sitesData]);
  const siteMembers = useMemo(() => extractList(siteTeamData), [siteTeamData]);

  const [activeTab, setActiveTab] = useState("overview");

  // Modals
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignEmployeeId, setAssignEmployeeId] = useState("");

  const [editOpen, setEditOpen] = useState(false);
  const [editValues, setEditValues] = useState({
    title: "",
    description: "",
    severity: "MEDIUM",
    location: "",
    floor: "",
    zone: "",
  });

  const [verifyModal, setVerifyModal] = useState({ open: false, decision: "CLOSE" });
  const [verifyText, setVerifyText] = useState("");

  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState("");

  const [capaOpen, setCapaOpen] = useState(false);
  const [capaValues, setCapaValues] = useState({
    title: "",
    description: "",
    priority: "HIGH",
    dueDate: "",
    assignedToEmployeeId: "",
  });

  const loadAll = useCallback(() => {
    if (!hazardId) return;
    dispatch(getHazardDetails(hazardId));
    dispatch(getHazardEvents(hazardId));
  }, [dispatch, hazardId]);

  useEffect(() => {
    if (!hazardId) return undefined;
    loadAll();
    if (projects.length === 0) dispatch(listProjects());
    if (sites.length === 0) dispatch(listSites());
    return () => {
      dispatch(clearHazardDetails());
    };
  }, [dispatch, hazardId, loadAll, projects.length, sites.length]);

  useEffect(() => {
    if (hazardDetails?.siteId) {
      dispatch(
        fetchSiteTeam({
          siteId: hazardDetails.siteId,
          params: { status: "ACTIVE" },
        }),
      );
      dispatch(listSafetyActions({ siteId: hazardDetails.siteId, limit: 50 }));
    }
  }, [dispatch, hazardDetails?.siteId]);

  const h = hazardDetails || {};

  const siteName = useMemo(() => {
    if (h.site?.name) return h.site.name;
    const found = sites.find((s) => s.id === h.siteId);
    return found ? (found.code ? `${found.name} (${found.code})` : found.name) : "—";
  }, [h.site, h.siteId, sites]);

  const projectName = useMemo(() => {
    if (h.project?.name) return h.project.name;
    const found = projects.find((p) => p.id === h.projectId);
    return found ? (found.code ? `${found.name} (${found.code})` : found.name) : "—";
  }, [h.project, h.projectId, projects]);

  const teamOptions = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const m of siteMembers) {
      const empId = m.employeeId || m.employee?.id || m.id;
      if (!empId || seen.has(empId)) continue;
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
  }, [siteMembers]);

  const assignedName = useMemo(() => {
    if (h.assignedToEmployee?.displayName) {
      return h.assignedToEmployee.employeeCode
        ? `${h.assignedToEmployee.displayName} (${h.assignedToEmployee.employeeCode})`
        : h.assignedToEmployee.displayName;
    }
    if (!h.assignedToEmployeeId) return "Unassigned";
    const match = teamOptions.find((o) => o.value === h.assignedToEmployeeId);
    return match ? match.label : h.assignedToEmployeeId;
  }, [h.assignedToEmployee, h.assignedToEmployeeId, teamOptions]);

  const linkedActions = useMemo(
    () =>
      safetyActions.filter(
        (a) => !a.hazardId || a.hazardId === hazardId,
      ),
    [safetyActions, hazardId],
  );

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!assignEmployeeId) return;
    await handleResponse(
      dispatch(
        assignHazard({
          id: hazardId,
          values: {
            employeeId: assignEmployeeId,
            expectedVersion: h.version ?? 0,
          },
        }),
      ),
      () => {
        setAssignOpen(false);
        loadAll();
      },
    );
  };

  const openEditModal = () => {
    setEditValues({
      title: h.title || "",
      description: h.description || "",
      severity: h.severity || "MEDIUM",
      location: h.location || "",
      floor: h.floor || "",
      zone: h.zone || "",
    });
    setEditOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    await handleResponse(
      dispatch(
        updateHazard({
          id: hazardId,
          values: {
            title: editValues.title.trim(),
            description: editValues.description.trim(),
            severity: editValues.severity,
            ...(editValues.location.trim() ? { location: editValues.location.trim() } : {}),
            ...(editValues.floor.trim() ? { floor: editValues.floor.trim() } : {}),
            ...(editValues.zone.trim() ? { zone: editValues.zone.trim() } : {}),
            expectedVersion: h.version ?? 0,
          },
        }),
      ),
      () => {
        setEditOpen(false);
        loadAll();
      },
    );
  };

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    const isReturn = verifyModal.decision === "RETURN";
    if (isReturn && !verifyText.trim()) return;
    await handleResponse(
      dispatch(
        verifyHazard({
          id: hazardId,
          values: {
            decision: verifyModal.decision,
            ...(isReturn
              ? { reason: verifyText.trim() }
              : verifyText.trim()
                ? { notes: verifyText.trim() }
                : {}),
            expectedVersion: h.version ?? 0,
          },
        }),
      ),
      () => {
        setVerifyModal({ open: false, decision: "CLOSE" });
        setVerifyText("");
        loadAll();
      },
    );
  };

  const handleReopenSubmit = async (e) => {
    e.preventDefault();
    if (!reopenReason.trim()) return;
    await handleResponse(
      dispatch(
        reopenHazard({
          id: hazardId,
          values: {
            reason: reopenReason.trim(),
            expectedVersion: h.version ?? 0,
          },
        }),
      ),
      () => {
        setReopenOpen(false);
        setReopenReason("");
        loadAll();
      },
    );
  };

  const handleCreateCapaSubmit = async (e) => {
    e.preventDefault();
    if (!capaValues.title.trim() || !h.siteId) return;
    await handleResponse(
      dispatch(
        createSafetyAction({
          siteId: h.siteId,
          hazardId,
          title: capaValues.title.trim(),
          description: capaValues.description.trim() || capaValues.title.trim(),
          priority: capaValues.priority,
          ...(capaValues.dueDate ? { dueDate: capaValues.dueDate } : {}),
          ...(capaValues.assignedToEmployeeId
            ? { assignedToEmployeeId: capaValues.assignedToEmployeeId }
            : {}),
          idempotencyKey: makeIdempotencyKey(),
        }),
      ),
      () => {
        setCapaOpen(false);
        setCapaValues({
          title: "",
          description: "",
          priority: "HIGH",
          dueDate: "",
          assignedToEmployeeId: "",
        });
        dispatch(listSafetyActions({ siteId: h.siteId, limit: 50 }));
      },
    );
  };

  const handleEscalateAction = async (actionRow) => {
    await handleResponse(
      dispatch(
        escalateSafetyAction({
          id: actionRow.id,
          values: {
            expectedVersion: actionRow.version ?? 0,
            reason: "Escalated for immediate management attention",
          },
        }),
      ),
      () => dispatch(listSafetyActions({ siteId: h.siteId, limit: 50 })),
    );
  };

  const capaColumns = useMemo(
    () => [
      {
        key: "title",
        header: "Action Title",
        render: (a) => (
          <div className="leading-tight">
            <div className="text-[13px] font-semibold text-slate-800 dark:text-slate-100">
              {a.title}
            </div>
            {a.description && (
              <div className="mt-0.5 text-xs text-slate-400">{a.description}</div>
            )}
          </div>
        ),
      },
      {
        key: "priority",
        header: "Priority",
        render: (a) => (
          <StatusBadge
            label={formatText(a.priority || "MEDIUM")}
            tone={HAZARD_SEVERITY_TONE[a.priority] || "slate"}
            size="xs"
          />
        ),
      },
      {
        key: "dueDate",
        header: "Due Date",
        render: (a) => (
          <span className="text-xs tabular-nums text-slate-600 dark:text-slate-300">
            {a.dueDate ? formatDate(a.dueDate) : "—"}
          </span>
        ),
      },
      {
        key: "status",
        header: "Status",
        render: (a) => (
          <StatusBadge
            label={formatText(a.status || "OPEN")}
            tone={a.status === "COMPLETED" || a.status === "CLOSED" ? "emerald" : a.status === "ESCALATED" ? "rose" : "amber"}
            size="xs"
          />
        ),
      },
      ...(canEscalateCapa
        ? [
            {
              key: "_escalate",
              header: "",
              render: (a) =>
                a.status !== "CLOSED" &&
                a.status !== "COMPLETED" &&
                a.status !== "ESCALATED" ? (
                  <button
                    type="button"
                    disabled={isMutatingAction}
                    onClick={() => handleEscalateAction(a)}
                    className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50 dark:border-rose-500/30 dark:text-rose-400"
                  >
                    Escalate
                  </button>
                ) : null,
            },
          ]
        : []),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canEscalateCapa, isMutatingAction],
  );

  if (!hazardId) {
    return (
      <div className="space-y-4">
        <PageHeaderBanner title="Hazard Details" description="No hazard selected." />
        <button
          type="button"
          onClick={() => navigate(ROUTES.SAFETY.HAZARDS)}
          className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
        >
          <ArrowLeft size={14} />
          Back to Hazards
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-10">
      <PageHeaderBanner
        title={h.title || "Hazard Details"}
        description={h.code ? `${h.code} · ${formatText(h.category || "HAZARD")}` : "Safety Hazard & Resolution"}
      />

      {/* Action & Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(ROUTES.SAFETY.HAZARDS)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>
          {h.code && (
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {h.code}
            </span>
          )}
          <StatusBadge
            label={formatText(h.severity || "MEDIUM")}
            tone={HAZARD_SEVERITY_TONE[h.severity] || "slate"}
            size="xs"
          />
          <StatusBadge
            label={formatText(h.status || "OPEN")}
            tone={HAZARD_STATUS_TONE[h.status] || "slate"}
            size="xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <RefreshButton onClick={loadAll} loading={isFetchingHazardDetails} />

          {canEditOpen && h.status === "OPEN" && (
            <button
              type="button"
              onClick={openEditModal}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Edit className="h-3.5 w-3.5" />
              Edit
            </button>
          )}

          {canManage && h.status && h.status !== "CLOSED" && (
            <button
              type="button"
              onClick={() => {
                setAssignEmployeeId(h.assignedToEmployeeId || "");
                setAssignOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {h.assignedToEmployeeId ? "Reassign" : "Assign Responder"}
            </button>
          )}

          {canReview && h.status === "RESOLUTION_SUBMITTED" && (
            <>
              <button
                type="button"
                onClick={() => {
                  setVerifyText("");
                  setVerifyModal({ open: true, decision: "RETURN" });
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-400"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Return
              </button>
              <button
                type="button"
                onClick={() => {
                  setVerifyText("");
                  setVerifyModal({ open: true, decision: "CLOSE" });
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Approve &amp; Close
              </button>
            </>
          )}

          {canReview && h.status === "CLOSED" && (
            <button
              type="button"
              onClick={() => {
                setReopenReason("");
                setReopenOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reopen
            </button>
          )}

          {canCreateCapa && h.siteId && (
            <button
              type="button"
              onClick={() => setCapaOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Create CAPA
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800/60">
        {[
          { key: "overview", label: "Overview & Evidence", icon: ImageIcon },
          {
            key: "capa",
            label: `Linked CAPA (${linkedActions.length})`,
            icon: ClipboardCheck,
          },
          {
            key: "timeline",
            label: `Audit Timeline (${hazardEvents.length})`,
            icon: History,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? "bg-white text-slate-800 shadow-sm dark:bg-[#1C2536] dark:text-white"
                  : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW & EVIDENCE */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
            <div className="mb-3 flex items-center gap-2">
              <AlertTriangle size={18} className="text-amber-500" />
              <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                Hazard Information
              </h3>
            </div>
            <InfoRow
              label="Project"
              value={
                h.projectId ? (
                  <EntityLink type="project" id={h.projectId}>
                    {projectName}
                  </EntityLink>
                ) : (
                  projectName
                )
              }
            />
            <InfoRow
              label="Site"
              value={
                h.siteId ? (
                  <EntityLink type="site" id={h.siteId}>
                    {siteName}
                  </EntityLink>
                ) : (
                  siteName
                )
              }
            />
            <InfoRow label="Category" value={h.category ? formatText(h.category) : "—"} />
            <InfoRow
              label="Location / Floor / Zone"
              value={[h.location, h.floor ? `Floor ${h.floor}` : null, h.zone].filter(Boolean).join(" · ") || "—"}
            />
            {h.gpsLat && h.gpsLng && (
              <InfoRow
                label="GPS Coordinates"
                value={
                  <a
                    href={`https://maps.google.com/?q=${h.gpsLat},${h.gpsLng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    {h.gpsLat}, {h.gpsLng}
                  </a>
                }
              />
            )}
            <InfoRow
              label="Reported By"
              value={
                h.reportedByEmployee ? (
                  <EntityLink type="employee" id={h.reportedByEmployee.id}>
                    {h.reportedByEmployee.displayName}
                    {h.reportedByEmployee.employeeCode
                      ? ` (${h.reportedByEmployee.employeeCode})`
                      : ""}
                  </EntityLink>
                ) : (
                  "—"
                )
              }
            />
            {h.reportingDepartment && (
              <InfoRow
                label="Reporting Department"
                value={
                  <EntityLink type="department" id={h.reportingDepartment.id}>
                    {h.reportingDepartment.name}
                    {h.reportingDepartment.code
                      ? ` (${h.reportingDepartment.code})`
                      : ""}
                  </EntityLink>
                }
              />
            )}
            <InfoRow
              label="Assigned Responder"
              value={
                h.assignedToEmployeeId ? (
                  <EntityLink type="employee" id={h.assignedToEmployeeId}>
                    {assignedName}
                  </EntityLink>
                ) : (
                  "Unassigned"
                )
              }
            />
            <InfoRow
              label="Target Audience"
              value={
                h.audienceMode === "DEPARTMENT" && h.audienceDepartment ? (
                  <EntityLink type="department" id={h.audienceDepartment.id}>
                    {h.audienceDepartment.name}
                  </EntityLink>
                ) : h.audienceMode === "EMPLOYEES" &&
                  Array.isArray(h.audienceEmployees) &&
                  h.audienceEmployees.length > 0 ? (
                  <div className="flex flex-wrap justify-end gap-1">
                    {h.audienceEmployees.map((emp) => (
                      <EntityLink
                        key={emp.id}
                        type="employee"
                        id={emp.id}
                        className="rounded bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                      >
                        {emp.displayName}
                        {emp.employeeCode ? ` (${emp.employeeCode})` : ""}
                      </EntityLink>
                    ))}
                  </div>
                ) : h.audienceMode ? (
                  formatText(h.audienceMode)
                ) : (
                  "—"
                )
              }
            />
            {h.workActivity && (
              <InfoRow label="Work Activity" value={h.workActivity} />
            )}
            {h.linkedEquipment && (
              <InfoRow label="Linked Equipment" value={h.linkedEquipment} />
            )}
            <InfoRow label="Return Count" value={String(h.returnCount ?? 0)} />
            <InfoRow
              label="Observed At"
              value={
                h.observedAt
                  ? `${formatDate(h.observedAt, { withTime: true })}${h.observedTimezone ? ` (${h.observedTimezone})` : ""}`
                  : h.createdAt
                    ? formatDate(h.createdAt, { withTime: true })
                    : "—"
              }
            />

            {h.description && (
              <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-900/40 dark:text-slate-300">
                <p className="mb-1 text-[11px] font-semibold text-slate-400">
                  Description
                </p>
                {h.description}
              </div>
            )}

            {h.immediateAction && (
              <div className="mt-3 rounded-xl bg-amber-50/70 p-3 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                <p className="mb-1 text-[11px] font-semibold">
                  Immediate Action Taken
                </p>
                {h.immediateAction}
              </div>
            )}

            {h.returnReason && (
              <div className="mt-3 rounded-xl bg-rose-50/70 p-3 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                <p className="mb-1 text-[11px] font-semibold">
                  Last Return Reason
                </p>
                {h.returnReason}
              </div>
            )}

            {h.reopenReason && (
              <div className="mt-3 rounded-xl bg-amber-50/70 p-3 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                <p className="mb-1 text-[11px] font-semibold">
                  Reopen Reason
                </p>
                {h.reopenReason}
              </div>
            )}
          </section>

          <div className="space-y-5">
            <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
              <h3 className="mb-3 text-[15px] font-semibold text-slate-800 dark:text-white">
                Reported Evidence
              </h3>
              <HazardEvidenceGallery
                hazardId={hazardId}
                documentIds={h.documentIds || []}
                documentUrls={h.documentUrls || []}
                emptyText="No hazard photos attached."
              />
            </section>

            <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
              <h3 className="mb-3 text-[15px] font-semibold text-slate-800 dark:text-white">
                Resolution Evidence
              </h3>
              {(h.resolutionNotes || h.closureNotes) && (
                <p className="mb-3 rounded-xl bg-emerald-50/70 p-3 text-xs text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                  {h.closureNotes || h.resolutionNotes}
                </p>
              )}
              <HazardEvidenceGallery
                hazardId={hazardId}
                documentIds={h.resolutionDocumentIds || []}
                documentUrls={h.resolutionDocumentUrls || []}
                emptyText="No resolution evidence submitted yet."
              />
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: LINKED CAPA */}
      {activeTab === "capa" && (
        <DataTable
          title="Linked CAPA Actions"
          columns={capaColumns}
          data={linkedActions}
          loading={isListingActions}
          empty={{
            icon: ClipboardCheck,
            title: "No CAPA actions linked",
            description:
              "Create a Corrective & Preventive Action to track permanent resolution.",
          }}
        />
      )}

      {/* TAB 3: AUDIT TIMELINE */}
      {activeTab === "timeline" && (
        <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
          <h3 className="mb-4 text-[15px] font-semibold text-slate-800 dark:text-white">
            Immutable Event Timeline
          </h3>
          {isFetchingHazardEvents ? (
            <p className="text-xs text-slate-400">Loading timeline...</p>
          ) : hazardEvents.length === 0 ? (
            <p className="text-xs text-slate-400">No events recorded yet.</p>
          ) : (
            <div className="space-y-4">
              {hazardEvents.map((ev, idx) => (
                <div key={ev.id || idx} className="flex items-start gap-3">
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      EVENT_TONE[ev.type] ||
                      "bg-slate-100 text-slate-500 dark:bg-slate-700/40 dark:text-slate-400"
                    }`}
                  >
                    {(ev.type || "E")[0]}
                  </div>
                  <div className="min-w-0 flex-1 border-b border-slate-100 pb-3 last:border-b-0 dark:border-slate-700/50">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                        {formatText(ev.type || "EVENT")}
                      </span>
                      <span className="text-[11px] tabular-nums text-slate-400">
                        {ev.createdAt
                          ? formatDate(ev.createdAt, { withTime: true })
                          : "—"}
                      </span>
                    </div>
                    {(ev.payload?.reason || ev.payload?.notes) && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {ev.payload.reason || ev.payload.notes}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Assign Responder Modal */}
      <ModalBasic
        isOpen={assignOpen}
        onClose={() => setAssignOpen(false)}
        title="Assign Responder"
        description="Select an active site team member to respond to this hazard."
        size="sm"
      >
        <form onSubmit={handleAssignSubmit} className="space-y-4 p-6">
          <SelectField
            label="Site Responder"
            name="employeeId"
            required
            value={assignEmployeeId}
            onChange={(e) => setAssignEmployeeId(e.target.value)}
            options={[{ value: "", label: "Select employee..." }, ...teamOptions]}
          />
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700/60">
            <button
              type="button"
              onClick={() => setAssignOpen(false)}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!assignEmployeeId || isMutatingHazard}
              className="btn btn-primary btn-sm"
            >
              {isMutatingHazard ? "Assigning..." : "Assign"}
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Edit OPEN Hazard Modal */}
      <ModalBasic
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Open Hazard"
        size="lg"
      >
        <form onSubmit={handleEditSubmit} className="space-y-4 p-6">
          <InputField
            label="Title"
            name="title"
            required
            value={editValues.title}
            onChange={(e) =>
              setEditValues((p) => ({ ...p, title: e.target.value }))
            }
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SelectField
              label="Severity"
              name="severity"
              options={SEVERITY_OPTIONS}
              value={editValues.severity}
              onChange={(e) =>
                setEditValues((p) => ({ ...p, severity: e.target.value }))
              }
            />
            <InputField
              label="Location"
              name="location"
              value={editValues.location}
              onChange={(e) =>
                setEditValues((p) => ({ ...p, location: e.target.value }))
              }
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <InputField
              label="Floor"
              name="floor"
              value={editValues.floor}
              onChange={(e) =>
                setEditValues((p) => ({ ...p, floor: e.target.value }))
              }
            />
            <InputField
              label="Zone"
              name="zone"
              value={editValues.zone}
              onChange={(e) =>
                setEditValues((p) => ({ ...p, zone: e.target.value }))
              }
            />
          </div>
          <TextareaField
            label="Description"
            name="description"
            rows={3}
            value={editValues.description}
            onChange={(e) =>
              setEditValues((p) => ({ ...p, description: e.target.value }))
            }
          />
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700/60">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!editValues.title.trim() || isMutatingHazard}
              className="btn btn-primary btn-sm"
            >
              {isMutatingHazard ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Verify (CLOSE / RETURN) Modal */}
      <ModalBasic
        isOpen={verifyModal.open}
        onClose={() => setVerifyModal({ open: false, decision: "CLOSE" })}
        title={
          verifyModal.decision === "CLOSE"
            ? "Approve & Close Hazard"
            : "Return Hazard for Rework"
        }
        size="sm"
      >
        <form onSubmit={handleVerifySubmit} className="space-y-4 p-6">
          <TextareaField
            label={
              verifyModal.decision === "CLOSE"
                ? "Verification Notes (Optional)"
                : "Return Reason"
            }
            name="verifyText"
            required={verifyModal.decision === "RETURN"}
            rows={3}
            placeholder={
              verifyModal.decision === "CLOSE"
                ? "e.g. Verified barricading and signage."
                : "e.g. Missing warning light on east corner."
            }
            value={verifyText}
            onChange={(e) => setVerifyText(e.target.value)}
          />
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700/60">
            <button
              type="button"
              onClick={() => setVerifyModal({ open: false, decision: "CLOSE" })}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                isMutatingHazard ||
                (verifyModal.decision === "RETURN" && !verifyText.trim())
              }
              className={`rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 ${
                verifyModal.decision === "CLOSE"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-rose-600 hover:bg-rose-700"
              }`}
            >
              {isMutatingHazard
                ? "Submitting..."
                : verifyModal.decision === "CLOSE"
                  ? "Approve & Close"
                  : "Return for Rework"}
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Reopen Modal */}
      <ModalBasic
        isOpen={reopenOpen}
        onClose={() => setReopenOpen(false)}
        title="Reopen Closed Hazard"
        description="Reopening clears the previous assignee and logs a REOPENED event."
        size="sm"
      >
        <form onSubmit={handleReopenSubmit} className="space-y-4 p-6">
          <TextareaField
            label="Reason"
            name="reopenReason"
            required
            rows={3}
            placeholder="e.g. Barricade collapsed after heavy rain"
            value={reopenReason}
            onChange={(e) => setReopenReason(e.target.value)}
          />
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700/60">
            <button
              type="button"
              onClick={() => setReopenOpen(false)}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!reopenReason.trim() || isMutatingHazard}
              className="btn btn-primary btn-sm"
            >
              {isMutatingHazard ? "Reopening..." : "Reopen Hazard"}
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Create CAPA Modal */}
      <ModalBasic
        isOpen={capaOpen}
        onClose={() => setCapaOpen(false)}
        title="Create Linked CAPA Action"
        description="Escalate this hazard into a tracked Corrective & Preventive Action."
        size="lg"
      >
        <form onSubmit={handleCreateCapaSubmit} className="space-y-4 p-6">
          <InputField
            label="Action Title"
            name="capaTitle"
            required
            placeholder="e.g. Install permanent guardrails around Phase-2 pits"
            value={capaValues.title}
            onChange={(e) =>
              setCapaValues((p) => ({ ...p, title: e.target.value }))
            }
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SelectField
              label="Priority"
              name="priority"
              options={PRIORITY_OPTIONS}
              value={capaValues.priority}
              onChange={(e) =>
                setCapaValues((p) => ({ ...p, priority: e.target.value }))
              }
            />
            <InputField
              label="Due Date"
              name="dueDate"
              type="date"
              value={capaValues.dueDate}
              onChange={(e) =>
                setCapaValues((p) => ({ ...p, dueDate: e.target.value }))
              }
            />
          </div>
          <SelectField
            label="Assign To (Optional)"
            name="assignedToEmployeeId"
            value={capaValues.assignedToEmployeeId}
            onChange={(e) =>
              setCapaValues((p) => ({
                ...p,
                assignedToEmployeeId: e.target.value,
              }))
            }
            options={[{ value: "", label: "Unassigned" }, ...teamOptions]}
          />
          <TextareaField
            label="Description (Optional)"
            name="capaDescription"
            rows={3}
            value={capaValues.description}
            onChange={(e) =>
              setCapaValues((p) => ({ ...p, description: e.target.value }))
            }
          />
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700/60">
            <button
              type="button"
              onClick={() => setCapaOpen(false)}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!capaValues.title.trim() || isMutatingAction}
              className="btn btn-primary btn-sm"
            >
              {isMutatingAction ? "Creating..." : "Create CAPA"}
            </button>
          </div>
        </form>
      </ModalBasic>
    </div>
  );
}
