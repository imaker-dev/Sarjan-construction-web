import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  IconBox,
  IconEdit,
  IconEye,
  IconFileText,
  IconPlus,
  IconQrcode,
  IconSearch,
  IconShieldCheck,
  IconTractor,
  IconTruck,
} from "@tabler/icons-react";
import { toast } from "sonner";
import DataTable from "@components/ui/DataTable";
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
      return [m.code, m.name, m.manufacturer, m.model, m.serialNumber]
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
        render: (m) => (
          <div className="flex items-center gap-3">
            {m.primaryPhotoUrl ? (
              <img
                src={m.primaryPhotoUrl}
                alt={m.name}
                className="h-9 w-9 shrink-0 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400 dark:bg-slate-800">
                <IconTractor size={16} />
              </div>
            )}
            <div>
              <span className="font-semibold text-xs block text-slate-800 dark:text-slate-100">
                {m.name}
              </span>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 block">
                {m.code} {m.serialNumber ? `• S/N: ${m.serialNumber}` : ""}
              </span>
              {(m.capacityValue || m.initialCondition) && (
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                  {m.capacityValue && (
                    <span>{`${m.capacityValue} ${m.capacityUnit || ""}`.trim()}</span>
                  )}
                  {m.capacityValue && m.initialCondition && <span>•</span>}
                  {m.initialCondition && (
                    <span className="inline-flex items-center gap-1">
                      <span>Condition:</span>
                      <StatusBadge
                        label={formatText(m.initialCondition)}
                        tone={
                          m.initialCondition === "NEW" || m.initialCondition === "GOOD"
                            ? "emerald"
                            : m.initialCondition === "FAIR"
                            ? "amber"
                            : "rose"
                        }
                        size="xs"
                      />
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        ),
      },
      {
        key: "make",
        header: "Make / Model",
        render: (m) => (
          <div className="text-xs">
            <span>{[m.manufacturer, m.model].filter(Boolean).join(" ") || "—"}</span>
            {m.manufacturingYear && (
              <span className="block text-[11px] text-slate-400">{m.manufacturingYear}</span>
            )}
          </div>
        ),
      },
      {
        key: "ownershipType",
        header: "Ownership",
        render: (m) => (
          <StatusBadge
            label={formatText(m.ownershipType || "COMPANY_OWNED")}
            tone="indigo"
            size="xs"
          />
        ),
      },
      {
        key: "status",
        header: "Registration Status",
        render: (m) => (
          <div className="flex flex-col gap-1 items-start">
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
          </div>
        ),
      },
    ],
    []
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
        onRowClick={(m) => navigate(`${ROUTES.MACHINERY.DETAILS}?machineId=${m.id}`)}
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
    </div>
  );
}
