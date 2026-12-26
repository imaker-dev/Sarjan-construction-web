import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import {
  IconCalendar,
  IconCalendarWeek,
  IconChevronLeft,
  IconChevronRight,
  IconClock,
  IconLayoutGrid,
  IconMapPin,
  IconRefresh,
  IconStack2,
  IconTractor,
} from "@tabler/icons-react";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import StatusBadge from "@components/ui/StatusBadge";
import ModalBasic from "@components/ui/ModalBasic";
import PermissionLock from "@components/ui/PermissionLock";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { listMachines, listMachineryCategories } from "@store/slices/machinery.slice";
import { listSites } from "@store/slices/site.slice";
import machineryBookingApi from "@store/api/machineryBooking.api";
import useAccess from "@hooks/useAccess";
import { extractList } from "@utils/api.utils";
import { ROUTES } from "@constants/routes";
import { formatText } from "@utils/text.utils";
import {
  SCHEDULE_CELL_COLORS,
  SCHEDULE_CELL_LABELS,
  formatBookingDateTime,
  formatBookingErrorMessage,
  hasMachineryOperation,
  toLocalIsoBoundary,
} from "../booking.constants";

function todayInput() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function formatGridDay(isoDate) {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function addDaysInput(isoDate, delta) {
  if (!isoDate) return todayInput();
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, m - 1, d + delta);
  const pad = (n) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

function formatWeekRange(isoStart) {
  if (!isoStart) return "";
  const [y, m, d] = isoStart.split("-").map(Number);
  const start = new Date(y, m - 1, d);
  const end = new Date(y, m - 1, d + 6);
  const fmt = (dt) =>
    dt.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
  return `${fmt(start)} – ${fmt(end)}`;
}

const LEGEND_ITEMS = [
  { key: "available", label: "Available" },
  { key: "reserved", label: "Reserved" },
  { key: "handed_over", label: "Checked Out" },
  { key: "in_use", label: "In Use" },
  { key: "overdue", label: "Overdue" },
  { key: "safety_hold", label: "Safety Hold" },
  { key: "maintenance", label: "Maintenance" },
];

export default function WeeklyScheduleGridPage() {
  const dispatch = useDispatch();
  const { user } = useAccess();
  const canViewGrid =
    hasMachineryOperation(user, "MACHINERY_SCHEDULE_VIEW") ||
    hasMachineryOperation(user, "MACHINERY_AVAILABILITY_VIEW");

  const { machines, categories } = useSelector((state) => state.machinery);
  const { sitesData } = useSelector((state) => state.site);
  const sites = useMemo(() => extractList(sitesData), [sitesData]);

  const [mode, setMode] = useState("category");
  const [siteId, setSiteId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [machineId, setMachineId] = useState("");
  const [fromDate, setFromDate] = useState(todayInput);
  const [dayShiftOnly, setDayShiftOnly] = useState(true);

  const [gridData, setGridData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState(null);

  const effectiveSiteId = siteId || sites[0]?.id || "";
  const effectiveCategoryId = categoryId || categories[0]?.id || "";
  const effectiveMachineId = machineId || machines[0]?.id || "";

  useEffect(() => {
    if (!sites.length) dispatch(listSites());
    if (!categories.length) dispatch(listMachineryCategories());
    if (!machines.length) dispatch(listMachines({ limit: 100 }));
  }, [dispatch, sites.length, categories.length, machines.length]);

  const loadGrid = useCallback(async () => {
    if (!canViewGrid) return;
    if (mode === "category" && (!effectiveSiteId || !effectiveCategoryId)) return;
    if (mode === "machine" && !effectiveMachineId) return;
    setLoading(true);
    setError(null);
    try {
      const fromIso = toLocalIsoBoundary(fromDate, false);
      const params =
        mode === "machine"
          ? { machineId: effectiveMachineId, ...(fromIso ? { from: fromIso } : {}) }
          : {
              siteId: effectiveSiteId,
              categoryId: effectiveCategoryId,
              ...(fromIso ? { from: fromIso } : {}),
            };
      const res = await machineryBookingApi.getWeeklyScheduleGridApi(params);
      setGridData(res.data);
    } catch (err) {
      setError(formatBookingErrorMessage(err, "Failed to load 7-day schedule grid"));
      setGridData(null);
    } finally {
      setLoading(false);
    }
  }, [canViewGrid, effectiveCategoryId, effectiveMachineId, effectiveSiteId, fromDate, mode]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadGrid();
    });
    return () => {
      active = false;
    };
  }, [loadGrid]);

  const hours = useMemo(
    () => (dayShiftOnly ? Array.from({ length: 17 }, (_, i) => i + 6) : Array.from({ length: 24 }, (_, i) => i)),
    [dayShiftOnly]
  );

  const days = useMemo(() => gridData?.window?.days || [], [gridData]);
  const gridMachines = useMemo(() => gridData?.machines || [], [gridData]);

  return (
    <div className="space-y-6 pb-12">
      <PageHeaderBanner
        title="7-Day Planning Grid"
        breadcrumbs={[
          { label: "Machinery", to: ROUTES.MACHINERY.ROOT },
          { label: "7-Day Schedule" },
        ]}
        actions={
          <div className="flex items-center gap-2">
            {gridData?.window?.timeZone && (
              <StatusBadge
                label={`TZ: ${gridData.window.timeZone}`}
                tone="indigo"
                size="sm"
              />
            )}
            <button
              type="button"
              onClick={loadGrid}
              disabled={loading}
              className="btn btn-outline btn-sm h-9 inline-flex items-center gap-1.5"
            >
              <IconRefresh size={14} className={loading ? "animate-spin" : ""} />
              <span>Refresh</span>
            </button>
          </div>
        }
      />

      {!canViewGrid ? (
        <PermissionLock
          allowed={false}
          reason="Requires MACHINERY_SCHEDULE_VIEW or MACHINERY_AVAILABILITY_VIEW operation."
        >
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-700/60 dark:bg-[#1C2536]">
            You do not have schedule grid access for any site.
          </div>
        </PermissionLock>
      ) : (
        <>
          {/* Schedule & Utilization Controls Card */}
          <section className="overflow-hidden rounded-2xl border border-indigo-100 bg-white dark:border-slate-700/60 dark:bg-[#1C2536]">
            {/* Tinted Card Header with Week Stepper */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-100/80 bg-indigo-50/50 px-5 py-3.5 dark:border-slate-700/60 dark:bg-indigo-500/10">
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-indigo-600 border border-indigo-100 dark:border-indigo-500/30 dark:bg-[#1C2536] dark:text-indigo-400">
                  <IconStack2 size={18} />
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Schedule & Utilization
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    View machine schedule by site, category and week.
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-[#1C2536] dark:text-slate-200">
                <IconCalendar size={14} className="text-indigo-500 mr-1" />
                <span className="tabular-nums whitespace-nowrap">
                  Week: {formatWeekRange(fromDate)}
                </span>
                <button
                  type="button"
                  title="Previous week"
                  aria-label="Previous week"
                  onClick={() => setFromDate((prev) => addDaysInput(prev, -7))}
                  className="ml-1.5 rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800"
                >
                  <IconChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  title="Next week"
                  aria-label="Next week"
                  onClick={() => setFromDate((prev) => addDaysInput(prev, 7))}
                  className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800"
                >
                  <IconChevronRight size={14} />
                </button>
              </div>
            </div>

            {/* 4-Column Controls Row */}
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12 items-start">
                <div className="lg:col-span-3 space-y-1.5">
                  <span className="inline-flex h-5 items-center text-xs font-semibold text-slate-700 dark:text-slate-200">
                    View Mode
                  </span>
                  <div className="inline-flex h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800/60">
                    <button
                      type="button"
                      onClick={() => setMode("category")}
                      className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                        mode === "category"
                          ? "bg-indigo-600 text-white"
                          : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
                      }`}
                    >
                      <IconLayoutGrid size={14} />
                      <span className="truncate">Site & Category</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode("machine")}
                      className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                        mode === "machine"
                          ? "bg-indigo-600 text-white"
                          : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
                      }`}
                    >
                      <IconTractor size={14} />
                      <span className="truncate">Single Machine</span>
                    </button>
                  </div>
                </div>

                {mode === "category" ? (
                  <>
                    <div className="lg:col-span-3 min-w-0 lg:border-l lg:border-slate-100 lg:pl-4 dark:lg:border-slate-700/60 space-y-1.5">
                      <span className="inline-flex h-5 items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        <IconMapPin size={14} className="text-indigo-500" />
                        <span>Site</span>
                      </span>
                      <SelectField
                        className="h-[42px]"
                        value={effectiveSiteId}
                        onChange={(e) => setSiteId(e.target.value)}
                        options={sites.map((s) => ({ value: s.id, label: s.name }))}
                      />
                    </div>
                    <div className="lg:col-span-3 min-w-0 lg:border-l lg:border-slate-100 lg:pl-4 dark:lg:border-slate-700/60 space-y-1.5">
                      <span className="inline-flex h-5 items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        <IconStack2 size={14} className="text-indigo-500" />
                        <span>Category</span>
                      </span>
                      <SelectField
                        className="h-[42px]"
                        value={effectiveCategoryId}
                        onChange={(e) => setCategoryId(e.target.value)}
                        options={categories.map((c) => ({ value: c.id, label: c.name }))}
                      />
                    </div>
                  </>
                ) : (
                  <div className="lg:col-span-6 min-w-0 lg:border-l lg:border-slate-100 lg:pl-4 dark:lg:border-slate-700/60 space-y-1.5">
                    <span className="inline-flex h-5 items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <IconTractor size={14} className="text-indigo-500" />
                      <span>Machine</span>
                    </span>
                    <SelectField
                      className="h-[42px]"
                      value={effectiveMachineId}
                      onChange={(e) => setMachineId(e.target.value)}
                      options={machines.map((m) => ({ value: m.id, label: `${m.name} (${m.code})` }))}
                    />
                  </div>
                )}

                <div className="lg:col-span-3 min-w-0 lg:border-l lg:border-slate-100 lg:pl-4 dark:lg:border-slate-700/60 space-y-1.5">
                  <span className="inline-flex h-5 items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <IconCalendar size={14} className="text-indigo-500" />
                    <span>Week Starting</span>
                  </span>
                  <InputField
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                  />
                </div>
              </div>

              {/* Inner Legend + Shift Toggle Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-2.5 dark:border-slate-700/60 dark:bg-slate-800/40">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  {LEGEND_ITEMS.map((item) => (
                    <span key={item.key} className="inline-flex items-center gap-1.5">
                      <span
                        className={`h-3 w-3 rounded border ${SCHEDULE_CELL_COLORS[item.key]}`}
                      />
                      <span>{item.label}</span>
                    </span>
                  ))}
                  <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                    <strong className="font-bold">•</strong> Partial hour
                  </span>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 border-l border-slate-200 pl-4 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200 shrink-0">
                  <input
                    type="checkbox"
                    checked={dayShiftOnly}
                    onChange={(e) => setDayShiftOnly(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Day Shift Hours (06:00 – 22:00)</span>
                </label>
              </div>
            </div>
          </section>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              {error}
            </div>
          )}

          {loading && !gridData ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500 dark:border-slate-700/60 dark:bg-[#1C2536]">
              Loading 7-day planning grid...
            </div>
          ) : !gridMachines.length ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500 dark:border-slate-700/60 dark:bg-[#1C2536]">
              <IconCalendarWeek size={28} className="mx-auto mb-2 text-slate-400" />
              No machines found for this selection.
            </div>
          ) : (
            <div className="space-y-6">
              {gridMachines.map((entry) => {
                const cellMap = new Map(
                  (entry.cells || []).map((c) => [`${c.date}|${c.hour}`, c])
                );
                return (
                  <section
                    key={entry.machine.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <Link
                          to={`${ROUTES.MACHINERY.DETAILS}?machineId=${entry.machine.id}`}
                          className="font-semibold text-sm text-indigo-600 hover:underline dark:text-indigo-400"
                        >
                          {entry.machine.name} ({entry.machine.code})
                        </Link>
                        <span className="ml-2 text-[11px] text-slate-500 dark:text-slate-400">
                          Tier: {formatText(entry.tier || "busy")}
                        </span>
                      </div>
                      <StatusBadge
                        label={formatText(entry.availabilityNow || "AVAILABLE")}
                        tone={entry.availabilityNow === "AVAILABLE" ? "emerald" : "indigo"}
                        size="xs"
                      />
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-[10px]">
                        <thead>
                          <tr>
                            <th className="sticky left-0 z-10 bg-white dark:bg-[#1C2536] border border-slate-200 dark:border-slate-700 px-2 py-1 text-left font-semibold text-slate-500 w-24">
                              Day
                            </th>
                            {hours.map((h) => (
                              <th
                                key={h}
                                className="border border-slate-200 dark:border-slate-700 px-1 py-1 text-center font-medium text-slate-500 min-w-[30px]"
                              >
                                {String(h).padStart(2, "0")}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {days.map((d) => (
                            <tr key={d.date}>
                              <td className="sticky left-0 z-10 bg-white dark:bg-[#1C2536] border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                                {formatGridDay(d.date)}
                              </td>
                              {hours.map((h) => {
                                const cell = cellMap.get(`${d.date}|${h}`);
                                const state = cell?.state || "available";
                                const color =
                                  SCHEDULE_CELL_COLORS[state] || SCHEDULE_CELL_COLORS.unavailable;
                                return (
                                  <td
                                    key={h}
                                    className="border border-slate-200 dark:border-slate-700 p-0.5"
                                  >
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setSelectedSlot({
                                          machine: entry.machine,
                                          tier: entry.tier,
                                          cell,
                                          intervals: (entry.intervals || []).filter(
                                            (iv) =>
                                              cell?.startUtc &&
                                              iv.startUtc < cell.endUtc &&
                                              (iv.endUtc === null || iv.endUtc > cell.startUtc)
                                          ),
                                        })
                                      }
                                      title={`${d.date} ${String(h).padStart(2, "0")}:00 — ${
                                        SCHEDULE_CELL_LABELS[state] || formatText(state)
                                      }${cell?.partial ? " (Partial hour)" : ""}`}
                                      className={`w-full h-6 rounded border text-[9px] font-bold flex items-center justify-center transition-opacity hover:opacity-85 ${color}`}
                                    >
                                      {cell?.partial ? "•" : ""}
                                    </button>
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Slot Detail Modal */}
      <ModalBasic
        isOpen={Boolean(selectedSlot)}
        onClose={() => setSelectedSlot(null)}
        title={
          selectedSlot
            ? `${selectedSlot.machine.name} — ${selectedSlot.cell?.date || ""} ${String(
                selectedSlot.cell?.hour ?? 0
              ).padStart(2, "0")}:00`
            : "Slot Detail"
        }
        size="md"
      >
        {selectedSlot && (
          <div className="p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <StatusBadge
                label={
                  SCHEDULE_CELL_LABELS[selectedSlot.cell?.state] ||
                  formatText(selectedSlot.cell?.state || "available")
                }
                tone="indigo"
                size="sm"
              />
              <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                <IconClock size={13} className="inline mr-1" />
                {formatBookingDateTime(selectedSlot.cell?.startUtc)} →{" "}
                {formatBookingDateTime(selectedSlot.cell?.endUtc)}
              </span>
            </div>

            {selectedSlot.intervals.length === 0 ? (
              <p className="text-slate-500 dark:text-slate-400">
                No blocking reservations or holds in this hour. (Evaluated at response time; acceptance transaction is the only reservation authority.)
              </p>
            ) : (
              <div className="space-y-2.5">
                {selectedSlot.intervals.map((iv, idx) => (
                  <div
                    key={iv.allocationId || `${iv.kind}-${idx}`}
                    className="rounded-lg border border-slate-200 p-3 dark:border-slate-700/60 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {formatText(iv.kind || iv.state)}
                        {iv.allocationCode ? ` — ${iv.allocationCode}` : ""}
                      </span>
                      {iv.allocationId && (
                        <Link
                          to={ROUTES.MACHINERY.ALLOCATION_DETAILS.replace(":id", iv.allocationId)}
                          className="btn btn-outline btn-xs"
                        >
                          View Booking
                        </Link>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatBookingDateTime(iv.startUtc)} →{" "}
                      {iv.openEnded ? "Open-ended (until closed)" : formatBookingDateTime(iv.endUtc)}
                    </p>
                    {selectedSlot.tier === "detail" &&
                      (iv.requestingDepartment?.name || iv.responsiblePerson?.displayName) && (
                        <p className="text-[11px] text-slate-600 dark:text-slate-300">
                          {[
                            iv.requestingDepartment?.name
                              ? `Dept: ${iv.requestingDepartment.name}`
                              : null,
                            iv.responsiblePerson?.displayName
                              ? `In-Charge: ${iv.responsiblePerson.displayName}`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(" • ")}
                        </p>
                      )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </ModalBasic>
    </div>
  );
}
