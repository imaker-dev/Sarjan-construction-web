import { IconLock } from "@tabler/icons-react";

const DEFAULT_REASON =
  "Requires permission for this scope — contact your administrator.";

/**
 * Wraps any button/control to show a disabled lock state with a hover tooltip
 * when the current user lacks permission or operation eligibility.
 */
export default function PermissionLock({
  allowed = true,
  reason = DEFAULT_REASON,
  permission,
  showCode = false,
  className = "",
  children,
}) {
  if (allowed) return children;

  const tooltip =
    showCode && permission ? `${reason} (${permission})` : reason;

  return (
    <span
      title={tooltip}
      aria-disabled="true"
      className={`group relative inline-flex cursor-not-allowed items-center ${className}`}
    >
      <span className="pointer-events-none inline-flex items-center opacity-55 select-none">
        {children}
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-1.5 -top-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-slate-700 text-white shadow-sm ring-1 ring-white dark:bg-slate-600 dark:ring-slate-900"
      >
        <IconLock size={10} stroke={2.4} />
      </span>
    </span>
  );
}

