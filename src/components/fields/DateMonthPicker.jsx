import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  format,
  parse,
  isValid,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  isToday,
  addMonths,
  subMonths,
  addYears,
  subYears,
} from "date-fns";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  X,
} from "lucide-react";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function parseValue(value, mode) {
  if (!value || typeof value !== "string") return null;
  const pattern = mode === "month" ? "yyyy-MM" : "yyyy-MM-dd";
  const parsed = parse(value, pattern, new Date());
  return isValid(parsed) ? parsed : null;
}

function formatDisplay(date, mode) {
  if (!date) return "";
  return mode === "month" ? format(date, "MMMM, yyyy") : format(date, "dd MMM, yyyy");
}

function formatValue(date, mode) {
  if (!date) return "";
  return mode === "month" ? format(date, "yyyy-MM") : format(date, "yyyy-MM-dd");
}

/**
 * Custom accessible Date & Month picker popover.
 * Clicking anywhere on the trigger opens the calendar/month grid.
 * Emits a synthetic `{ target: { name, id, value, type } }` event on change
 * so it is drop-in compatible with native `<input type="date" | "month">`.
 */
export function DateMonthPicker({
  mode = "date", // "date" | "month"
  id,
  name,
  value = "",
  onChange,
  onBlur,
  placeholder,
  disabled = false,
  error = false,
  min,
  max,
  compact = false,
  className = "",
  ariaLabel,
  ariaInvalid,
  ariaDescribedBy,
  showClear = true,
}) {
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [panelView, setPanelView] = useState(mode === "month" ? "months" : "days");
  const [coords, setCoords] = useState({ top: 0, left: 0 });

  const selectedDate = useMemo(() => parseValue(value, mode), [value, mode]);
  const minDate = useMemo(() => parseValue(min, mode), [min, mode]);
  const maxDate = useMemo(() => parseValue(max, mode), [max, mode]);

  const [viewDate, setViewDate] = useState(() => selectedDate || new Date());

  const emitChange = useCallback(
    (nextValue) => {
      onChange?.({
        target: {
          name: name || "",
          id: id || name || "",
          value: nextValue,
          type: mode,
        },
      });
    },
    [onChange, name, id, mode],
  );

  const isDateDisabled = useCallback(
    (date) => {
      if (minDate && date < minDate) return true;
      if (maxDate && date > maxDate) return true;
      return false;
    },
    [minDate, maxDate],
  );

  const isMonthDisabled = useCallback(
    (year, monthIndex) => {
      const monthStart = new Date(year, monthIndex, 1);
      const monthEnd = endOfMonth(monthStart);
      if (minDate && monthEnd < minDate) return true;
      if (maxDate && monthStart > maxDate) return true;
      return false;
    },
    [minDate, maxDate],
  );

  const computePlacement = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popoverWidth = 288; // w-72
    const popoverHeight =
      popoverRef.current?.offsetHeight || (mode === "month" ? 290 : 350);
    const margin = 8;
    const gap = 6;

    const spaceBelow = window.innerHeight - rect.bottom - margin;
    const spaceAbove = rect.top - margin;

    let top =
      spaceBelow < popoverHeight && spaceAbove > spaceBelow
        ? rect.top - popoverHeight - gap
        : rect.bottom + gap;
    top = Math.max(margin, Math.min(top, window.innerHeight - popoverHeight - margin));

    let left =
      window.innerWidth - rect.left < popoverWidth + margin &&
      rect.right > popoverWidth + margin
        ? rect.right - popoverWidth
        : rect.left;
    left = Math.max(margin, Math.min(left, window.innerWidth - popoverWidth - margin));

    setCoords({ top, left });
  }, [mode]);

  const toggleOpen = () => {
    if (disabled) return;
    if (!open) {
      setViewDate(selectedDate || new Date());
      setPanelView(mode === "month" ? "months" : "days");
      computePlacement();
      setOpen(true);
    } else {
      setOpen(false);
      onBlur?.({ target: { name: name || "", id: id || name || "", value } });
    }
  };

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (e) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target) &&
        (!popoverRef.current || !popoverRef.current.contains(e.target))
      ) {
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

    const handleReposition = () => {
      computePlacement();
    };

    // Re-measure once rendered so actual popover height is used for clamping.
    const rafId = window.requestAnimationFrame(handleReposition);
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("scroll", handleReposition, true);
    window.addEventListener("resize", handleReposition);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("scroll", handleReposition, true);
      window.removeEventListener("resize", handleReposition);
    };
  }, [open, onBlur, name, id, value, computePlacement]);

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(viewDate));
    const end = endOfWeek(endOfMonth(viewDate));
    return eachDayOfInterval({ start, end });
  }, [viewDate]);

  const now = new Date();
  const displayText = selectedDate
    ? formatDisplay(selectedDate, mode)
    : placeholder || (mode === "month" ? "Select month" : "Select date");

  const handleSelectDay = (day) => {
    if (isDateDisabled(day)) return;
    emitChange(formatValue(day, "date"));
    setOpen(false);
  };

  const handleSelectMonth = (monthIndex) => {
    const year = viewDate.getFullYear();
    if (isMonthDisabled(year, monthIndex)) return;
    const picked = new Date(year, monthIndex, 1);
    if (mode === "month") {
      emitChange(formatValue(picked, "month"));
      setOpen(false);
    } else {
      setViewDate(picked);
      setPanelView("days");
    }
  };

  const handleQuickToday = () => {
    const target = mode === "month" ? startOfMonth(new Date()) : new Date();
    if (mode === "month") {
      if (isMonthDisabled(target.getFullYear(), target.getMonth())) return;
    } else if (isDateDisabled(target)) {
      return;
    }
    emitChange(formatValue(target, mode));
    setViewDate(target);
    setOpen(false);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    emitChange("");
    setOpen(false);
  };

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
          className={`truncate ${
            selectedDate
              ? "text-slate-800 dark:text-slate-100"
              : "text-slate-400 dark:text-slate-500"
          }`}
        >
          {displayText}
        </span>

        <span className="flex shrink-0 items-center gap-1 text-slate-400 dark:text-slate-500">
          {showClear && selectedDate && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              aria-label="Clear selection"
              onClick={handleClear}
              className="rounded p-0.5 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-700/70 dark:hover:text-slate-300"
            >
              <X size={13} />
            </span>
          )}
          <Calendar size={compact ? 14 : 16} />
        </span>
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label={mode === "month" ? "Choose month" : "Choose date"}
            style={{ top: `${coords.top}px`, left: `${coords.left}px` }}
            className="motion-popover-enter fixed z-[10050] w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-2xl dark:border-slate-700/80 dark:bg-slate-800"
          >
          {/* Header */}
          <div className="mb-2.5 flex items-center justify-between gap-1">
            <div className="flex items-center gap-0.5">
              {panelView === "days" && (
                <button
                  type="button"
                  onClick={() => setViewDate((d) => subYears(d, 1))}
                  aria-label="Previous year"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-700/70 dark:hover:text-slate-100"
                >
                  <ChevronsLeft size={15} />
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  setViewDate((d) =>
                    panelView === "months" ? subYears(d, 1) : subMonths(d, 1),
                  )
                }
                aria-label={panelView === "months" ? "Previous year" : "Previous month"}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-700/70 dark:hover:text-slate-100"
              >
                <ChevronLeft size={16} />
              </button>
            </div>

            {panelView === "months" ? (
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {viewDate.getFullYear()}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setPanelView("months")}
                className="rounded-lg px-2 py-1 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-700/70"
              >
                {format(viewDate, "MMMM yyyy")}
              </button>
            )}

            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() =>
                  setViewDate((d) =>
                    panelView === "months" ? addYears(d, 1) : addMonths(d, 1),
                  )
                }
                aria-label={panelView === "months" ? "Next year" : "Next month"}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-700/70 dark:hover:text-slate-100"
              >
                <ChevronRight size={16} />
              </button>
              {panelView === "days" && (
                <button
                  type="button"
                  onClick={() => setViewDate((d) => addYears(d, 1))}
                  aria-label="Next year"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-700/70 dark:hover:text-slate-100"
                >
                  <ChevronsRight size={15} />
                </button>
              )}
            </div>
          </div>

          {/* Month Grid */}
          {panelView === "months" && (
            <div className="grid grid-cols-3 gap-1.5 py-1">
              {MONTHS.map((label, idx) => {
                const year = viewDate.getFullYear();
                const isSelected =
                  selectedDate &&
                  selectedDate.getFullYear() === year &&
                  selectedDate.getMonth() === idx;
                const isCurrent =
                  now.getFullYear() === year && now.getMonth() === idx;
                const isDisabled = isMonthDisabled(year, idx);

                return (
                  <button
                    key={label}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => handleSelectMonth(idx)}
                    className={`
                      h-10 rounded-lg text-xs font-medium transition-colors
                      ${
                        isSelected
                          ? "bg-primary-500 text-white shadow-sm"
                          : isCurrent
                            ? "ring-1 ring-inset ring-primary-400/70 text-primary-600 hover:bg-primary-50 dark:text-primary-300 dark:hover:bg-primary-500/15"
                            : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700/70"
                      }
                      ${isDisabled ? "cursor-not-allowed opacity-35 hover:bg-transparent" : "cursor-pointer"}
                    `}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Day Calendar Grid */}
          {panelView === "days" && (
            <>
              <div className="mb-1 grid grid-cols-7 text-center">
                {WEEKDAYS.map((wd) => (
                  <span
                    key={wd}
                    className="py-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500"
                  >
                    {wd}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-0.5">
                {days.map((day) => {
                  const inMonth = isSameMonth(day, viewDate);
                  const isSelected = selectedDate && isSameDay(day, selectedDate);
                  const today = isToday(day);
                  const isDisabled = isDateDisabled(day);

                  return (
                    <button
                      key={day.toISOString()}
                      type="button"
                      disabled={isDisabled}
                      onClick={() => handleSelectDay(day)}
                      className={`
                        mx-auto flex h-8 w-8 items-center justify-center rounded-lg text-xs transition-colors
                        ${
                          isSelected
                            ? "bg-primary-500 font-semibold text-white shadow-sm"
                            : today
                              ? "font-semibold text-primary-600 ring-1 ring-inset ring-primary-400/70 hover:bg-primary-50 dark:text-primary-300 dark:hover:bg-primary-500/15"
                              : inMonth
                                ? "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700/70"
                                : "text-slate-300 hover:bg-slate-50 dark:text-slate-600 dark:hover:bg-slate-700/40"
                        }
                        ${isDisabled ? "cursor-not-allowed opacity-35 hover:bg-transparent" : "cursor-pointer"}
                      `}
                    >
                      {format(day, "d")}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* Footer Quick Actions */}
          <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 dark:border-slate-700/70">
            <button
              type="button"
              onClick={handleQuickToday}
              className="rounded-md px-2 py-1 text-xs font-medium text-primary-600 transition-colors hover:bg-primary-50 dark:text-primary-400 dark:hover:bg-primary-500/15"
            >
              {mode === "month" ? "This Month" : "Today"}
            </button>
            {showClear && selectedDate ? (
              <button
                type="button"
                onClick={handleClear}
                className="rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-700/70 dark:hover:text-slate-200"
              >
                Clear
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-700/70 dark:hover:text-slate-200"
              >
                Close
              </button>
            )}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
