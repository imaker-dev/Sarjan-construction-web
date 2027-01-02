import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  IconBox,
  IconBuilding,
  IconCalendar,
  IconChevronLeft,
  IconChevronRight,
  IconClock,
  IconDroplet,
  IconEdit,
  IconExternalLink,
  IconEye,
  IconFileText,
  IconFlame,
  IconGauge,
  IconHistory,
  IconId,
  IconLayersSubtract,
  IconMapPin,
  IconPaperclip,
  IconPhoto,
  IconPlus,
  IconQrcode,
  IconSearch,
  IconSettings,
  IconShieldCheck,
  IconTractor,
  IconTruck,
  IconUser,
  IconUsersGroup,
  IconBolt,
} from "@tabler/icons-react";
import { toast } from "sonner";
import DataTable from "@components/ui/DataTable";
import SlidingTabs from "@components/ui/SlidingTabs";
import ListFilterBar from "@components/ui/ListFilterBar";
import ModalBasic from "@components/ui/ModalBasic";
import RefreshButton from "@components/ui/RefreshButton";
import StatCard from "@components/ui/StatCard";
import StatusBadge from "@components/ui/StatusBadge";
import PermissionLock from "@components/ui/PermissionLock";
import { InputField } from "@components/fields/InputField";
import { listMachines } from "@store/slices/machinery.slice";
import { listSites } from "@store/slices/site.slice";
import { extractList } from "@utils/api.utils";
import machineryApi from "@store/api/machinery.api";
import useAccess from "@hooks/useAccess";
import { PERMISSIONS } from "@constants/permissions";
import { ROUTES } from "@constants/routes";
import { MACHINE_STATUS_TONES, OWNERSHIP_TYPE_OPTIONS, REGISTER_STATE_TONES } from "../machinery.constants";
import { extractApiError } from "@utils/error.handlers";
import { formatText } from "@utils/text.utils";
import { formatDate } from "@utils/date.utils";
import { openMediaPreview } from "@utils/mediaPreview.utils";

const STATUS_OPTIONS = [
  { value: "ALL", label: "All Statuses" },
  { value: "DRAFT", label: "Draft" },
  { value: "SUBMITTED", label: "Submitted" },
  { value: "UNDER_REVIEW", label: "Under Review" },
  { value: "RETURNED", label: "Returned" },
  { value: "REGISTERED", label: "Registered" },
  { value: "CANCELLED", label: "Cancelled" },
];

export default function SiteMachinesPanel({ siteId: fixedSiteId = null }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { can } = useAccess();
  const canCreate = can({ permissions: [PERMISSIONS.MACHINERY.MACHINE_CREATE] });
  const canManage = can({ permissions: [PERMISSIONS.MACHINERY.MACHINE_MANAGE] });

  const { machines, machinesNextCursor, isLoadingMachines } = useSelector(
    (state) => state.machinery
  );
  const { sitesData } = useSelector((state) => state.site);
  const sites = extractList(sitesData);

  const [siteFilter, setSiteFilter] = useState(fixedSiteId || "ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [ownershipFilter, setOwnershipFilter] = useState("ALL");
  const [searchTerm, setSearchTerm] = useState("");

  // QR Scan / Serial Lookup modal
  const [scanOpen, setScanOpen] = useState(false);
  const [qrInput, setQrInput] = useState("");
  const [serialInput, setSerialInput] = useState("");
  const [scanLoading, setScanLoading] = useState(false);
  const [lookupResults, setLookupResults] = useState([]);

  // Multi-photo lightbox & inline row expansion
  const [galleryModal, setGalleryModal] = useState({ open: false, machine: null, index: 0 });
  const [expandedMachineId, setExpandedMachineId] = useState(null);
  const [expandedTabById, setExpandedTabById] = useState({});

  const toggleExpandRow = useCallback((machineId) => {
    setExpandedMachineId((prev) => (prev === machineId ? null : machineId));
  }, []);

  const setExpandedTab = useCallback((machineId, tab) => {
    setExpandedTabById((prev) => ({ ...prev, [machineId]: tab }));
  }, []);

  useEffect(() => {
    if (!fixedSiteId && !sites.length) {
      dispatch(listSites());
    }
  }, [dispatch, fixedSiteId, sites.length]);

  const effectiveSiteId = fixedSiteId || (siteFilter !== "ALL" ? siteFilter : undefined);

  const loadMachines = useCallback(
    (cursor = null) => {
      dispatch(
        listMachines({
          append: Boolean(cursor),
          ...(cursor ? { cursor } : {}),
          ...(effectiveSiteId ? { siteId: effectiveSiteId } : {}),
          ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
          limit: 50,
        })
      );
    },
    [dispatch, effectiveSiteId, statusFilter]
  );

  useEffect(() => {
    loadMachines();
  }, [loadMachines]);

  const filteredMachines = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return machines.filter((m) => {
      if (ownershipFilter !== "ALL" && m.ownershipType !== ownershipFilter) return false;
      if (!q) return true;
      return [
        m.code,
        m.name,
        m.manufacturer,
        m.model,
        m.serialNumber,
        m.registrationNumber,
        m.subcategory,
        m.category?.name,
        m.site?.name,
        m.supplier?.name,
        m.rentalVendor?.name,
        m.providingVendor?.name,
        m.providingContractor?.name,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [machines, ownershipFilter, searchTerm]);

  const handleScanQr = async (e) => {
    e.preventDefault();
    if (!qrInput.trim()) return;
    setScanLoading(true);
    try {
      const res = await machineryApi.scanQrApi(qrInput.trim());
      const m = res.data?.machine || res.data;
      if (m?.id) {
        setScanOpen(false);
        setQrInput("");
        navigate(`${ROUTES.MACHINERY.DETAILS}?machineId=${m.id}`);
      }
    } catch (err) {
      toast.error(extractApiError(err, "QR code not found or you do not have access to this machine"));
    } finally {
      setScanLoading(false);
    }
  };

  const handleLookupSerial = async (e) => {
    e.preventDefault();
    if (!serialInput.trim()) return;
    setScanLoading(true);
    try {
      const res = await machineryApi.lookupMachinesApi({ serial: serialInput.trim(), limit: 20 });
      const items = res.data?.items || res.data?.machines || (Array.isArray(res.data) ? res.data : []);
      setLookupResults(items);
      if (!items.length) toast.info("No matching machines found");
    } catch (err) {
      toast.error(extractApiError(err, "Lookup failed"));
    } finally {
      setScanLoading(false);
    }
  };

  const columns = useMemo(
    () => [
      {
        key: "name",
        header: "Machine",
        render: (m) => {
          const urls = m.photoUrls?.length
            ? m.photoUrls
            : m.primaryPhotoUrl
            ? [m.primaryPhotoUrl]
            : [];
          const photoCount = urls.length;
          return (
            <div className="flex items-center gap-3 min-w-[200px]">
              {m.primaryPhotoUrl ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setGalleryModal({ open: true, machine: m, index: 0 });
                  }}
                  title={`Preview ${photoCount} photo${photoCount === 1 ? "" : "s"}`}
                  aria-label={`Preview ${photoCount} photo${photoCount === 1 ? "" : "s"} for ${m.name}`}
                  className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 hover:ring-2 hover:ring-primary-400 transition"
                >
                  <img
                    src={m.primaryPhotoUrl}
                    alt={m.name}
                    className="h-full w-full object-cover"
                  />
                  {photoCount > 1 && (
                    <span className="absolute bottom-0 right-0 flex items-center gap-0.5 rounded-tl bg-slate-900/80 px-1 py-0.5 text-[9px] font-semibold text-white">
                      <IconPhoto size={9} />
                      {photoCount}
                    </span>
                  )}
                </button>
              ) : (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400 dark:bg-slate-800">
                  <IconTractor size={17} />
                </div>
              )}
              <div className="min-w-0">
                <span className="font-semibold text-[13px] text-slate-800 dark:text-slate-100 block truncate">
                  {m.name}
                </span>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 block truncate">
                  {m.code}
                  {m.serialNumber ? ` • S/N: ${m.serialNumber}` : ""}
                </span>
              </div>
            </div>
          );
        },
      },
      {
        key: "categorySite",
        header: "Category & Site",
        render: (m) => (
          <div className="space-y-0.5 text-xs min-w-[155px] max-w-[220px]">
            <div className="flex items-center gap-1.5 text-slate-800 dark:text-slate-100 font-medium">
              <IconLayersSubtract size={14} className="shrink-0 text-slate-400" />
              <span className="truncate">{m.category?.name || "Uncategorized"}</span>
            </div>
            <div className="flex items-center gap-1.5 text-[11.5px] text-slate-500 dark:text-slate-400">
              <IconMapPin size={13} className="shrink-0 text-slate-400" />
              <span className="truncate">{m.site?.name || "—"}</span>
            </div>
          </div>
        ),
      },
      {
        key: "meter",
        header: "Meter (Hours)",
        render: (m) => {
          const meterText =
            m.hasHourMeter && m.initialHourMeterReading != null
              ? `${Number(m.initialHourMeterReading).toLocaleString()} hrs`
              : m.hasOdometer && m.initialOdometerReading != null
              ? `${Number(m.initialOdometerReading).toLocaleString()} km`
              : "—";
          const dateText = m.readingAt
            ? formatDate(m.readingAt)
            : m.receivedAt
            ? formatDate(m.receivedAt)
            : "—";
          return (
            <div className="space-y-0.5 text-xs min-w-[125px] tabular-nums">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                <IconGauge size={14} className="shrink-0 text-slate-400" />
                <span>{meterText}</span>
              </div>
              <div className="flex items-center gap-1.5 text-[11.5px] text-slate-500 dark:text-slate-400">
                <IconCalendar size={13} className="shrink-0 text-slate-400" />
                <span>{dateText}</span>
              </div>
            </div>
          );
        },
      },
      {
        key: "ownershipType",
        header: "Ownership",
        render: (m) => {
          const isRented = m.ownershipType === "RENTED";
          const isClient = m.ownershipType === "CLIENT_PROVIDED";
          const pillCls = isRented
            ? "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30"
            : isClient
            ? "bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30"
            : "bg-primary-50 text-primary-700 border-primary-200/80 dark:bg-primary-500/15 dark:text-primary-300 dark:border-primary-500/30";
          const OwnIcon = isRented ? IconTruck : isClient ? IconUsersGroup : IconBuilding;
          return (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-medium whitespace-nowrap ${pillCls}`}
            >
              <OwnIcon size={13} className="shrink-0" />
              <span>{formatText(m.ownershipType || "COMPANY_OWNED")}</span>
            </span>
          );
        },
      },
      {
        key: "initialCondition",
        header: "Condition",
        render: (m) => {
          const cond = m.initialCondition;
          if (!cond) return <span className="text-xs text-slate-400">—</span>;
          const isGood = cond === "NEW" || cond === "GOOD";
          const isFair = cond === "FAIR";
          const pillCls = isGood
            ? "bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30"
            : isFair
            ? "bg-amber-50 text-amber-700 border-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30"
            : "bg-rose-50 text-rose-700 border-rose-200/70 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30";
          const dotCls = isGood
            ? "bg-emerald-500"
            : isFair
            ? "bg-amber-500"
            : "bg-rose-500";
          return (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-medium whitespace-nowrap ${pillCls}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${dotCls}`} />
              <span>{formatText(cond)}</span>
            </span>
          );
        },
      },
    ],
    [setGalleryModal]
  );

  const renderExpandedRow = useCallback(
    (m) => {
      const activeTab = expandedTabById[m.id] || "overview";
      const urls = m.photoUrls?.length
        ? m.photoUrls
        : m.primaryPhotoUrl
        ? [m.primaryPhotoUrl]
        : [];
      const docCount = Math.max(urls.length, m.photoDocumentIds?.length || 0);
      const specEntries =
        m.specifications && typeof m.specifications === "object"
          ? Object.entries(m.specifications).filter(([, v]) => v != null && v !== "")
          : [];

      const navTabs = [
        { key: "overview", label: "Overview", icon: IconFileText },
        { key: "specifications", label: "Specifications", icon: IconSettings },
        { key: "documents", label: `Documents (${docCount})`, icon: IconPaperclip },
        { key: "history", label: "History", icon: IconHistory },
      ];

      const overviewCol1 = [
        {
          icon: IconTractor,
          label: "Make & Model",
          value: [m.manufacturer, m.model].filter(Boolean).join(" ") || "—",
        },
        {
          icon: IconCalendar,
          label: "Year",
          value: m.manufacturingYear || "—",
        },
        {
          icon: IconDroplet,
          label: "Fuel",
          value: m.energyType ? formatText(m.energyType) : "—",
        },
      ];

      const overviewCol2 = [
        {
          icon: IconBolt,
          label: "Power",
          value: m.ratedPowerValue ? `${m.ratedPowerValue} ${m.ratedPowerUnit || ""}`.trim() : "—",
        },
        {
          icon: IconFlame,
          label: "Tank Capacity",
          value: m.tankCapacityLitres ? `${m.tankCapacityLitres} L` : "—",
        },
        {
          icon: IconId,
          label: "Registration No.",
          value: m.registrationNumber || "—",
        },
      ];

      const partyLine =
        m.ownershipType === "RENTED"
          ? m.agreementReference || m.rentalVendor?.name
          : m.ownershipType === "CLIENT_PROVIDED"
          ? m.authorizationReference || m.providingVendor?.name || m.providingContractor?.name
          : m.invoiceNumber || m.receiptReference || m.supplier?.name;

      const overviewCol3 = [
        {
          icon: IconSettings,
          label: "Engine No.",
          value: m.engineNumber || "—",
        },
        {
          icon: IconLayersSubtract,
          label: "Chassis No.",
          value: m.chassisNumber || "—",
        },
        {
          icon: IconFileText,
          label: m.ownershipType === "RENTED" ? "Agreement Ref" : m.invoiceNumber ? "Invoice No." : "Receipt Ref",
          value: partyLine || "—",
        },
      ];

      return (
        <div className="px-6 py-4">
          <div className="flex flex-col gap-4 rounded-xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-700/70 dark:bg-[#1C2536] md:flex-row md:items-stretch">
            {/* Vertical sub-tabs */}
            <div className="shrink-0 border-b border-slate-100 pb-2 dark:border-slate-700/60 md:w-44 md:border-b-0 md:border-r md:pb-0 md:pr-3">
              <SlidingTabs
                variant="vertical"
                ariaLabel={`Details tabs for ${m.name}`}
                value={activeTab}
                onChange={(k) => setExpandedTab(m.id, k)}
                tabs={navTabs.map((t) => ({
                  value: t.key,
                  label: t.label,
                  icon: t.icon,
                }))}
              />
            </div>

            {/* Tab content */}
            <div className="min-w-0 flex-1">
              {activeTab === "overview" && (
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
                  {/* Photo preview */}
                  <div className="shrink-0">
                    {m.primaryPhotoUrl ? (
                      <button
                        type="button"
                        onClick={() => setGalleryModal({ open: true, machine: m, index: 0 })}
                        className="group relative block h-28 w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 lg:w-44"
                        title="Open photo gallery"
                      >
                        <img
                          src={m.primaryPhotoUrl}
                          alt={m.name}
                          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                        />
                        {urls.length > 1 && (
                          <span className="absolute bottom-1.5 right-1.5 rounded-md bg-slate-900/75 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            +{urls.length - 1} more
                          </span>
                        )}
                      </button>
                    ) : (
                      <div className="flex h-28 w-full flex-col items-center justify-center gap-1 rounded-xl bg-slate-50/70 text-slate-400 dark:bg-slate-800/35 lg:w-44">
                        <IconTractor size={24} />
                        <span className="text-[11px]">No photo</span>
                      </div>
                    )}
                  </div>

                  {/* 3 Clean Key-Value Columns */}
                  <div className="grid min-w-0 flex-1 grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-3">
                    {[overviewCol1, overviewCol2, overviewCol3].map((group, gi) => (
                      <dl key={gi} className="divide-y divide-slate-100 dark:divide-slate-700/60">
                        {group.map((item) => {
                          const RowIcon = item.icon;
                          return (
                            <div
                              key={item.label}
                              className="flex items-center justify-between gap-2 py-2 text-[12px]"
                            >
                              <dt className="flex min-w-0 items-center gap-1.5 text-slate-500 dark:text-slate-400">
                                <RowIcon size={13} className="shrink-0 text-slate-400" />
                                <span className="truncate">{item.label}</span>
                              </dt>
                              <dd className="shrink-0 font-semibold text-slate-800 dark:text-slate-100 text-right max-w-[140px] truncate" title={String(item.value)}>
                                {item.value}
                              </dd>
                            </div>
                          );
                        })}
                      </dl>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === "specifications" && (
                <div className="grid grid-cols-1 gap-x-8 gap-y-1 sm:grid-cols-2 lg:grid-cols-3 text-[12px]">
                  {[
                    ["Subcategory", m.subcategory ? formatText(m.subcategory) : "—"],
                    ["Capacity", m.capacityValue ? `${m.capacityValue} ${m.capacityUnit || ""}`.trim() : "—"],
                    ["Rated Power", m.ratedPowerValue ? `${m.ratedPowerValue} ${m.ratedPowerUnit || ""}`.trim() : "—"],
                    ["Energy Type", m.energyType ? formatText(m.energyType) : "—"],
                    ["Tank Capacity", m.tankCapacityLitres ? `${m.tankCapacityLitres} L` : "—"],
                    ["Hour Meter", m.hasHourMeter ? (m.initialHourMeterReading != null ? `${Number(m.initialHourMeterReading).toLocaleString()} hrs` : "Yes") : "No"],
                    ["Odometer", m.hasOdometer ? (m.initialOdometerReading != null ? `${Number(m.initialOdometerReading).toLocaleString()} km` : "Yes") : "No"],
                    ["Work Area / Zone", [m.workArea, m.zone].filter(Boolean).join(" • ") || "—"],
                    ["Storage Location", m.storageLocation || "—"],
                    ...specEntries.map(([k, v]) => [formatText(k), String(v)]),
                  ].map(([k, v]) => (
                    <div
                      key={k}
                      className="flex items-center justify-between gap-3 border-b border-slate-100 py-2 dark:border-slate-700/60"
                    >
                      <span className="text-slate-500 dark:text-slate-400">{k}</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-100 text-right truncate" title={v}>
                        {v}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === "documents" && (
                <div className="space-y-3">
                  {urls.length > 0 ? (
                    <div className="flex flex-wrap gap-2.5">
                      {urls.map((url, idx) => (
                        <button
                          key={url}
                          type="button"
                          onClick={() => setGalleryModal({ open: true, machine: m, index: idx })}
                          className="h-20 w-28 overflow-hidden rounded-lg border border-slate-200 hover:ring-2 hover:ring-primary-400 transition dark:border-slate-700"
                        >
                          <img src={url} alt={`${m.name} photo ${idx + 1}`} className="h-full w-full object-cover" />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No photos uploaded for this machine yet.
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => navigate(`${ROUTES.MACHINERY.DETAILS}?machineId=${m.id}`)}
                    className="btn btn-outline btn-xs inline-flex items-center gap-1.5"
                  >
                    <IconExternalLink size={13} />
                    <span>Open Photos & Documents</span>
                  </button>
                </div>
              )}

              {activeTab === "history" && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                      label={formatText(m.status || "DRAFT")}
                      tone={MACHINE_STATUS_TONES[m.status] || "slate"}
                      size="xs"
                    />
                    {m.registerState && (
                      <StatusBadge
                        label={
                          m.registerState === "ACTIVE_ENTRY"
                            ? "Active in Fleet"
                            : m.registerState === "DEACTIVATED_ENTRY"
                            ? "Deactivated"
                            : formatText(m.registerState)
                        }
                        tone={REGISTER_STATE_TONES[m.registerState] || "slate"}
                        size="xs"
                      />
                    )}
                    {m.returnCount > 0 && (
                      <StatusBadge label={`Returned ${m.returnCount}×`} tone="amber" size="xs" />
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-x-8 gap-y-1 sm:grid-cols-2 lg:grid-cols-3 text-[12px]">
                    {[
                      [IconClock, "Revision / Version", `Rev ${m.latestSubmissionRevision ?? 0} • v${m.version ?? 0}`],
                      [IconCalendar, "Received Date", m.receivedAt ? formatDate(m.receivedAt) : "—"],
                      [IconFileText, "Receipt Source", m.receiptSource ? formatText(m.receiptSource) : "—"],
                      [IconUser, "Received By", m.receivedByEmployee?.displayName || "—"],
                      [IconCalendar, "Created", m.createdAt ? formatDate(m.createdAt) : "—"],
                      [IconCalendar, "Last Updated", m.updatedAt ? formatDate(m.updatedAt) : "—"],
                    ].map(([RowIcon, k, v]) => (
                      <div
                        key={k}
                        className="flex items-center justify-between gap-2 border-b border-slate-100 py-2 dark:border-slate-700/60"
                      >
                        <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                          <RowIcon size={13} className="shrink-0 text-slate-400" />
                          <span>{k}</span>
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-100 text-right truncate">
                          {v}
                        </span>
                      </div>
                    ))}
                  </div>
                  {m.returnReason && (
                    <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                      <strong>Return Reason:</strong> {m.returnReason}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      );
    },
    [expandedTabById, navigate, setExpandedTab, setGalleryModal]
  );

  const actions = useMemo(
    () => [
      {
        label: "View Machine",
        icon: IconEye,
        onClick: (m) => navigate(`${ROUTES.MACHINERY.DETAILS}?machineId=${m.id}`),
      },
      {
        label: "Edit Draft",
        icon: IconEdit,
        hidden: (m) => !canManage || !["DRAFT", "RETURNED"].includes(m.status),
        onClick: (m) => navigate(`${ROUTES.MACHINERY.EDIT}?machineId=${m.id}`),
      },
    ],
    [canManage, navigate]
  );

  const stats = useMemo(() => {
    const total = machines.length;
    const registered = machines.filter((m) => m.status === "REGISTERED").length;
    const draft = machines.filter((m) => m.status === "DRAFT").length;
    const active = machines.filter((m) => m.registerState === "ACTIVE_ENTRY").length;
    return [
      {
        key: "total",
        label: "Total Machines",
        value: total,
        icon: IconBox,
        color: "sky",
      },
      {
        key: "registered",
        label: "Registered",
        value: registered,
        icon: IconShieldCheck,
        color: "teal",
      },
      {
        key: "draft",
        label: "Draft",
        value: draft,
        icon: IconFileText,
        color: "amber",
      },
      {
        key: "active",
        label: "Active in Fleet",
        value: active,
        icon: IconTruck,
        color: "blue",
      },
    ];
  }, [machines]);

  const filterList = [
    ...(!fixedSiteId
      ? [
          {
            id: "machine-site",
            label: "Site",
            value: siteFilter,
            onChange: setSiteFilter,
            options: [
              { value: "ALL", label: "All Sites" },
              ...sites.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` })),
            ],
          },
        ]
      : []),
    {
      id: "machine-status",
      label: "Status",
      value: statusFilter,
      onChange: setStatusFilter,
      options: STATUS_OPTIONS,
    },
    {
      id: "machine-ownership",
      label: "Ownership",
      value: ownershipFilter,
      onChange: setOwnershipFilter,
      options: [{ value: "ALL", label: "All Ownerships" }, ...OWNERSHIP_TYPE_OPTIONS],
    },
  ];

  return (
    <div className="space-y-4">
      {/* 4 Soft KPI Summary Cards (shared StatCard component) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <StatCard
            key={s.key}
            color={s.color}
            label={s.label}
            value={s.value}
            icon={s.icon}
          />
        ))}
      </div>

      {/* Action Buttons Row */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => setScanOpen(true)}
          className="btn btn-outline btn-sm h-9 inline-flex items-center gap-1.5"
        >
          <IconQrcode size={15} />
          <span>Find by QR or Serial</span>
        </button>
        <PermissionLock
          allowed={canCreate}
          permission={PERMISSIONS.MACHINERY.MACHINE_CREATE}
          reason="Requires permission to register new machines."
        >
          <button
            type="button"
            onClick={() =>
              navigate(
                fixedSiteId
                  ? `${ROUTES.MACHINERY.CREATE}?siteId=${fixedSiteId}`
                  : ROUTES.MACHINERY.CREATE
              )
            }
            className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
          >
            <IconPlus size={15} />
            <span>Register Machine</span>
          </button>
        </PermissionLock>
        <RefreshButton
          onClick={() => loadMachines()}
          loading={isLoadingMachines}
          className="h-9 w-9 inline-flex items-center justify-center border border-slate-200 dark:border-slate-700/60"
        />
      </div>

      {/* Full-width single-row Filter Bar */}
      <ListFilterBar
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search by code, name, make, or serial..."
        filters={filterList}
      />

      <DataTable
        columns={columns}
        data={filteredMachines}
        actions={actions}
        loading={isLoadingMachines}
        isRowExpanded={(m) => expandedMachineId === m.id}
        onToggleExpand={(m) => toggleExpandRow(m.id)}
        renderExpandedRow={renderExpandedRow}
        empty={{
          icon: IconTractor,
          title: "No Machines Found",
          description: "No equipment is registered at this site yet.",
        }}
      />

      {machinesNextCursor && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => loadMachines(machinesNextCursor)}
            className="btn btn-outline btn-sm"
            disabled={isLoadingMachines}
          >
            Load More
          </button>
        </div>
      )}

      <ModalBasic
        isOpen={scanOpen}
        onClose={() => {
          setScanOpen(false);
          setLookupResults([]);
        }}
        title="Scan Machine QR or Serial Lookup"
        size="md"
      >
        <div className="p-6 space-y-6">
          <form onSubmit={handleScanQr} className="space-y-3">
            <InputField
              id="qrValue"
              name="qrValue"
              label="Scan / Paste QR Value"
              placeholder="Paste code from the machine's QR label"
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
            />
            <button
              type="submit"
              disabled={scanLoading || !qrInput.trim()}
              className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
            >
              <IconQrcode size={15} />
              <span>Open by QR</span>
            </button>
          </form>

          <div className="border-t border-border pt-4">
            <form onSubmit={handleLookupSerial} className="space-y-3">
              <InputField
                id="serialLookup"
                name="serialLookup"
                label="Or Lookup by Serial Number"
                placeholder="e.g. CAT0320"
                value={serialInput}
                onChange={(e) => setSerialInput(e.target.value)}
              />
              <button
                type="submit"
                disabled={scanLoading || !serialInput.trim()}
                className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
              >
                <IconSearch size={15} />
                <span>Search Serial</span>
              </button>
            </form>

            {lookupResults.length > 0 && (
              <div className="mt-4 space-y-2">
                {lookupResults.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setScanOpen(false);
                      navigate(`${ROUTES.MACHINERY.DETAILS}?machineId=${m.id}`);
                    }}
                    className="flex w-full items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700/60 p-3 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <div>
                      <span className="font-semibold block">{m.name}</span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {m.code} • {m.serialNumber || "—"}
                      </span>
                    </div>
                    <StatusBadge
                      label={formatText(m.status || "DRAFT")}
                      tone={MACHINE_STATUS_TONES[m.status] || "slate"}
                      size="xs"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </ModalBasic>

      {/* Multi-Photo Lightbox Modal */}
      {(() => {
        const gm = galleryModal.machine;
        const urls = gm?.photoUrls?.length
          ? gm.photoUrls
          : gm?.primaryPhotoUrl
          ? [gm.primaryPhotoUrl]
          : [];
        const currentUrl = urls[galleryModal.index] || urls[0];
        return (
          <ModalBasic
            isOpen={galleryModal.open && urls.length > 0}
            onClose={() => setGalleryModal({ open: false, machine: null, index: 0 })}
            title={gm ? `${gm.name} — Photos (${galleryModal.index + 1}/${urls.length})` : "Photos"}
            size="lg"
          >
            <div className="p-5 space-y-4">
              <div className="relative flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-950/70 overflow-hidden">
                {currentUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      openMediaPreview({
                        url: currentUrl,
                        name: `${gm?.name || "Machine"} — Photo ${galleryModal.index + 1}`,
                        contentType: "image/*",
                        kind: "image",
                      })
                    }
                    className="block w-full cursor-zoom-in focus:outline-none"
                    title="Click to zoom"
                  >
                    <img
                      src={currentUrl}
                      alt={`${gm?.name || "Machine"} photo ${galleryModal.index + 1}`}
                      className="max-h-[60vh] w-full object-contain"
                    />
                  </button>
                )}
                {urls.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Previous photo"
                      onClick={() =>
                        setGalleryModal((s) => ({
                          ...s,
                          index: (s.index - 1 + urls.length) % urls.length,
                        }))
                      }
                      className="absolute left-3 rounded-full bg-slate-900/70 p-2 text-white hover:bg-slate-900"
                    >
                      <IconChevronLeft size={18} />
                    </button>
                    <button
                      type="button"
                      aria-label="Next photo"
                      onClick={() =>
                        setGalleryModal((s) => ({
                          ...s,
                          index: (s.index + 1) % urls.length,
                        }))
                      }
                      className="absolute right-3 rounded-full bg-slate-900/70 p-2 text-white hover:bg-slate-900"
                    >
                      <IconChevronRight size={18} />
                    </button>
                  </>
                )}
              </div>
              {urls.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {urls.map((url, idx) => (
                    <button
                      key={url}
                      type="button"
                      onClick={() => setGalleryModal((s) => ({ ...s, index: idx }))}
                      className={`h-14 w-20 shrink-0 overflow-hidden rounded-lg border-2 ${
                        idx === galleryModal.index
                          ? "border-indigo-500"
                          : "border-transparent opacity-70 hover:opacity-100"
                      }`}
                    >
                      <img src={url} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
              {currentUrl && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      openMediaPreview({
                        url: currentUrl,
                        name: `${gm?.name || "Machine"} — Photo ${galleryModal.index + 1}`,
                        contentType: "image/*",
                        kind: "image",
                      })
                    }
                    className="btn btn-outline btn-xs inline-flex items-center gap-1"
                  >
                    <IconEye size={13} />
                    <span>Open Full Size</span>
                  </button>
                </div>
              )}
            </div>
          </ModalBasic>
        );
      })()}
    </div>
  );
}
