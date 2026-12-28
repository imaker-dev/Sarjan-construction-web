import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { IconClock, IconX } from "@tabler/icons-react";
import { ROUTES } from "@constants/routes";
import { clearClockInReminder } from "@store/slices/auth.slice";

const DISMISSED_KEY_PREFIX = "sarjan:clockin-reminder-dismissed:";

function formatShiftTime(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function isDismissedForDate(businessDate) {
  if (!businessDate || typeof window === "undefined") return false;
  try {
    return sessionStorage.getItem(`${DISMISSED_KEY_PREFIX}${businessDate}`) === "1";
  } catch {
    return false;
  }
}

export default function ClockInReminderBanner() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const clockInReminder = useSelector((state) => state.auth?.clockInReminder);
  const [, setDismissTick] = useState(0);

  if (!clockInReminder?.required) return null;
  if (isDismissedForDate(clockInReminder.businessDate)) return null;

  const shiftTime = formatShiftTime(clockInReminder.shiftStartAt);
  const message =
    clockInReminder.message ||
    "You have not clocked in yet for today. Please clock in to start your shift.";

  const handleDismiss = () => {
    try {
      if (clockInReminder.businessDate) {
        sessionStorage.setItem(
          `${DISMISSED_KEY_PREFIX}${clockInReminder.businessDate}`,
          "1",
        );
      }
    } catch {
      // Ignore storage errors
    }
    setDismissTick((t) => t + 1);
    dispatch(clearClockInReminder());
  };

  const handleClockIn = () => {
    navigate(ROUTES.ATTENDANCE.ROOT);
  };

  return (
    <div
      role="status"
      className="mx-4 mt-4 sm:mx-6 rounded-xl border border-amber-200/90 bg-amber-50/90 px-4 py-3 text-amber-950 transition-all duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
            <IconClock size={18} strokeWidth={1.85} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold leading-5">
              Clock-in reminder
              {clockInReminder.businessDate ? ` (${clockInReminder.businessDate})` : ""}
              {shiftTime ? (
                <span className="ml-2 font-normal text-amber-800/90 dark:text-amber-200/80">
                  Shift started at {shiftTime}
                </span>
              ) : null}
            </p>
            <p className="mt-0.5 text-[12px] text-amber-900/85 dark:text-amber-100/80">
              {message}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={handleClockIn}
            className="rounded-lg bg-amber-600 px-3 py-1.5 text-[12px] font-semibold text-white transition-colors duration-150 hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400"
          >
            Go to Attendance
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss clock-in reminder"
            title="Dismiss"
            className="rounded-lg p-1.5 text-amber-700 transition-colors duration-150 hover:bg-amber-200/70 dark:text-amber-300 dark:hover:bg-amber-500/20"
          >
            <IconX size={16} strokeWidth={2} />
          </button>
        </div>
      </div>
    </div>
  );
}
