import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  IconExternalLink,
  IconHistory,
  IconMapPin,
  IconRefresh,
} from "@tabler/icons-react";
import ModalBasic from "@components/ui/ModalBasic";
import StatusBadge from "@components/ui/StatusBadge";
import EntityLink from "@components/ui/EntityLink";
import machineryBookingApi from "@store/api/machineryBooking.api";
import { ROUTES } from "@constants/routes";
import { extractList } from "@utils/api.utils";
import { formatText } from "@utils/text.utils";
import {
  ALLOCATION_STATUS_LABELS,
  ALLOCATION_STATUS_TONES,
  AVAILABILITY_STATE_LABELS,
  AVAILABILITY_STATE_TONES,
  OVERSIGHT_ACTIVITY_KINDS,
  formatBookingDateTime,
  formatBookingErrorMessage,
} from "../booking.constants";

export default function OversightMachineDrawer({ machineId, initialItem, onClose }) {
  const [detail, setDetail] = useState(initialItem || null);
  const [activity, setActivity] = useState([]);
  const [selectedKinds, setSelectedKinds] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [loadingActivity, setLoadingActivity] = useState(false);
  const [error, setError] = useState(null);

  const loadDetail = useCallback(async () => {
    if (!machineId) return;
    setLoadingDetail(true);
    setError(null);
    try {
      const res = await machineryBookingApi.getOversightMachineApi(machineId);
      setDetail(res.data?.item || res.data);
    } catch (err) {
      setError(formatBookingErrorMessage(err, "Failed to load machine oversight"));
    } finally {
      setLoadingDetail(false);
    }
  }, [machineId]);

  const loadActivity = useCallback(
    async (cursor = null) => {
      if (!machineId) return;
      setLoadingActivity(true);
      try {
        const res = await machineryBookingApi.listOversightMachineActivityApi(machineId, {
          ...(selectedKinds.length ? { kinds: selectedKinds.join(",") } : {}),
          ...(cursor ? { cursor } : {}),
          limit: 30,
        });
        const rows = extractList(res.data, "items");
        setActivity((prev) => (cursor ? [...prev, ...rows] : rows));
        setNextCursor(res.data?.nextCursor ?? null);
      } catch (err) {
        setError(formatBookingErrorMessage(err, "Failed to load machine activity"));
      } finally {
        setLoadingActivity(false);
      }
    },
    [machineId, selectedKinds]
  );

  useEffect(() => {
    if (!machineId) return undefined;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setDetail(initialItem || null);
      setActivity([]);
      setNextCursor(null);
      loadDetail();
    });
    return () => {
      active = false;
    };
  }, [machineId, initialItem, loadDetail]);

  useEffect(() => {
    if (!machineId) return undefined;
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadActivity(null);
    });
    return () => {
      active = false;
    };
  }, [machineId, selectedKinds, loadActivity]);

  const toggleKind = (kind) => {
    setSelectedKinds((prev) =>
      prev.includes(kind) ? prev.filter((k) => k !== kind) : [...prev, kind]
    );
  };

  const m = detail?.machine;
  const alloc = detail?.currentAllocation;
  const loc = detail?.lastRecordedLocation;

  return (
    <ModalBasic
      isOpen={Boolean(machineId)}
      onClose={onClose}
      title={m ? `${m.name} (${m.code})` : "Machine Oversight"}
      size="xl"
    >
      <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </div>
        )}

        {detail && (
          <>
            {/* Top Status Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700/60 dark:bg-slate-800/40">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  label={
                    AVAILABILITY_STATE_LABELS[detail.availabilityNow] ||
                    formatText(detail.availabilityNow || "UNAVAILABLE")
                  }
                  tone={AVAILABILITY_STATE_TONES[detail.availabilityNow] || "slate"}
                  size="sm"
                />
                {detail.readiness?.state && (
                  <StatusBadge
                    label={
                      detail.readiness.state === "READY"
                        ? "Safety Ready"
                        : formatText(detail.readiness.state)
                    }
                    tone={detail.readiness.state === "READY" ? "emerald" : "rose"}
                    size="sm"
                  />
                )}
                {detail.site?.id && (
                  <EntityLink type="site" id={detail.site.id} className="text-xs font-semibold">
                    {detail.site.name}
                  </EntityLink>
                )}
                {detail.responsibleDepartment?.id && (
                  <EntityLink
                    type="department"
                    id={detail.responsibleDepartment.id}
                    className="text-xs text-slate-500 dark:text-slate-400"
                  >
                    • {detail.responsibleDepartment.name}
                  </EntityLink>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    loadDetail();
                    loadActivity(null);
                  }}
                  disabled={loadingDetail || loadingActivity}
                  className="btn btn-outline btn-xs inline-flex items-center gap-1"
                >
                  <IconRefresh size={13} className={loadingDetail ? "animate-spin" : ""} />
                  <span>Refresh</span>
                </button>
                {m?.id && (
                  <Link
                    to={`${ROUTES.MACHINERY.DETAILS}?machineId=${m.id}`}
                    className="btn btn-primary btn-xs inline-flex items-center gap-1"
                  >
                    <span>Open Machine Page</span>
                    <IconExternalLink size={13} />
                  </Link>
                )}
              </div>
            </div>

            {/* Last Recorded Location (Not Live GPS) */}
            <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-white">
                  <IconMapPin size={15} className="text-indigo-500" />
                  <span>Last Recorded Location</span>
                </h4>
                <StatusBadge label="Last Recorded (Not Live GPS)" tone="slate" size="xs" />
              </div>
              {loc ? (
                <div className="text-slate-600 dark:text-slate-300 space-y-1">
                  <p className="font-medium text-slate-800 dark:text-slate-100">
                    {loc.text || "Coordinates recorded"}
                    {loc.gpsLat != null && loc.gpsLng != null && (
                      <a
                        href={`https://maps.google.com/?q=${loc.gpsLat},${loc.gpsLng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-2 text-indigo-600 hover:underline dark:text-indigo-400"
                      >
                        Map ({Number(loc.gpsLat).toFixed(4)}, {Number(loc.gpsLng).toFixed(4)})
                      </a>
                    )}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Source: {formatText(loc.source || "WORK_REPORT")}
                    {loc.reportKind ? ` (${formatText(loc.reportKind)})` : ""}
                    {loc.serverRecordedAt
                      ? ` • Recorded ${formatBookingDateTime(loc.serverRecordedAt)}`
                      : ""}
                    {loc.allocationCode ? ` • Booking ${loc.allocationCode}` : ""}
                  </p>
                </div>
              ) : (
                <p className="text-slate-500 dark:text-slate-400">
                  No work-report location recorded yet.
                </p>
              )}
            </section>

            {/* Current Booking — 3-Way Time Breakdown */}
            {alloc && (
              <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h4 className="font-semibold text-slate-800 dark:text-white">
                      Active Booking — {alloc.code}
                    </h4>
                    <StatusBadge
                      label={
                        ALLOCATION_STATUS_LABELS[alloc.status] || formatText(alloc.status)
                      }
                      tone={ALLOCATION_STATUS_TONES[alloc.status] || "indigo"}
                      size="xs"
                    />
                    {alloc.late && <StatusBadge label="Overdue" tone="rose" size="xs" />}
                  </div>
                  <Link
                    to={ROUTES.MACHINERY.ALLOCATION_DETAILS.replace(":id", alloc.allocationId)}
                    className="btn btn-outline btn-xs"
                  >
                    Open Booking Details
                  </Link>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700/60">
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                      Approved Plan
                    </span>
                    <span className="mt-1 block font-medium tabular-nums">
                      {formatBookingDateTime(alloc.approvedStartAt)} →{" "}
                      {formatBookingDateTime(alloc.approvedEndAt)}
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700/60">
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                      Physical Custody
                    </span>
                    <span className="mt-1 block font-medium tabular-nums">
                      Handover: {formatBookingDateTime(alloc.handoverAt)}
                    </span>
                    <span className="block text-[11px] text-slate-500 tabular-nums">
                      Started: {formatBookingDateTime(alloc.workStartedAt)}
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700/60">
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                      Blocked Window (Incl. Buffer)
                    </span>
                    <span className="mt-1 block font-medium tabular-nums">
                      {formatBookingDateTime(alloc.effectiveStartAt)} →{" "}
                      {formatBookingDateTime(alloc.effectiveEndAt)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 text-[11px] text-slate-500 dark:text-slate-400">
                  {alloc.requestingDepartment?.name && (
                    <span>
                      Dept: <strong className="text-slate-700 dark:text-slate-200">{alloc.requestingDepartment.name}</strong>
                    </span>
                  )}
                  {alloc.operator?.displayName && (
                    <span>
                      Operator: <strong className="text-slate-700 dark:text-slate-200">{alloc.operator.displayName}</strong>
                    </span>
                  )}
                  {alloc.workReportRequired && (
                    <span>
                      Completion Review:{" "}
                      <strong className="text-slate-700 dark:text-slate-200">
                        {formatText(alloc.completionReviewStatus || "NONE")}
                      </strong>
                    </span>
                  )}
                </div>
              </section>
            )}
          </>
        )}

        {/* 11-Kind Immutable Activity Feed */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-white">
              <IconHistory size={16} className="text-indigo-500" />
              <span>Machine Activity History ({activity.length})</span>
            </h4>
            {selectedKinds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedKinds([])}
                className="text-xs text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Clear filters
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {OVERSIGHT_ACTIVITY_KINDS.map((k) => {
              const active = selectedKinds.includes(k.value);
              return (
                <button
                  key={k.value}
                  type="button"
                  onClick={() => toggleKind(k.value)}
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                    active
                      ? "border-indigo-600 bg-indigo-600 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {k.label}
                </button>
              );
            })}
          </div>

          {loadingActivity && !activity.length ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
              Loading activity history...
            </p>
          ) : !activity.length ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
              No recorded activity matches the selected filters.
            </p>
          ) : (
            <div className="space-y-2 text-xs">
              {activity.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-lg border border-slate-200 p-3 dark:border-slate-700/60"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge label={formatText(ev.kind)} tone="indigo" size="xs" />
                      <span className="font-semibold text-slate-800 dark:text-slate-100">
                        {formatText(ev.action)}
                      </span>
                      {ev.allocationCode && ev.allocationId && (
                        <Link
                          to={ROUTES.MACHINERY.ALLOCATION_DETAILS.replace(":id", ev.allocationId)}
                          className="font-mono text-[11px] text-indigo-600 hover:underline dark:text-indigo-400"
                        >
                          {ev.allocationCode}
                        </Link>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatBookingDateTime(ev.at)}
                    </span>
                  </div>
                  {(ev.summary || ev.actor?.displayName) && (
                    <p className="mt-1 text-slate-600 dark:text-slate-300">
                      {ev.summary || ""}
                      {ev.actor?.displayName
                        ? `${ev.summary ? " • " : ""}by ${ev.actor.displayName}`
                        : ""}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {nextCursor && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => loadActivity(nextCursor)}
                disabled={loadingActivity}
                className="btn btn-outline btn-xs"
              >
                {loadingActivity ? "Loading..." : "Load More Activity"}
              </button>
            </div>
          )}
        </section>
      </div>
    </ModalBasic>
  );
}
