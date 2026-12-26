import { useCallback, useEffect, useMemo, useState } from "react";
import { IconCalendarEvent, IconClock, IconRefresh } from "@tabler/icons-react";
import StatusBadge from "@components/ui/StatusBadge";
import EntityLink from "@components/ui/EntityLink";
import { Link } from "react-router-dom";
import { InputField } from "@components/fields/InputField";
import machineryBookingApi from "@store/api/machineryBooking.api";
import { extractApiError } from "@utils/error.handlers";
import { extractList } from "@utils/api.utils";
import { ROUTES } from "@constants/routes";
import { formatText } from "@utils/text.utils";
import AvailabilityTimelineBar from "./AvailabilityTimelineBar";
import {
  AVAILABILITY_STATE_LABELS,
  AVAILABILITY_STATE_TONES,
  formatBookingDateTime,
  toLocalIsoBoundary,
} from "../booking.constants";

function toDateInput(d) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function defaultRange() {
  const start = new Date();
  const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
  return { from: toDateInput(start), to: toDateInput(end) };
}

export default function MachineAvailabilityScheduleTab({ machineId }) {
  const [range, setRange] = useState(defaultRange);
  const [availability, setAvailability] = useState(null);
  const [schedule, setSchedule] = useState([]);
  const [scheduleMeta, setScheduleMeta] = useState({
    openPlacements: [],
    openMaintenanceEpisodes: [],
    activeHolds: [],
  });
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);

  const invalidRange = Boolean(range.from && range.to && range.to < range.from);

  const loadData = useCallback(async () => {
    if (!machineId || invalidRange) return;
    setLoading(true);
    setError(null);
    const fromIso = toLocalIsoBoundary(range.from, false);
    const toIso = toLocalIsoBoundary(range.to, true);
    try {
      const [availRes, schedRes] = await Promise.all([
        machineryBookingApi.getMachineAvailabilityApi(
          machineId,
          fromIso && toIso ? { from: fromIso, to: toIso } : {}
        ),
        machineryBookingApi.getMachineScheduleApi(machineId, {
          ...(fromIso ? { from: fromIso } : {}),
          ...(toIso ? { to: toIso } : {}),
          limit: 25,
        }),
      ]);
      setAvailability(availRes.data?.item || availRes.data || null);
      const schedData = schedRes.data || {};
      setSchedule(extractList(schedData, "timeline"));
      setScheduleMeta({
        openPlacements: Array.isArray(schedData.openPlacements) ? schedData.openPlacements : [],
        openMaintenanceEpisodes: Array.isArray(schedData.openMaintenanceEpisodes)
          ? schedData.openMaintenanceEpisodes
          : [],
        activeHolds: Array.isArray(schedData.activeHolds) ? schedData.activeHolds : [],
      });
      setNextCursor(schedData.nextCursor ?? null);
    } catch (err) {
      setError(extractApiError(err, "Failed to load machine availability and schedule"));
    } finally {
      setLoading(false);
    }
  }, [machineId, range.from, range.to, invalidRange]);

  useEffect(() => {
    if (!machineId) return undefined;
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadData();
    });
    return () => {
      active = false;
    };
  }, [machineId, loadData]);

  const loadMoreSchedule = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await machineryBookingApi.getMachineScheduleApi(machineId, {
        from: toLocalIsoBoundary(range.from, false),
        to: toLocalIsoBoundary(range.to, true),
        cursor: nextCursor,
        limit: 25,
      });
      setSchedule((prev) => [...prev, ...extractList(res.data, "timeline")]);
      setNextCursor(res.data?.nextCursor ?? null);
    } catch (err) {
      setError(extractApiError(err, "Failed to load more schedule entries"));
    } finally {
      setLoadingMore(false);
    }
  };

  const state = availability?.availabilityNow || "UNAVAILABLE";

  const timelineWindows = useMemo(() => {
    const out = [];
    for (const ev of schedule) {
      const from = ev.from || ev.startAt || ev.reservedStartAt || ev.effectiveFrom;
      const to = ev.to || ev.endAt || ev.reservedEndAt || ev.effectiveTo;
      if (!from) continue;
      out.push({
        id: ev.id,
        kind: ev.kind || ev.type || "BOOKING",
        label: ev.title || ev.label || ev.code || formatText(ev.kind || ev.type || "EVENT"),
        from,
        to,
      });
    }
    for (const p of scheduleMeta.openPlacements) {
      const from = p.placedAt || p.startAt || p.from;
      if (!from) continue;
      out.push({
        id: p.id || `placement-${from}`,
        kind: "IN_USE",
        label: p.site?.name ? `Site Use: ${p.site.name}` : "Site Use",
        from,
        to: p.expectedReturnAt || p.endAt || toLocalIsoBoundary(range.to, true),
      });
    }
    for (const m of scheduleMeta.openMaintenanceEpisodes) {
      const from = m.openedAt || m.startedAt || m.startAt || m.from;
      if (!from) continue;
      out.push({
        id: m.id || `maint-${from}`,
        kind: "MAINTENANCE",
        label: m.title || m.code || "Maintenance",
        from,
        to: m.expectedEndAt || m.endAt || toLocalIsoBoundary(range.to, true),
      });
    }
    for (const h of scheduleMeta.activeHolds) {
      const from = h.appliedAt || h.createdAt || h.startAt || h.from;
      if (!from) continue;
      out.push({
        id: h.id || `hold-${from}`,
        kind: "HOLD",
        label: h.reason || h.code || "Safety Hold",
        from,
        to: h.expiresAt || h.endAt || toLocalIsoBoundary(range.to, true),
      });
    }
    if (out.length === 0 && Array.isArray(availability?.windows)) {
      return availability.windows;
    }
    return out;
  }, [availability?.windows, range.to, schedule, scheduleMeta]);

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300 flex items-center justify-between gap-2">
          <span>{error}</span>
          <button type="button" onClick={loadData} className="underline font-semibold shrink-0">
            Retry
          </button>
        </div>
      )}

      {/* Live Status + Range Controls */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                Availability Timeline
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Upcoming reservations, active site use, inspections, maintenance, and holds.
              </p>
            </div>
            {availability && (
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  label={AVAILABILITY_STATE_LABELS[state] || formatText(state)}
                  tone={AVAILABILITY_STATE_TONES[state] || "slate"}
                  size="sm"
                  pop
                />
                {availability.readiness?.state && (
                  <StatusBadge
                    label={
                      availability.readiness.state === "READY"
                        ? "Safety Ready"
                        : formatText(availability.readiness.state)
                    }
                    tone={availability.readiness.state === "READY" ? "emerald" : "rose"}
                    size="sm"
                  />
                )}
                {availability.estimatedNextAvailableAt && (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    Next free: {formatBookingDateTime(availability.estimatedNextAvailableAt)}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <div className="w-36">
              <InputField
                type="date"
                label="From"
                value={range.from}
                onChange={(e) => setRange((p) => ({ ...p, from: e.target.value }))}
              />
            </div>
            <div className="w-36">
              <InputField
                type="date"
                label="To"
                value={range.to}
                onChange={(e) => setRange((p) => ({ ...p, to: e.target.value }))}
              />
            </div>
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="btn btn-outline btn-sm h-9 inline-flex items-center gap-1.5"
            >
              <IconRefresh size={14} className={loading ? "animate-spin" : ""} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {availability?.flags?.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {availability.flags.map((f) => (
              <StatusBadge key={f} label={formatText(f)} tone="amber" size="xs" />
            ))}
          </div>
        )}

        {invalidRange && (
          <p className="text-xs text-amber-700 dark:text-amber-300">
            End date must be on or after the start date.
          </p>
        )}

        {loading && !availability ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
            Loading availability timeline...
          </p>
        ) : (
          <AvailabilityTimelineBar
            windows={timelineWindows}
            rangeFrom={toLocalIsoBoundary(range.from, false)}
            rangeTo={toLocalIsoBoundary(range.to, true)}
          />
        )}
      </section>

      {/* Paginated Schedule Feed */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-3">
        <h3 className="flex items-center gap-2 text-[15px] font-semibold text-slate-800 dark:text-white">
          <IconCalendarEvent size={16} className="text-indigo-500" />
          <span>Scheduled Activity ({schedule.length})</span>
        </h3>

        {loading && !schedule.length ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">Loading schedule...</p>
        ) : !schedule.length ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No bookings, inspections, or holds in this date range. Try expanding the dates above.
          </p>
        ) : (
          <div className="space-y-2 text-xs">
            {schedule.map((ev, idx) => {
              const allocId =
                ev.allocationId ||
                (["ALLOCATION", "RESERVATION", "BOOKING"].includes(
                  String(ev.kind || ev.type || "").toUpperCase()
                )
                  ? ev.id
                  : null);
              const label =
                ev.title ||
                ev.label ||
                (ev.code
                  ? `${formatText(ev.kind || ev.type || "EVENT")} ${ev.code}`
                  : formatText(ev.kind || ev.type || "EVENT"));
              return (
                <div
                  key={ev.id || `${ev.kind || ev.type}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700/60"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {allocId ? (
                        <Link
                          to={ROUTES.MACHINERY.ALLOCATION_DETAILS.replace(":id", allocId)}
                          className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                        >
                          {label}
                        </Link>
                      ) : (
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          {label}
                        </span>
                      )}
                      <StatusBadge
                        label={formatText(ev.kind || ev.type || "EVENT")}
                        tone={AVAILABILITY_STATE_TONES[ev.kind || ev.type] || "indigo"}
                        size="xs"
                      />
                      {ev.site?.id && (
                        <EntityLink type="site" id={ev.site.id} className="text-[11px]">
                          {ev.site.name}
                        </EntityLink>
                      )}
                    </div>
                    <p className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      <IconClock size={12} />
                      <span>
                        {formatBookingDateTime(ev.from || ev.startAt || ev.reservedStartAt)}
                        {(ev.to || ev.endAt || ev.reservedEndAt) &&
                          ` → ${formatBookingDateTime(ev.to || ev.endAt || ev.reservedEndAt)}`}
                      </span>
                    </p>
                  </div>
                  {ev.status && (
                    <StatusBadge label={formatText(ev.status)} tone="slate" size="xs" />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {nextCursor && (
          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={loadMoreSchedule}
              disabled={loadingMore}
              className="btn btn-outline btn-xs"
            >
              {loadingMore ? "Loading..." : "Load More Events"}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
