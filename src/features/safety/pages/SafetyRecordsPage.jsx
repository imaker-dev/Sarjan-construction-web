import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  IconCalendar,
  IconCheck,
  IconClipboardList,
  IconEye,
  IconFileAlert,
  IconFileText,
  IconList,
  IconPlus,
  IconSettings,
  IconX,
} from "@tabler/icons-react";
import { toast } from "sonner";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import SlidingTabs from "@components/ui/SlidingTabs";
import DataTable from "@components/ui/DataTable";
import ListFilterBar from "@components/ui/ListFilterBar";
import ModalBasic from "@components/ui/ModalBasic";
import RefreshButton from "@components/ui/RefreshButton";
import StatusBadge from "@components/ui/StatusBadge";
import { InputField } from "@components/fields/InputField";
import { DateMonthPicker } from "@components/fields/DateMonthPicker";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import SafetyReportsCalendar from "../components/SafetyReportsCalendar";
import UploadCalendarMatrix from "../components/UploadCalendarMatrix";
import SiteDocumentPreviewModal from "../components/SiteDocumentPreviewModal";
import safetyRecordsApi from "@store/api/safetyRecords.api";
import { listSites } from "@store/slices/site.slice";
import { useAccess } from "@hooks/useAccess";
import { PERMISSIONS } from "@constants/permissions";
import { ROUTES } from "@constants/routes";
import { extractList } from "@utils/api.utils";
import { formatDate, getCurrentMonth, getTodayIsoDate } from "@utils/date.utils";
import { extractApiError } from "@utils/error.handlers";
import { formatText } from "@utils/text.utils";

const STATUS_TONE = {
  DRAFT: "slate",
  SUBMITTED: "amber",
  UNDER_REVIEW: "indigo",
  RETURNED: "rose",
  ACCEPTED: "emerald",
  ACTIVE: "emerald",
  RETIRED: "slate",
};

const toItems = (res) => {
  const payload = res?.data?.data ?? res?.data;
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.records)) return payload.records;
  if (Array.isArray(payload?.requirements)) return payload.requirements;
  if (Array.isArray(payload?.recordTypes)) return payload.recordTypes;
  return [];
};

export default function SafetyRecordsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { can, isCompanyAdmin } = useAccess();
  const canConfigure =
    isCompanyAdmin || can({ permissions: [PERMISSIONS.SAFETY.RECORD_CONFIGURE] });

  const { sitesData } = useSelector((state) => state.site);
  const sites = useMemo(() => extractList(sitesData), [sitesData]);

  const [tab, setTab] = useState("records");
  const [loading, setLoading] = useState(false);

  // Records state
  const [records, setRecords] = useState([]);
  const [recordSearch, setRecordSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [siteFilter, setSiteFilter] = useState("");
  const [workDateFilter, setWorkDateFilter] = useState("");
  const [reportsView, setReportsView] = useState("calendar");
  const [reportsMonth, setReportsMonth] = useState(getCurrentMonth());
  const [selectedSiteDoc, setSelectedSiteDoc] = useState(null);

  const openDayPage = useCallback(
    (dateStr) => {
      if (!dateStr) return;
      const qs = new URLSearchParams({ date: dateStr });
      if (siteFilter) qs.set("siteId", siteFilter);
      if (statusFilter !== "ALL") qs.set("status", statusFilter);
      navigate(`${ROUTES.SAFETY.RECORD_DAY}?${qs.toString()}`);
    },
    [navigate, siteFilter, statusFilter],
  );

  const openRecordDetails = useCallback(
    (row) => {
      if (!row?.id) return;
      navigate(`${ROUTES.SAFETY.RECORD_DETAILS}?recordId=${row.id}`, {
        state: { record: row },
      });
    },
    [navigate],
  );

  // Record Types state
  const [recordTypes, setRecordTypes] = useState([]);
  const [typeStatusFilter, setTypeStatusFilter] = useState("ALL");
  const [typeModalOpen, setTypeModalOpen] = useState(false);
  const [typeForm, setTypeForm] = useState({
    key: "",
    name: "",
    description: "",
    requireSafetyVerification: true,
  });

  // Requirements state
  const [requirements, setRequirements] = useState([]);
  const [reqSiteId, setReqSiteId] = useState("");
  const [reqModalOpen, setReqModalOpen] = useState(false);
  const [reqForm, setReqForm] = useState({
    siteId: "",
    recordTypeId: "",
    effectiveFrom: getTodayIsoDate(),
  });

  // Missing report state
  const [missingSiteId, setMissingSiteId] = useState("");
  const [missingDate, setMissingDate] = useState(getTodayIsoDate());
  const [missingRows, setMissingRows] = useState([]);

  // Monthly upload calendar state
  const [calendarSiteId, setCalendarSiteId] = useState("");
  const [calendarMonth, setCalendarMonth] = useState(getCurrentMonth());
  const [calendarSearch, setCalendarSearch] = useState("");
  const [calendarRows, setCalendarRows] = useState([]);
  const [calendarDaysInMonth, setCalendarDaysInMonth] = useState(null);

  useEffect(() => {
    dispatch(listSites());
  }, [dispatch]);

  const activeSiteId = reqSiteId || sites[0]?.id || "";
  const activeMissingSiteId = missingSiteId || sites[0]?.id || "";
  const activeCalendarSiteId = calendarSiteId || sites[0]?.id || "";

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      const monthRange = (() => {
        if (reportsView !== "calendar" || !/^\d{4}-\d{2}$/.test(reportsMonth)) {
          return {};
        }
        const [y, m] = reportsMonth.split("-").map(Number);
        const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
        return {
          workDateFrom: `${reportsMonth}-01`,
          workDateTo: `${reportsMonth}-${String(lastDay).padStart(2, "0")}`,
        };
      })();
      const res = await safetyRecordsApi.listRecordsApi({
        limit: 100,
        ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
        ...(siteFilter ? { siteId: siteFilter } : {}),
        ...(workDateFilter ? { workDate: workDateFilter } : monthRange),
      });
      setRecords(toItems(res));
    } catch (err) {
      toast.error(extractApiError(err, "Failed to load safety reports"));
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, siteFilter, workDateFilter, reportsView, reportsMonth]);

  const loadRecordTypes = useCallback(async () => {
    if (!canConfigure) return;
    setLoading(true);
    try {
      const res = await safetyRecordsApi.listRecordTypesApi({
        limit: 100,
        ...(typeStatusFilter !== "ALL" ? { status: typeStatusFilter } : {}),
      });
      setRecordTypes(toItems(res));
    } catch (err) {
      toast.error(extractApiError(err, "Failed to load record types"));
      setRecordTypes([]);
    } finally {
      setLoading(false);
    }
  }, [canConfigure, typeStatusFilter]);

  const loadRequirements = useCallback(async () => {
    if (!activeSiteId) return;
    setLoading(true);
    try {
      const res = await safetyRecordsApi.listRequirementsApi(activeSiteId);
      setRequirements(toItems(res));
    } catch (err) {
      toast.error(extractApiError(err, "Failed to load requirements"));
      setRequirements([]);
    } finally {
      setLoading(false);
    }
  }, [activeSiteId]);

  const loadMissing = useCallback(async () => {
    if (!activeMissingSiteId || !missingDate) return;
    setLoading(true);
    try {
      const res = await safetyRecordsApi.getMissingRecordsApi(
        activeMissingSiteId,
        missingDate,
      );
      const payload = res?.data?.data ?? res?.data;
      const expectations = Array.isArray(payload?.expectations)
        ? payload.expectations
        : toItems(res);
      const configured = payload?.configured !== false;
      setMissingRows(
        expectations.map((m) => ({ ...m, configured: m.configured ?? configured })),
      );
    } catch (err) {
      toast.error(extractApiError(err, "Failed to load missing report"));
      setMissingRows([]);
    } finally {
      setLoading(false);
    }
  }, [activeMissingSiteId, missingDate]);

  const loadCalendar = useCallback(async () => {
    if (!activeCalendarSiteId || !calendarMonth) return;
    setLoading(true);
    try {
      const res = await safetyRecordsApi.getCalendarApi({
        siteId: activeCalendarSiteId,
        month: calendarMonth,
        ...(calendarSearch.trim() ? { search: calendarSearch.trim() } : {}),
        limit: 100,
      });
      const payload = res?.data?.data ?? res?.data;
      setCalendarDaysInMonth(payload?.daysInMonth ?? null);
      setCalendarRows(toItems(res));
    } catch (err) {
      toast.error(extractApiError(err, "Failed to load upload calendar"));
      setCalendarRows([]);
    } finally {
      setLoading(false);
    }
  }, [activeCalendarSiteId, calendarMonth, calendarSearch]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      if (tab === "records") loadRecords();
      else if (tab === "types") loadRecordTypes();
      else if (tab === "requirements") loadRequirements();
      else if (tab === "missing") loadMissing();
      else if (tab === "calendar") loadCalendar();
    });
    return () => {
      active = false;
    };
  }, [tab, loadRecords, loadRecordTypes, loadRequirements, loadMissing, loadCalendar]);

  const filteredRecords = useMemo(() => {
    const term = recordSearch.trim().toLowerCase();
    if (!term) return records;
    return records.filter((r) =>
      `${r.code || ""} ${r.recordTypeName || ""} ${r.workActivity || ""} ${r.zone || ""}`
        .toLowerCase()
        .includes(term),
    );
  }, [records, recordSearch]);

  const siteOptions = useMemo(
    () => [
      { label: "All Sites", value: "" },
      ...sites.map((s) => ({
        label: s.code ? `${s.name} (${s.code})` : s.name || s.id,
        value: s.id,
      })),
    ],
    [sites],
  );

  const handleCreateRecordType = async (e) => {
    e.preventDefault();
    const cleanKey = typeForm.key.trim().toLowerCase();
    if (!cleanKey || !typeForm.name.trim()) {
      toast.error("Key and Name are required");
      return;
    }
    if (!/^[a-z][a-z0-9-]{1,79}$/.test(cleanKey)) {
      toast.error("Key must start with a letter and use lowercase letters, digits, or hyphens only (e.g. daily-safety-checklist)");
      return;
    }
    try {
      await safetyRecordsApi.createRecordTypeApi({
        key: cleanKey,
        name: typeForm.name.trim(),
        ...(typeForm.description.trim()
          ? { description: typeForm.description.trim() }
          : {}),
        requireSafetyVerification: typeForm.requireSafetyVerification,
        descriptor: {
          fields: [
            {
              key: "summary",
              label: "Summary / Observations",
              type: "TEXT",
              required: true,
            },
          ],
        },
      });
      toast.success("Record type created as DRAFT");
      setTypeModalOpen(false);
      setTypeForm({
        key: "",
        name: "",
        description: "",
        requireSafetyVerification: true,
      });
      loadRecordTypes();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to create record type"));
    }
  };

  const handlePublishType = async (row) => {
    try {
      await safetyRecordsApi.publishRecordTypeApi(row.id, row.version ?? 0);
      toast.success("Record type published");
      loadRecordTypes();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to publish record type"));
    }
  };

  const handleRetireType = async (row) => {
    try {
      await safetyRecordsApi.retireRecordTypeApi(row.id, row.version ?? 0);
      toast.success("Record type retired");
      loadRecordTypes();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to retire record type"));
    }
  };

  const handleCreateRequirement = async (e) => {
    e.preventDefault();
    const targetSite = reqForm.siteId || activeSiteId;
    if (!targetSite || !reqForm.recordTypeId || !reqForm.effectiveFrom) {
      toast.error("Site, Record Type, and Effective Date are required");
      return;
    }
    try {
      await safetyRecordsApi.createRequirementApi({
        siteId: targetSite,
        recordTypeId: reqForm.recordTypeId,
        effectiveFrom: reqForm.effectiveFrom,
      });
      toast.success("Requirement created");
      setReqModalOpen(false);
      loadRequirements();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to create requirement"));
    }
  };

  const handleCloseRequirement = async (row) => {
    try {
      await safetyRecordsApi.closeRequirementApi(row.id, getTodayIsoDate());
      toast.success("Requirement closed");
      loadRequirements();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to close requirement"));
    }
  };

  const recordColumns = [
    {
      key: "code",
      header: "Report",
      className: "whitespace-nowrap",
      render: (r) => (
        <div className="leading-tight">
          <div className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
            {r.code || r.id?.slice(0, 8)}
          </div>
          <div className="text-[11.5px] text-slate-500 dark:text-slate-400">
            {r.recordTypeName || r.recordType?.name || "Safety Report"}
          </div>
        </div>
      ),
    },
    {
      key: "workDate",
      header: "Work Date",
      className: "whitespace-nowrap",
      render: (r) => (r.workDate ? formatDate(r.workDate) : "—"),
    },
    {
      key: "workActivity",
      header: "Activity / Area",
      render: (r) => (
        <span className="text-xs text-slate-700 dark:text-slate-200">
          {r.workActivity || r.zone || "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      className: "whitespace-nowrap",
      render: (r) => (
        <StatusBadge
          label={formatText(r.status || "DRAFT")}
          tone={STATUS_TONE[r.status] || "slate"}
          size="xs"
        />
      ),
    },
  ];

  const typeColumns = [
    {
      key: "name",
      header: "Record Type",
      className: "whitespace-nowrap",
      render: (t) => (
        <div className="leading-tight">
          <div className="font-medium text-slate-800 dark:text-slate-100">
            {t.name}
          </div>
          <div className="font-mono text-[11px] text-slate-400">{t.key}</div>
        </div>
      ),
    },
    {
      key: "requireSafetyVerification",
      header: "Verification",
      className: "whitespace-nowrap",
      render: (t) => (t.requireSafetyVerification ? "Required" : "Optional"),
    },
    {
      key: "status",
      header: "Status",
      className: "whitespace-nowrap",
      render: (t) => (
        <StatusBadge
          label={formatText(t.status || "DRAFT")}
          tone={STATUS_TONE[t.status] || "slate"}
          size="xs"
        />
      ),
    },
  ];

  const requirementColumns = [
    {
      key: "recordType",
      header: "Record Type",
      render: (req) =>
        req.recordType?.name || req.recordTypeName || req.recordTypeId,
    },
    {
      key: "effectiveFrom",
      header: "Effective From",
      className: "whitespace-nowrap",
      render: (req) => (req.effectiveFrom ? formatDate(req.effectiveFrom) : "—"),
    },
    {
      key: "effectiveTo",
      header: "Effective To",
      className: "whitespace-nowrap",
      render: (req) => (req.effectiveTo ? formatDate(req.effectiveTo) : "Active"),
    },
  ];

  const tabs = [
    { value: "records", label: "Safety Reports", icon: IconClipboardList },
    { value: "missing", label: "Missing Report", icon: IconFileAlert },
    { value: "calendar", label: "Upload Calendar", icon: IconCalendar },
    { value: "requirements", label: "Site Requirements", icon: IconFileText },
    ...(canConfigure
      ? [{ value: "types", label: "Record Types", icon: IconSettings }]
      : []),
  ];

  return (
    <div className="space-y-5">
      <PageHeaderBanner
        title="Safety Reports"
        subtitle="Review daily safety records, site requirements, and report type templates."
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SlidingTabs
          ariaLabel="Safety reports sections"
          value={tab}
          onChange={setTab}
          tabs={tabs}
        />

        <div className="flex items-center gap-2">
          {tab === "types" && canConfigure && (
            <button
              type="button"
              onClick={() => setTypeModalOpen(true)}
              className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
            >
              <IconPlus size={15} />
              <span>New Record Type</span>
            </button>
          )}
          {tab === "requirements" && canConfigure && (
            <button
              type="button"
              onClick={() => {
                setReqForm((p) => ({ ...p, siteId: activeSiteId }));
                loadRecordTypes();
                setReqModalOpen(true);
              }}
              className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
            >
              <IconPlus size={15} />
              <span>Add Requirement</span>
            </button>
          )}
          <RefreshButton
            loading={loading}
            onClick={() => {
              if (tab === "records") loadRecords();
              else if (tab === "types") loadRecordTypes();
              else if (tab === "missing") loadMissing();
              else if (tab === "calendar") loadCalendar();
              else loadRequirements();
            }}
            className="h-9 w-9 inline-flex items-center justify-center border border-slate-200 dark:border-slate-700/60"
          />
        </div>
      </div>

      {tab === "records" && (
        <div className="space-y-4">
          <ListFilterBar
            searchValue={recordSearch}
            onSearchChange={setRecordSearch}
            searchPlaceholder="Search report code, type, or activity..."
            filters={[
              {
                key: "status",
                value: statusFilter,
                onChange: setStatusFilter,
                options: [
                  { label: "All Statuses", value: "ALL" },
                  { label: "Draft", value: "DRAFT" },
                  { label: "Submitted", value: "SUBMITTED" },
                  { label: "Under Review", value: "UNDER_REVIEW" },
                  { label: "Returned", value: "RETURNED" },
                  { label: "Accepted", value: "ACCEPTED" },
                ],
              },
              {
                key: "siteId",
                value: siteFilter,
                onChange: setSiteFilter,
                options: siteOptions,
              },
            ]}
            extra={
              <div className="flex items-center gap-2">
                <div className="w-40">
                  <DateMonthPicker
                    mode="date"
                    compact
                    placeholder="Work date"
                    value={workDateFilter}
                    onChange={(e) => {
                      const nextDate = e.target.value;
                      setWorkDateFilter(nextDate);
                      if (nextDate && /^\d{4}-\d{2}-\d{2}$/.test(nextDate)) {
                        setReportsMonth(nextDate.slice(0, 7));
                      }
                    }}
                    ariaLabel="Filter by work date"
                  />
                </div>
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800/80">
                  <button
                    type="button"
                    onClick={() => setReportsView("calendar")}
                    aria-label="Calendar view"
                    title="Calendar view"
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition ${
                      reportsView === "calendar"
                        ? "bg-white text-indigo-600 shadow-sm dark:bg-slate-700 dark:text-indigo-300"
                        : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                    }`}
                  >
                    <IconCalendar size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportsView("table")}
                    aria-label="Table view"
                    title="Table view"
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition ${
                      reportsView === "table"
                        ? "bg-white text-indigo-600 shadow-sm dark:bg-slate-700 dark:text-indigo-300"
                        : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                    }`}
                  >
                    <IconList size={16} />
                  </button>
                </div>
              </div>
            }
            onClear={() => {
              setRecordSearch("");
              setStatusFilter("ALL");
              setSiteFilter("");
              setWorkDateFilter("");
            }}
            resultCount={filteredRecords.length}
            totalCount={records.length}
          />
          {reportsView === "calendar" ? (
            <SafetyReportsCalendar
              records={filteredRecords}
              month={reportsMonth}
              onMonthChange={(nextMonth) => {
                setReportsMonth(nextMonth);
                if (workDateFilter && !workDateFilter.startsWith(nextMonth)) {
                  setWorkDateFilter("");
                }
              }}
              loading={loading}
              selectedDate={workDateFilter}
              onSelectDate={openDayPage}
              activeStatus={statusFilter}
              onStatusClick={setStatusFilter}
            />
          ) : (
            <DataTable
              columns={recordColumns}
              data={filteredRecords}
              loading={loading}
              actions={[
                {
                  label: "View / Review",
                  icon: IconEye,
                  onClick: openRecordDetails,
                },
              ]}
              empty={{
                icon: IconClipboardList,
                title: "No safety reports found",
                description:
                  "Daily safety records submitted from sites will appear here.",
              }}
            />
          )}
        </div>
      )}

      {tab === "missing" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:max-w-2xl">
            <SelectField
              label="Site"
              options={siteOptions.filter((o) => o.value)}
              value={activeMissingSiteId}
              onChange={(e) => setMissingSiteId(e.target.value)}
            />
            <InputField
              type="date"
              label="Date"
              value={missingDate}
              onChange={(e) => setMissingDate(e.target.value)}
            />
          </div>
          <DataTable
            columns={[
              {
                key: "recordTypeName",
                header: "Expected Report Type",
                render: (m) =>
                  m.recordTypeName || m.name || m.recordType?.name || m.recordTypeId,
              },
              {
                key: "status",
                header: "Status",
                className: "whitespace-nowrap",
                render: (m) => {
                  const rowState = m.state || m.status || "MISSING";
                  return (
                    <StatusBadge
                      label={formatText(
                        m.configured === false ? "NOT_CONFIGURED" : rowState,
                      )}
                      tone={
                        rowState === "SUBMITTED" || rowState === "ACCEPTED"
                          ? "emerald"
                          : rowState === "RETURNED_PENDING"
                            ? "amber"
                            : m.configured === false
                              ? "slate"
                              : "rose"
                      }
                      size="xs"
                    />
                  );
                },
              },
            ]}
            data={missingRows}
            loading={loading}
            empty={{
              icon: IconFileAlert,
              title: "No missing reports",
              description:
                "All expected daily safety reports for this site and date are submitted.",
            }}
          />
        </div>
      )}

      {tab === "calendar" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <SelectField
              label="Site"
              options={siteOptions.filter((o) => o.value)}
              value={activeCalendarSiteId}
              onChange={(e) => setCalendarSiteId(e.target.value)}
            />
            <InputField
              type="month"
              label="Month"
              value={calendarMonth}
              onChange={(e) => setCalendarMonth(e.target.value)}
            />
            <InputField
              label="Search Employee"
              placeholder="Name or code..."
              value={calendarSearch}
              onChange={(e) => setCalendarSearch(e.target.value)}
            />
          </div>
          <UploadCalendarMatrix
            rows={calendarRows}
            month={calendarMonth}
            daysInMonth={calendarDaysInMonth}
            loading={loading}
            onSelectRecord={(recordId) => openRecordDetails({ id: recordId })}
            onSelectSiteDocument={(docRef) => setSelectedSiteDoc(docRef)}
          />
        </div>
      )}

      {tab === "requirements" && (
        <div className="space-y-4">
          <div className="max-w-xs">
            <SelectField
              label="Site"
              options={siteOptions.filter((o) => o.value)}
              value={activeSiteId}
              onChange={(e) => setReqSiteId(e.target.value)}
            />
          </div>
          <DataTable
            columns={requirementColumns}
            data={requirements}
            loading={loading}
            actions={
              canConfigure
                ? [
                    {
                      label: "Close Requirement",
                      icon: IconX,
                      hidden: (r) => Boolean(r.effectiveTo),
                      danger: true,
                      onClick: handleCloseRequirement,
                    },
                  ]
                : []
            }
            empty={{
              icon: IconFileText,
              title: "No requirements configured",
              description:
                "Add required daily safety report types for this site.",
            }}
          />
        </div>
      )}

      {tab === "types" && canConfigure && (
        <div className="space-y-4">
          <ListFilterBar
            filters={[
              {
                key: "typeStatus",
                value: typeStatusFilter,
                onChange: setTypeStatusFilter,
                options: [
                  { label: "All Statuses", value: "ALL" },
                  { label: "Draft", value: "DRAFT" },
                  { label: "Active", value: "ACTIVE" },
                  { label: "Retired", value: "RETIRED" },
                ],
              },
            ]}
            onClear={() => setTypeStatusFilter("ALL")}
            resultCount={recordTypes.length}
            totalCount={recordTypes.length}
          />
          <DataTable
            columns={typeColumns}
            data={recordTypes}
            loading={loading}
            actions={[
              {
                label: "Publish",
                icon: IconCheck,
                hidden: (t) => t.status !== "DRAFT",
                onClick: handlePublishType,
              },
              {
                label: "Retire",
                icon: IconX,
                hidden: (t) => t.status !== "ACTIVE",
                danger: true,
                onClick: handleRetireType,
              },
            ]}
            empty={{
              icon: IconSettings,
              title: "No record types",
              description: "Create a safety report type to get started.",
            }}
          />
        </div>
      )}

      <SiteDocumentPreviewModal
        isOpen={Boolean(selectedSiteDoc)}
        onClose={() => setSelectedSiteDoc(null)}
        siteId={activeCalendarSiteId}
        docRef={selectedSiteDoc}
      />

      <ModalBasic
        isOpen={typeModalOpen}
        onClose={() => setTypeModalOpen(false)}
        title="New Safety Record Type"
        size="md"
      >
        <form onSubmit={handleCreateRecordType} className="space-y-4 p-5">
          <InputField
            label="Key"
            required
            placeholder="e.g. daily-safety-checklist"
            value={typeForm.key}
            onChange={(e) => setTypeForm((p) => ({ ...p, key: e.target.value }))}
          />
          <InputField
            label="Name"
            required
            placeholder="e.g. Daily Safety Checklist"
            value={typeForm.name}
            onChange={(e) => setTypeForm((p) => ({ ...p, name: e.target.value }))}
          />
          <TextareaField
            label="Description"
            rows={2}
            placeholder="Optional description"
            value={typeForm.description}
            onChange={(e) =>
              setTypeForm((p) => ({ ...p, description: e.target.value }))
            }
          />
          <label className="flex cursor-pointer items-center gap-2 text-xs">
            <input
              type="checkbox"
              className="form-checkbox"
              checked={typeForm.requireSafetyVerification}
              onChange={(e) =>
                setTypeForm((p) => ({
                  ...p,
                  requireSafetyVerification: e.target.checked,
                }))
              }
            />
            <span>Require Safety verification before acceptance</span>
          </label>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700/60">
            <button
              type="button"
              onClick={() => setTypeModalOpen(false)}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Create Draft
            </button>
          </div>
        </form>
      </ModalBasic>

      <ModalBasic
        isOpen={reqModalOpen}
        onClose={() => setReqModalOpen(false)}
        title="Add Site Safety Requirement"
        size="md"
      >
        <form onSubmit={handleCreateRequirement} className="space-y-4 p-5">
          <SelectField
            label="Site"
            required
            options={siteOptions.filter((o) => o.value)}
            value={reqForm.siteId || activeSiteId}
            onChange={(e) => setReqForm((p) => ({ ...p, siteId: e.target.value }))}
          />
          <SelectField
            label="Record Type"
            required
            options={recordTypes
              .filter((t) => t.status === "ACTIVE")
              .map((t) => ({ label: t.name, value: t.id }))}
            value={reqForm.recordTypeId}
            onChange={(e) =>
              setReqForm((p) => ({ ...p, recordTypeId: e.target.value }))
            }
          />
          <InputField
            type="date"
            label="Effective From"
            required
            value={reqForm.effectiveFrom}
            onChange={(e) =>
              setReqForm((p) => ({ ...p, effectiveFrom: e.target.value }))
            }
          />
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700/60">
            <button
              type="button"
              onClick={() => setReqModalOpen(false)}
              className="btn btn-outline btn-sm"
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Save Requirement
            </button>
          </div>
        </form>
      </ModalBasic>
    </div>
  );
}
