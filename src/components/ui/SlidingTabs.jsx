import { NavLink } from "react-router-dom";
import useSlidingIndicator from "@hooks/useSlidingIndicator";

/**
 * Shared accessible tab bar with a GPU-accelerated sliding indicator
 * matching the Sidebar's transition (crisp, bounce-free slide via --ease-standard).
 *
 * Variants:
 * - "pill":      Rounded filled pill sliding behind tabs (for hub navs & segmented toggles)
 * - "underline": Crisp bottom bar sliding under tabs (for dense detail/list pages)
 * - "vertical":  Rounded pill sliding vertically behind stacked rail tabs
 */
export default function SlidingTabs({
  tabs = [],
  value,
  activeTab,
  onChange,
  variant = "underline",
  size = "md",
  fullWidth = false,
  ariaLabel = "Tabs",
  persistKey,
  className = "",
  navClassName = "",
  indicatorClassName = "",
  tabClassName = "",
  scrollWrapperClassName = "",
  showBottomBorder = true,
  scrollIntoView = true,
}) {
  const currentValue = value !== undefined ? value : activeTab;
  const isVertical = variant === "vertical";
  const isPill = variant === "pill" || isVertical;

  const { containerRef, indicatorRef } = useSlidingIndicator({
    activeKey: `${currentValue ?? ""}:${tabs.length}`,
    persistKey,
    mode: isPill ? "pill" : "underline",
    insetX: variant === "underline" ? 8 : 0,
    underlineHeight: 2,
    scrollIntoView: !isVertical && scrollIntoView,
  });

  if (!tabs.length) return null;

  const paddingClass =
    size === "xs"
      ? "px-2.5 py-1.5 text-[11.5px]"
      : size === "sm"
      ? "px-3 py-1.5 text-xs"
      : isVertical
      ? "px-3 py-2 text-[12.5px]"
      : isPill
      ? "px-3.5 py-2 text-[13px]"
      : "px-3.5 py-2.5 text-[13px]";

  const wrapperClasses = isVertical
    ? className
    : `overflow-x-auto no-scrollbar ${
        variant === "underline" && showBottomBorder
          ? "border-b border-slate-200 dark:border-slate-700/70"
          : ""
      } ${scrollWrapperClassName} ${className}`;

  const containerClasses = isVertical
    ? `relative flex flex-col gap-0.5 ${navClassName}`
    : isPill
    ? `relative inline-flex items-center gap-1 rounded-xl bg-slate-100/90 p-1 dark:bg-slate-800/60 ${
        fullWidth ? "flex w-full" : "min-w-max"
      } ${navClassName}`
    : `relative flex items-center gap-1 ${
        fullWidth ? "w-full" : "min-w-max"
      } ${navClassName}`;

  const defaultIndicatorClasses =
    variant === "underline"
      ? "bg-primary-500 rounded-full"
      : variant === "vertical"
      ? "bg-primary-50 dark:bg-primary-500/15 rounded-lg"
      : "bg-primary-500 rounded-lg";

  return (
    <div className={wrapperClasses}>
      <div
        ref={containerRef}
        role="tablist"
        aria-label={ariaLabel}
        aria-orientation={isVertical ? "vertical" : "horizontal"}
        className={containerClasses}
      >
        <span
          ref={indicatorRef}
          aria-hidden="true"
          style={{ opacity: 0 }}
          className={`motion-sliding-indicator pointer-events-none absolute left-0 top-0 z-0 ${defaultIndicatorClasses} ${indicatorClassName}`}
        />

        {tabs.map((tab) => {
          const tabId = tab.value ?? tab.id ?? tab.key ?? tab.to;
          const isActive =
            tab.active !== undefined ? Boolean(tab.active) : currentValue === tabId;
          const Icon = tab.icon;
          const label = tab.label ?? tab.title;
          const hasCount = tab.count !== undefined && tab.count !== null;
          const badge = tab.badge ?? (hasCount ? tab.count : null);

          const activeTextClass =
            variant === "pill"
              ? "text-white font-semibold"
              : "text-primary-600 dark:text-primary-300 font-semibold";
          const inactiveTextClass =
            variant === "pill"
              ? "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white font-medium"
              : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 font-medium";

          const baseItemClass = `relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors duration-[200ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${paddingClass} ${
            isPill ? "rounded-lg" : ""
          } ${fullWidth && !isVertical ? "flex-1 justify-center" : ""} ${
            isVertical ? "w-full justify-start" : ""
          } ${tab.disabled ? "cursor-not-allowed opacity-50" : ""} ${
            isActive ? activeTextClass : inactiveTextClass
          } ${tabClassName}`;

          const content = (
            <>
              {Icon && (
                <Icon
                  size={size === "xs" ? 13 : size === "sm" ? 14 : 15}
                  className="shrink-0"
                />
              )}
              <span className={fullWidth ? "truncate" : undefined}>{label}</span>
              {badge !== null && badge !== undefined && badge !== false && (
                <span
                  className={`inline-flex items-center justify-center rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold leading-none tabular-nums transition-colors duration-[180ms] ${
                    variant === "pill" && isActive
                      ? "bg-white/25 text-white"
                      : isActive
                      ? "bg-primary-100 text-primary-700 dark:bg-primary-500/25 dark:text-primary-200"
                      : "bg-slate-200/80 text-slate-600 dark:bg-slate-700/70 dark:text-slate-300"
                  }`}
                >
                  {badge}
                </span>
              )}
            </>
          );

          if (tab.to) {
            return (
              <NavLink
                key={tabId}
                to={tab.to}
                end={tab.end}
                title={tab.titleAttr}
                data-sliding-active={isActive ? "true" : undefined}
                className={baseItemClass}
              >
                {content}
              </NavLink>
            );
          }

          return (
            <button
              key={tabId}
              type="button"
              role="tab"
              aria-selected={isActive}
              disabled={tab.disabled}
              title={tab.titleAttr}
              data-sliding-active={isActive ? "true" : undefined}
              onClick={() => {
                if (!tab.disabled && onChange) onChange(tabId);
              }}
              className={baseItemClass}
            >
              {content}
            </button>
          );
        })}
      </div>
    </div>
  );
}
