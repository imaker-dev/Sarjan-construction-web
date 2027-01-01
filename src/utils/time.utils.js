/**
 * Centralized 12-hour AM/PM time formatting & conversion utility.
 * Display: strictly 12-hour with AM/PM (e.g. "1:16 AM", "4:05 PM").
 * Wire/API format: standard 24-hour "HH:mm" (e.g. "01:16", "16:05").
 */

const HH_MM_RE = /^(\d{1,2}):(\d{2})(?::\d{2})?$/;

/**
 * Normalize various time inputs to total minutes since midnight (0..1439).
 * Accepts: "HH:mm", "HH:mm:ss", Date, ISO timestamp string, or number (minutes).
 */
export function toMinutesOfDay(input) {
  if (input == null || input === "") return null;

  if (typeof input === "number" && Number.isFinite(input)) {
    const mins = Math.floor(input);
    return ((mins % 1440) + 1440) % 1440;
  }

  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return null;
    return input.getHours() * 60 + input.getMinutes();
  }

  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed) return null;

    const hhmmMatch = HH_MM_RE.exec(trimmed);
    if (hhmmMatch) {
      const h = Number(hhmmMatch[1]);
      const m = Number(hhmmMatch[2]);
      if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
        return h * 60 + m;
      }
      return null;
    }

    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.getHours() * 60 + parsed.getMinutes();
    }
  }

  return null;
}

/**
 * Convert "HH:mm" / Date / ISO / minutes to `{ hour12, minute, period }`.
 */
export function to12HourParts(input) {
  const total = toMinutesOfDay(input);
  if (total === null) return null;
  const h24 = Math.floor(total / 60);
  const minute = total % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const hour12 = h24 % 12 || 12;
  return { hour12, minute, period };
}

/**
 * Convert 12-hour parts `(hour12: 1..12, minute: 0..59, period: "AM"|"PM")`
 * to standard 24-hour `"HH:mm"` string for backend payloads.
 */
export function to24Hour(hour12, minute, period) {
  const h = Number(hour12);
  const m = Number(minute);
  if (!Number.isFinite(h) || h < 1 || h > 12) return "";
  if (!Number.isFinite(m) || m < 0 || m > 59) return "";
  const isPm = String(period).toUpperCase() === "PM";
  const h24 = (h % 12) + (isPm ? 12 : 0);
  return `${String(h24).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * Format any supported time value strictly as 12-hour AM/PM (e.g. "7:46 PM").
 */
export function formatTime12h(input, fallback = "—") {
  const parts = to12HourParts(input);
  if (!parts) return fallback;
  return `${parts.hour12}:${String(parts.minute).padStart(2, "0")} ${parts.period}`;
}

/**
 * Format minutes since midnight (e.g. 76 -> "1:16 AM").
 */
export function formatMinutes12h(minutes, fallback = "—") {
  if (minutes == null || !Number.isFinite(Number(minutes))) return fallback;
  return formatTime12h(Number(minutes), fallback);
}

/**
 * Format a start/end time range strictly in 12-hour AM/PM (e.g. "1:16 AM – 1:50 AM").
 */
export function formatTimeRange12h(start, end, separator = " – ") {
  const s = formatTime12h(start);
  const e = formatTime12h(end);
  if (s === "—" && e === "—") return "—";
  return `${s}${separator}${e}`;
}

/**
 * Current local time as standard 24-hour `"HH:mm"`.
 */
export function getCurrentTime24h() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}
