import { useCallback, useEffect, useRef, useState } from "react";
import { NavLink } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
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
  const scrollRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el || isVertical) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(maxScroll > 2 && el.scrollLeft < maxScroll - 2);
  }, [isVertical]);

  useEffect(() => {
    if (isVertical) return undefined;
    const el = scrollRef.current;
    if (!el) return undefined;

    const rafId = requestAnimationFrame(updateScrollState);
    el.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState);

    let ro;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(updateScrollState);
      ro.observe(el);
      if (el.firstElementChild) ro.observe(el.firstElementChild);
    }

    return () => {
      cancelAnimationFrame(rafId);
      el.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
      if (ro) ro.disconnect();
    };
  }, [isVertical, tabs.length, currentValue, updateScrollState]);

  const handleScrollBy = (direction) => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = Math.max(180, Math.round(el.clientWidth * 0.65));
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({
      left: direction * distance,
      behavior: prefersReduced ? "auto" : "smooth",
    });
  };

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

  const showArrows = !isVertical && (canScrollLeft || canScrollRight);

  const tabListNode = (
    <div
      ref={scrollRef}
      className={
        isVertical
          ? className
          : `overflow-x-auto no-scrollbar ${
              variant === "underline" && showBottomBorder && !showArrows
                ? "border-b border-slate-200 dark:border-slate-700/70"
                : ""
            } ${scrollWrapperClassName} ${!showArrows ? className : ""}`
      }
    >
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

  if (isVertical || !showArrows) {
    return tabListNode;
  }

  return (
    <div
      className={`relative flex items-center ${
        variant === "underline" && showBottomBorder
          ? "border-b border-slate-200 dark:border-slate-700/70"
          : ""
      } ${className}`}
    >
      {canScrollLeft && (
        <div className="absolute left-0 top-0 bottom-0 z-20 flex items-center bg-gradient-to-r from-white via-white/95 to-transparent pr-5 dark:from-[#0B1120] dark:via-[#0B1120]/95">
          <button
            type="button"
            onClick={() => handleScrollBy(-1)}
            aria-label="Scroll tabs left"
            title="More tabs to the left"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition-colors hover:border-primary-300 hover:bg-primary-50 hover:text-primary-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 dark:border-slate-700 dark:bg-[#1C2536] dark:text-slate-300 dark:hover:border-primary-500/50 dark:hover:bg-primary-500/15 dark:hover:text-primary-300"
          >
            <ChevronLeft size={15} />
          </button>
        </div>
      )}

      <div className="min-w-0 flex-1">{tabListNode}</div>

      {canScrollRight && (
        <div className="absolute right-0 top-0 bottom-0 z-20 flex items-center bg-gradient-to-l from-white via-white/95 to-transparent pl-5 dark:from-[#0B1120] dark:via-[#0B1120]/95">
          <button
            type="button"
            onClick={() => handleScrollBy(1)}
            aria-label="Scroll tabs right"
            title="More tabs to the right"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition-colors hover:border-primary-300 hover:bg-primary-50 hover:text-primary-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 dark:border-slate-700 dark:bg-[#1C2536] dark:text-slate-300 dark:hover:border-primary-500/50 dark:hover:bg-primary-500/15 dark:hover:text-primary-300"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
