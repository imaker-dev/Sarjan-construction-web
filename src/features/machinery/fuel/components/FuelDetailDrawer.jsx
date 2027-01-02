import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { IconChevronDown, IconChevronUp, IconLoader2, IconX } from "@tabler/icons-react";
import EntityLink from "@components/ui/EntityLink";
import StatusBadge from "@components/ui/StatusBadge";
import { MediaPreviewGallery } from "@components/ui/MediaPreview";
import machineryFuelApi from "@store/api/machineryFuel.api";
import machineryApi from "@store/api/machinery.api";
import siteApi from "@store/api/site.api";
import projectApi from "@store/api/project.api";
import employeeApi from "@store/api/employee.api";
import { extractList } from "@utils/api.utils";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";
import { extractApiError } from "@utils/error.handlers";
import { formatFuelInr, formatLitres } from "../fuel.constants";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_KEY_RE = /(At|Date)$/;
const LITRES_KEY_RE = /Litres$/i;
const INR_KEY_RE = /Inr$/i;
const ENUM_BADGE_KEYS = new Set([
  "acknowledgement",
  "acknowledgementStatus",
  "kind",
  "method",
  "sourceType",
  "measurementMethod",
  "reviewStatus",
  "resolution",
  "entryType",
]);

const HIDDEN_KEYS = new Set([
  "id",
  "companyId",
  "version",
  "replayed",
  "status",
  "ledgerEntryId",
  "declaredPayload",
]);

const LABEL_MAP = {
  storageId: "Storage",
  sourceStorageId: "Source Storage",
  destinationStorageId: "Destination Storage",
  projectId: "Project",
  siteId: "Site",
  destinationSiteId: "Destination Site",
  machineId: "Machine",
  departmentId: "Department",
  allocationId: "Allocation",
  employeeId: "Employee",
  recipientEmployeeId: "Recipient",
  operatorEmployeeId: "Operator",
  authorEmployeeId: "Recorded By",
  requesterPrincipalId: "Requested By",
  actorPrincipalId: "Recorded By",
  reviewedByPrincipalId: "Reviewed By",
  decidedByPrincipalId: "Decided By",
  countedByPrincipalId: "Counted By",
  raisedByPrincipalId: "Raised By",
  createdByPrincipalId: "Created By",
  updatedByPrincipalId: "Updated By",
  dispatchedByPrincipalId: "Dispatched By",
  receivedByPrincipalId: "Received By",
  returnedByPrincipalId: "Returned By",
  closedByPrincipalId: "Closed By",
  cancelledByPrincipalId: "Cancelled By",
  acknowledgedByPrincipalId: "Acknowledged By",
  requestId: "Fuel Request",
  issueId: "Fuel Issue",
  countId: "Stock Count",
  targetLedgerEntryId: "Target Ledger Entry",
  linkedAdjustmentId: "Linked Adjustment",
  linkedReversalId: "Linked Reversal",
  linkedReturnId: "Linked Return",
  maintenanceEpisodeId: "Maintenance Episode",
  recipientNameText: "Recipient Name",
  externalVendorText: "Vendor",
  externalReferenceText: "External Reference",
  workLocationText: "Work Location",
  reasonText: "Reason",
  closureNote: "Closure Note",
  resolutionNote: "Resolution Note",
  decisionNote: "Decision Note",
  reviewNote: "Review Note",
  purposeText: "Purpose",
  receivedFromText: "Received From",
};

const STORAGE_KEYS = new Set(["storageId", "sourceStorageId", "destinationStorageId"]);
const SITE_KEYS = new Set(["siteId", "destinationSiteId"]);
const PROJECT_KEYS = new Set(["projectId"]);
const MACHINE_KEYS = new Set(["machineId"]);
const EMPLOYEE_ID_KEYS = new Set([
  "employeeId",
  "recipientEmployeeId",
  "operatorEmployeeId",
  "authorEmployeeId",
]);
const PRINCIPAL_KEYS = new Set([
  "requesterPrincipalId",
  "actorPrincipalId",
  "reviewedByPrincipalId",
  "decidedByPrincipalId",
  "countedByPrincipalId",
  "raisedByPrincipalId",
  "createdByPrincipalId",
  "updatedByPrincipalId",
  "dispatchedByPrincipalId",
  "receivedByPrincipalId",
  "returnedByPrincipalId",
  "closedByPrincipalId",
  "cancelledByPrincipalId",
  "acknowledgedByPrincipalId",
]);

// Session-scoped cache so opening multiple drawers never re-fetches the same entity.
const entityCache = {
  storages: new Map(),
  sites: new Map(),
  projects: new Map(),
  machines: new Map(),
  employees: new Map(),
  principals: new Map(),
  employeesLoaded: false,
};

const formatNamedEntity = (item) => {
  if (!item) return null;
  const name = item.name || item.displayName || item.title;
  const code = item.code || item.employeeCode;
  if (name && code) return `${name} (${code})`;
  return name || code || null;
};

function labelForKey(key) {
  if (LABEL_MAP[key]) return LABEL_MAP[key];
  return formatText(
    key
      .replace(/Id$/, "")
      .replace(/([A-Z])/g, " $1")
      .trim()
  );
}

function collectDocuments(record) {
  const docs = [];
  if (!record || typeof record !== "object") return docs;
  const pushDoc = (label, d) => {
    if (!d?.url) return;
    docs.push({
      key: `${label}-${d.documentId || d.url}`,
      label,
      fileName: d.originalFileName || d.fileName || label,
      contentType: d.contentType || "",
      url: d.url,
    });
  };
  const singleKeys = [
    ["Hour Meter", "hourMeterPhotoDocument"],
    ["Odometer", "odometerPhotoDocument"],
    ["Full Tank", "fullTankEvidenceDocument"],
    ["Pre-Fill Level", "preFillLevelPhotoDocument"],
    ["Post-Fill Level", "postFillLevelPhotoDocument"],
    ["Photo", "photoDocument"],
  ];
  for (const [label, k] of singleKeys) {
    if (record[k]) pushDoc(label, record[k]);
  }
  const listKeys = [
    ["Evidence", "evidenceDocuments"],
    ["Receipt Slip", "receiptSlipDocuments"],
    ["Photo", "photoDocuments"],
    ["Dispenser Photo", "dispenserPhotoDocuments"],
  ];
  for (const [label, k] of listKeys) {
    if (Array.isArray(record[k])) {
      record[k].forEach((d, idx) => pushDoc(`${label} ${idx + 1}`, d));
    }
  }
  return docs;
}

export default function FuelDetailDrawer({
  isOpen,
  onClose,
  title = "Fuel Record Details",
  subtitle,
  loadDetail,
  recordKey,
}) {
  const [result, setResult] = useState({ loader: null, data: null, error: "" });
  const [lookupTick, setLookupTick] = useState(0);
  const [showTech, setShowTech] = useState(false);

  const { storages = [] } = useSelector((s) => s.machineryFuel || {});
  const { machines = [] } = useSelector((s) => s.machinery || {});
  const { sitesData } = useSelector((s) => s.site || {});
  const { projectsData } = useSelector((s) => s.project || {});
  const { employeesData } = useSelector((s) => s.employee || {});

  const reduxSites = useMemo(() => extractList(sitesData), [sitesData]);
  const reduxProjects = useMemo(() => extractList(projectsData), [projectsData]);
  const reduxEmployees = useMemo(() => extractList(employeesData), [employeesData]);

  // Seed cache from Redux store whenever available (zero extra requests).
  useEffect(() => {
    storages.forEach((s) => {
      if (s?.id) entityCache.storages.set(s.id, formatNamedEntity(s));
    });
    machines.forEach((m) => {
      if (m?.id) entityCache.machines.set(m.id, formatNamedEntity(m));
    });
    reduxSites.forEach((s) => {
      if (s?.id) entityCache.sites.set(s.id, formatNamedEntity(s));
    });
    reduxProjects.forEach((p) => {
      if (p?.id) entityCache.projects.set(p.id, formatNamedEntity(p));
    });
    reduxEmployees.forEach((e) => {
      if (e?.id) entityCache.employees.set(e.id, formatNamedEntity(e));
      if (e?.principalId) entityCache.principals.set(e.principalId, formatNamedEntity(e));
    });
  }, [storages, machines, reduxSites, reduxProjects, reduxEmployees]);

  useEffect(() => {
    if (!isOpen || !loadDetail) return undefined;
    let cancelled = false;
    loadDetail()
      .then((res) => {
        if (cancelled) return;
        const payload = res?.data?.data ?? res?.data;
        setResult({ loader: loadDetail, data: payload ?? null, error: "" });
      })
      .catch((err) => {
        if (cancelled) return;
        setResult({
          loader: loadDetail,
          data: null,
          error: extractApiError(err, "Failed to load details"),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, loadDetail]);

  const loading = isOpen && Boolean(loadDetail) && result.loader !== loadDetail;
  const data = loading ? null : result.data;
  const error = loading ? "" : result.error;
  const primary = recordKey && data?.[recordKey] ? data[recordKey] : data;

  // Fetch any missing entity names referenced by UUIDs in the loaded record.
  useEffect(() => {
    if (!isOpen || !primary || typeof primary !== "object") return undefined;
    let cancelled = false;
    const tasks = [];

    const checkAndFetch = (val, cacheMap, fetcher, extract) => {
      if (!val || typeof val !== "string" || !UUID_RE.test(val) || cacheMap.has(val)) return;
      cacheMap.set(val, null); // in-flight sentinel
      tasks.push(
        fetcher(val)
          .then((res) => {
            const label = formatNamedEntity(extract(res));
            if (label) cacheMap.set(val, label);
          })
          .catch(() => {})
      );
    };

    for (const [k, v] of Object.entries(primary)) {
      if (STORAGE_KEYS.has(k)) {
        checkAndFetch(v, entityCache.storages, machineryFuelApi.getStorageApi, (r) => r?.data?.storage ?? r?.data);
      } else if (SITE_KEYS.has(k)) {
        checkAndFetch(v, entityCache.sites, siteApi.getSiteDetailsApi, (r) => r?.data?.site ?? r?.data);
      } else if (PROJECT_KEYS.has(k)) {
        checkAndFetch(v, entityCache.projects, projectApi.getProjectDetailsApi, (r) => r?.data?.project ?? r?.data);
      } else if (MACHINE_KEYS.has(k)) {
        checkAndFetch(v, entityCache.machines, machineryApi.getMachineDetailsApi, (r) => r?.data?.machine ?? r?.data);
      } else if (EMPLOYEE_ID_KEYS.has(k)) {
        checkAndFetch(v, entityCache.employees, employeeApi.getEmployeeDetailsApi, (r) => r?.data?.employee ?? r?.data);
      } else if (PRINCIPAL_KEYS.has(k) && v && UUID_RE.test(v) && !entityCache.principals.has(v)) {
        if (!entityCache.employeesLoaded) {
          entityCache.employeesLoaded = true;
          tasks.push(
            employeeApi
              .listEmployeesApi({ limit: 100 })
              .then((res) => {
                const list = extractList(res?.data, "items");
                list.forEach((e) => {
                  const lbl = formatNamedEntity(e);
                  if (e?.id && lbl) entityCache.employees.set(e.id, lbl);
                  if (e?.principalId && lbl) entityCache.principals.set(e.principalId, lbl);
                });
              })
              .catch(() => {})
          );
        }
      }
    }

    if (tasks.length === 0) return undefined;
    Promise.all(tasks).then(() => {
      if (!cancelled) setLookupTick((t) => t + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, primary]);

  if (!isOpen) return null;

  const docs = collectDocuments(primary);

  const renderValue = (key, val) => {
    if (key === "storageId" && primary?.storage) {
      const lbl = formatNamedEntity(primary.storage);
      if (lbl) return lbl;
    }
    if (key === "machineId" && primary?.machine) {
      const lbl = formatNamedEntity(primary.machine);
      if (lbl) return <EntityLink type="machine" id={val}>{lbl}</EntityLink>;
    }
    if (key === "siteId" && primary?.site) {
      const lbl = formatNamedEntity(primary.site);
      if (lbl) return <EntityLink type="site" id={val}>{lbl}</EntityLink>;
    }
    if (key === "projectId" && primary?.project) {
      const lbl = formatNamedEntity(primary.project);
      if (lbl) return <EntityLink type="project" id={val}>{lbl}</EntityLink>;
    }
    if (key === "requestId" && data?.request?.requestCode) {
      return data.request.requestCode;
    }
    if (key === "issueId" && data?.issue?.issueCode) {
      return data.issue.issueCode;
    }

    if (typeof val === "string" && UUID_RE.test(val)) {
      if (STORAGE_KEYS.has(key)) {
        return entityCache.storages.get(val) || null;
      }
      if (SITE_KEYS.has(key)) {
        const lbl = entityCache.sites.get(val);
        return lbl ? <EntityLink type="site" id={val}>{lbl}</EntityLink> : null;
      }
      if (PROJECT_KEYS.has(key)) {
        const lbl = entityCache.projects.get(val);
        return lbl ? <EntityLink type="project" id={val}>{lbl}</EntityLink> : null;
      }
      if (MACHINE_KEYS.has(key)) {
        const lbl = entityCache.machines.get(val);
        return lbl ? <EntityLink type="machine" id={val}>{lbl}</EntityLink> : null;
      }
      if (EMPLOYEE_ID_KEYS.has(key)) {
        const lbl = entityCache.employees.get(val);
        return lbl ? <EntityLink type="employee" id={val}>{lbl}</EntityLink> : null;
      }
      if (PRINCIPAL_KEYS.has(key)) {
        return entityCache.principals.get(val) || null;
      }
      return null; // Never dump raw UUID strings into primary summary
    }

    if (typeof val === "boolean") return val ? "Yes" : "No";
    if (LITRES_KEY_RE.test(key)) return formatLitres(val);
    if (INR_KEY_RE.test(key)) return formatFuelInr(val);
    if (ENUM_BADGE_KEYS.has(key) && typeof val === "string") {
      return <StatusBadge label={formatText(val)} tone="slate" size="xs" />;
    }
    if (DATE_KEY_RE.test(key) && typeof val === "string") {
      return formatDate(val, "shortTime") || val;
    }
    if (typeof val === "object") {
      return formatNamedEntity(val) || null;
    }
    return String(val);
  };

  void lookupTick;

  const rows =
    primary && typeof primary === "object"
      ? Object.entries(primary)
          .filter(([k, v]) => {
            if (v === null || v === undefined || v === "") return false;
            if (typeof v === "function") return false;
            if (HIDDEN_KEYS.has(k)) return false;
            if (
              k.endsWith("Document") ||
              k.endsWith("Documents") ||
              k.endsWith("DocumentIds") ||
              k.endsWith("DocumentId")
            ) {
              return false;
            }
            if (typeof v === "object" && !formatNamedEntity(v)) return false;
            return true;
          })
          .map(([k, v]) => ({ key: k, label: labelForKey(k), content: renderValue(k, v) }))
          .filter((row) => row.content !== null && row.content !== "—")
      : [];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        className="motion-popover-enter relative z-10 flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-xl dark:border-slate-700/60 dark:bg-[#1C2536]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-700/60">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-slate-900 dark:text-white">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <IconX size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400">
              <IconLoader2 size={16} className="animate-spin" />
              <span>Loading details...</span>
            </div>
          ) : error ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              {error}
            </div>
          ) : !primary ? (
            <p className="text-xs text-slate-400">No record found.</p>
          ) : (
            <>
              {primary.status && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500">Status</span>
                  <StatusBadge label={formatText(primary.status)} tone="indigo" size="xs" />
                </div>
              )}

              <dl className="divide-y divide-slate-100 text-xs dark:divide-slate-700/60">
                {rows.map((row) => (
                  <div key={row.key} className="flex items-start justify-between gap-4 py-2.5">
                    <dt className="shrink-0 font-medium text-slate-500 dark:text-slate-400">
                      {row.label}
                    </dt>
                    <dd className="min-w-0 break-words text-right font-medium text-slate-800 dark:text-slate-100">
                      {row.content}
                    </dd>
                  </div>
                ))}
              </dl>

              {docs.length > 0 && (
                <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-slate-700/60">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Attached Evidence &amp; Photos ({docs.length})
                  </h3>
                  <MediaPreviewGallery items={docs} size="sm" columnsClass="grid-cols-2" />
                </div>
              )}

              {/* Collapsible Technical Reference (keeps primary view UUID-free) */}
              {(primary.id || primary.version != null) && (
                <div className="border-t border-slate-100 pt-3 dark:border-slate-700/60">
                  <button
                    type="button"
                    onClick={() => setShowTech((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <span>Technical Reference</span>
                    {showTech ? <IconChevronUp size={13} /> : <IconChevronDown size={13} />}
                  </button>
                  {showTech && (
                    <dl className="mt-2 space-y-1 rounded-lg bg-slate-50 p-3 font-mono text-[11px] text-slate-500 dark:bg-slate-800/40 dark:text-slate-400">
                      {primary.id && (
                        <div className="flex justify-between gap-3">
                          <dt>ID</dt>
                          <dd className="truncate">{primary.id}</dd>
                        </div>
                      )}
                      {primary.version != null && (
                        <div className="flex justify-between gap-3">
                          <dt>Version</dt>
                          <dd>{primary.version}</dd>
                        </div>
                      )}
                    </dl>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
