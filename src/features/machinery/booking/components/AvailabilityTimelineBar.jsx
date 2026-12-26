import { useMemo } from "react";
import { formatText } from "@utils/text.utils";
import {
  TIMELINE_WINDOW_COLORS,
  formatBookingDateTime,
} from "../booking.constants";

/**
 * Pure CSS/Tailwind horizontal timeline bar visualizing machine availability windows.
 */
export default function AvailabilityTimelineBar({
  windows = [],
  rangeFrom,
  rangeTo,
  compact = false,
}) {
  const { startMs, endMs, bars, ticks } = useMemo(() => {
    const fallbackStart = new Date();
    fallbackStart.setHours(0, 0, 0, 0);
    const fallbackEnd = new Date(fallbackStart.getTime() + 48 * 60 * 60 * 1000);

    const s = rangeFrom ? new Date(rangeFrom).getTime() : fallbackStart.getTime();
    const e = rangeTo ? new Date(rangeTo).getTime() : fallbackEnd.getTime();
    const span = Math.max(e - s, 60 * 60 * 1000);

    const mapped = (Array.isArray(windows) ? windows : [])
      .map((w, idx) => {
        const ws = new Date(w.from || w.startAt).getTime();
        const we = new Date(w.to || w.endAt || e).getTime();
        if (Number.isNaN(ws) || Number.isNaN(we) || we <= s || ws >= e) return null;
        const clampedStart = Math.max(ws, s);
        const clampedEnd = Math.min(we, e);
        const leftPct = ((clampedStart - s) / span) * 100;
        const widthPct = Math.max(((clampedEnd - clampedStart) / span) * 100, 1.5);
        const kind = String(w.kind || "DEFAULT").toUpperCase();
        return {
          key: w.id || `${kind}-${idx}-${ws}`,
          kind,
          label: w.label || formatText(kind),
          from: w.from || w.startAt,
          to: w.to || w.endAt,
          leftPct,
          widthPct,
          colorClass: TIMELINE_WINDOW_COLORS[kind] || TIMELINE_WINDOW_COLORS.DEFAULT,
        };
      })
      .filter(Boolean);

    const tickCount = compact ? 3 : 5;
    const isShortSpan = span <= 72 * 60 * 60 * 1000;
    const tickList = Array.from({ length: tickCount }, (_, i) => {
      const pct = (i / (tickCount - 1)) * 100;
      const ms = s + (span * i) / (tickCount - 1);
      return {
        pct,
        label: new Date(ms).toLocaleString(
          undefined,
          isShortSpan
            ? { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }
            : { month: "short", day: "numeric" }
        ),
      };
    });

    return { startMs: s, endMs: e, bars: mapped, ticks: tickList };
  }, [compact, rangeFrom, rangeTo, windows]);

  const distinctKinds = useMemo(
    () => Array.from(new Set(bars.map((b) => b.kind))),
    [bars]
  );

  return (
    <div className="space-y-2">
      <div
        role="img"
        aria-label={`Availability timeline from ${formatBookingDateTime(startMs)} to ${formatBookingDateTime(endMs)} with ${bars.length} blocked period(s)`}
        className={`relative w-full overflow-hidden rounded-lg border border-slate-200 bg-emerald-50/70 dark:border-slate-700/60 dark:bg-emerald-950/20 ${
          compact ? "h-7" : "h-10"
        }`}
      >
        {bars.map((b) => (
          <div
            key={b.key}
            title={`${b.label}: ${formatBookingDateTime(b.from)} → ${formatBookingDateTime(b.to)}`}
            style={{ left: `${b.leftPct}%`, width: `${b.widthPct}%` }}
            className={`absolute top-1 bottom-1 flex items-center overflow-hidden rounded border px-1.5 text-[10px] font-semibold shadow-sm transition-opacity hover:opacity-95 ${b.colorClass}`}
          >
            <span className="truncate">{b.label}</span>
          </div>
        ))}
        {bars.length === 0 && (
          <div className="flex h-full items-center justify-center text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
            Available for the entire selected date range
          </div>
        )}
      </div>

      <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
        {ticks.map((t) => (
          <span key={`${t.pct}-${t.label}`}>{t.label}</span>
        ))}
      </div>

      {!compact && distinctKinds.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-200 border border-emerald-400 dark:bg-emerald-900/60" />
            <span>Free</span>
          </span>
          {distinctKinds.map((kind) => (
            <span key={kind} className="inline-flex items-center gap-1.5">
              <span
                className={`h-2.5 w-2.5 rounded-sm border ${
                  TIMELINE_WINDOW_COLORS[kind] || TIMELINE_WINDOW_COLORS.DEFAULT
                }`}
              />
              <span>{formatText(kind)}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
