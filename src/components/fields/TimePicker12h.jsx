import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { Clock, X } from "lucide-react";
import {
  formatTime12h,
  getCurrentTime24h,
  to12HourParts,
  to24Hour,
} from "@utils/time.utils";

const HOURS = Array.from({ length: 12 }, (_, i) => i + 1); // 1..12
const MINUTES = Array.from({ length: 60 }, (_, i) => i); // 0..59
const PERIODS = ["AM", "PM"];

/**
 * Custom 12-hour AM/PM Time Picker popover.
 * - Always displays 12-hour format with AM/PM.
 * - Emits standard 24-hour `"HH:mm"` via `{ target: { name, id, value, type: "time" } }`.
 * - 1-minute precision.
 */
export function TimePicker12h({
  id,
  name,
  value = "",
  onChange,
  onBlur,
  placeholder = "Select time",
  disabled = false,
  error = false,
  compact = false,
  className = "",
  ariaLabel,
  ariaInvalid,
  ariaDescribedBy,
  showClear = true,
}) {
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const hourListRef = useRef(null);
  const minuteListRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const [openUp, setOpenUp] = useState(false);

  const parts = useMemo(() => to12HourParts(value), [value]);
  const [draftHour, setDraftHour] = useState(() => parts?.hour12 ?? 9);
  const [draftMinute, setDraftMinute] = useState(() => parts?.minute ?? 0);
  const [draftPeriod, setDraftPeriod] = useState(() => parts?.period ?? "AM");

  const emitChange = useCallback(
    (nextValue24) => {
      onChange?.({
        target: {
          name: name || "",
          id: id || name || "",
          value: nextValue24,
          type: "time",
        },
      });
    },
    [onChange, name, id],
  );

  const computePlacement = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popoverWidth = 256; // w-64
    const popoverHeight = 280;
    const spaceRight = window.innerWidth - rect.left;
    const spaceBelow = window.innerHeight - rect.bottom;
    setAlignRight(spaceRight < popoverWidth && rect.right > popoverWidth);
    setOpenUp(spaceBelow < popoverHeight && rect.top > popoverHeight);
  }, []);

  const toggleOpen = () => {
    if (disabled) return;
    if (!open) {
      const current = to12HourParts(value) || to12HourParts(getCurrentTime24h());
      if (current) {
        setDraftHour(current.hour12);
        setDraftMinute(current.minute);
        setDraftPeriod(current.period);
      }
      computePlacement();
      setOpen(true);
    } else {
      setOpen(false);
      onBlur?.({ target: { name: name || "", id: id || name || "", value } });
    }
  };

  // Scroll selected hour & minute into view when popover opens
  useEffect(() => {
    if (!open) return;
    const scrollToActive = (listEl) => {
      const active = listEl?.querySelector('[data-active="true"]');
      if (active) active.scrollIntoView({ block: "center" });
    };
    const raf = requestAnimationFrame(() => {
      scrollToActive(hourListRef.current);
      scrollToActive(minuteListRef.current);
    });
    return () => cancelAnimationFrame(raf);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
        onBlur?.({ target: { name: name || "", id: id || name || "", value } });
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onBlur, name, id, value]);

  const applySelection = (h, m, p) => {
    setDraftHour(h);
    setDraftMinute(m);
    setDraftPeriod(p);
    emitChange(to24Hour(h, m, p));
  };

  const handleNow = () => {
    const now24 = getCurrentTime24h();
    const nowParts = to12HourParts(now24);
    if (nowParts) {
      setDraftHour(nowParts.hour12);
      setDraftMinute(nowParts.minute);
      setDraftPeriod(nowParts.period);
    }
    emitChange(now24);
    setOpen(false);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    emitChange("");
    setOpen(false);
  };

  const displayText = parts ? formatTime12h(value) : placeholder;

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      <button
        ref={triggerRef}
        id={id || name}
        type="button"
        disabled={disabled}
        onClick={toggleOpen}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        className={`
          form-input flex w-full items-center justify-between gap-2 text-left transition-colors
          ${compact ? "h-9 px-3 text-xs" : "px-3.5"}
          ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}
          ${error ? "is-invalid" : ""}
          ${open ? "ring-2 ring-primary-500/25 border-primary-500 dark:border-primary-400" : ""}
        `}
      >
        <span
          className={`truncate tabular-nums ${
            parts
              ? "text-slate-800 dark:text-slate-100"
              : "text-slate-400 dark:text-slate-500"
          }`}
        >
          {displayText}
        </span>

        <span className="flex shrink-0 items-center gap-1 text-slate-400 dark:text-slate-500">
          {showClear && parts && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              aria-label="Clear time"
              onClick={handleClear}
              className="rounded p-0.5 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-700/70 dark:hover:text-slate-300"
            >
              <X size={13} />
            </span>
          )}
          <Clock size={compact ? 14 : 16} />
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Select time (12-hour AM/PM)"
          className={`
            motion-popover-enter absolute z-50 w-64 rounded-xl border border-slate-200 bg-white p-3 shadow-xl
            dark:border-slate-700/80 dark:bg-slate-800
            ${alignRight ? "right-0" : "left-0"}
            ${openUp ? "bottom-full mb-1.5" : "top-full mt-1.5"}
          `}
        >
          {/* Preview header */}
          <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-700/70">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
              12-Hour Time
            </span>
            <span className="font-mono text-xs font-semibold tabular-nums text-primary-600 dark:text-primary-400">
              {draftHour}:{String(draftMinute).padStart(2, "0")} {draftPeriod}
            </span>
          </div>

          {/* 3-column selector: Hour | Minute | AM/PM */}
          <div className="grid grid-cols-3 gap-1.5">
            <div>
              <div className="mb-1 text-center text-[10px] font-semibold uppercase text-slate-400">
                Hr
              </div>
              <div
                ref={hourListRef}
                className="max-h-44 space-y-0.5 overflow-y-auto pr-0.5"
              >
                {HOURS.map((h) => {
                  const active = h === draftHour;
                  return (
                    <button
                      key={h}
                      type="button"
                      data-active={active}
                      onClick={() => applySelection(h, draftMinute, draftPeriod)}
                      className={`w-full rounded-lg py-1.5 text-center text-xs font-medium tabular-nums transition-colors ${
                        active
                          ? "bg-primary-500 text-white shadow-sm"
                          : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700/70"
                      }`}
                    >
                      {String(h).padStart(2, "0")}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1 text-center text-[10px] font-semibold uppercase text-slate-400">
                Min
              </div>
              <div
                ref={minuteListRef}
                className="max-h-44 space-y-0.5 overflow-y-auto pr-0.5"
              >
                {MINUTES.map((m) => {
                  const active = m === draftMinute;
                  return (
                    <button
                      key={m}
                      type="button"
                      data-active={active}
                      onClick={() => applySelection(draftHour, m, draftPeriod)}
                      className={`w-full rounded-lg py-1.5 text-center text-xs font-medium tabular-nums transition-colors ${
                        active
                          ? "bg-primary-500 text-white shadow-sm"
                          : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700/70"
                      }`}
                    >
                      {String(m).padStart(2, "0")}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1 text-center text-[10px] font-semibold uppercase text-slate-400">
                AM/PM
              </div>
              <div className="space-y-1.5">
                {PERIODS.map((p) => {
                  const active = p === draftPeriod;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => applySelection(draftHour, draftMinute, p)}
                      className={`w-full rounded-lg py-2.5 text-center text-xs font-semibold transition-colors ${
                        active
                          ? "bg-primary-500 text-white shadow-sm"
                          : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700/70"
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 dark:border-slate-700/70">
            <button
              type="button"
              onClick={handleNow}
              className="rounded-md px-2 py-1 text-xs font-medium text-primary-600 transition-colors hover:bg-primary-50 dark:text-primary-400 dark:hover:bg-primary-500/15"
            >
              Now
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700/70"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
