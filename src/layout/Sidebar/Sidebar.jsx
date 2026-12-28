import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import SidebarLinkGroup from "./SidebarLinkGroup";
import SidebarFooter from "./SidebarFooter";
import { NAV_CONFIG } from "@config/navigation.config";
import { APP_CONFIG } from "@config/app.config";
import { ROUTES } from "@constants/routes";
import { useSidebarPendingCounts } from "@hooks/useSidebarPendingCounts";
import { IconChevronDown, IconChevronsLeft } from "@tabler/icons-react";
import useAccess from "@hooks/useAccess";

function Sidebar({
  mobileOpen,
  setMobileOpen,
  collapsed,
  onToggleCollapse,
  onLogout,
}) {
  const { pathname } = useLocation();
  const navRef = useRef(null);
  const indicatorRef = useRef(null);
  const hasMeasuredRef = useRef(false);
  const { can, user } = useAccess();
  const companyLogoUrl = user?.company?.logoUrl || null;
  const companyName = user?.company?.name || APP_CONFIG.APP_NAME;
  const [failedLogoUrl, setFailedLogoUrl] = useState(null);
  const resolvedLogoSrc =
    companyLogoUrl && failedLogoUrl !== companyLogoUrl ? companyLogoUrl : null;
  const {
    financeWalletPending,
    siteWalletPending,
    leavePending,
    dailyReportsPending,
  } = useSidebarPendingCounts();

  const badgeByPath = {
    [ROUTES.WALLET.FINANCE]: financeWalletPending,
    [ROUTES.WALLET.SITE]: siteWalletPending,
    [ROUTES.LEAVE.ROOT]: leavePending,
    [ROUTES.DAILY_REPORTS.ROOT]: dailyReportsPending,
  };

  const visibleNavConfig = NAV_CONFIG.map((group) => ({
    ...group,
    items: group.items
      .filter((item) => can(item))
      .map((item) => {
        const count = badgeByPath[item.path] || 0;
        const visibleChildren = item.children
          ? item.children.filter((child) => can(child))
          : undefined;
        return {
          ...item,
          ...(visibleChildren ? { children: visibleChildren } : {}),
          ...(count > 0 ? { badge: String(count) } : {}),
        };
      })
      .filter((item) => !item.children || item.children.length > 0),
  })).filter((group) => group.items.length > 0);

  // Collect all registered nav paths/prefixes so longest matching route wins
  // (e.g. /machinery/availability never also activates /machinery).
  const allMatchPatterns = visibleNavConfig.flatMap((group) =>
    group.items.flatMap((item) => {
      const own = [
        ...(item.path ? [item.path] : []),
        ...(item.matchPrefixes || []),
      ];
      const kids = item.children
        ? item.children.flatMap((c) => [
          ...(c.path ? [c.path] : []),
          ...(c.matchPrefixes || []),
        ])
        : [];
      return [...own, ...kids];
    }),
  );

  const bestMatchLength = allMatchPatterns.reduce((best, p) => {
    if (pathname === p || pathname.startsWith(`${p}/`)) {
      return Math.max(best, p.length);
    }
    return best;
  }, 0);

  const isTargetActive = (target) => {
    const patterns = [
      ...(target.path ? [target.path] : []),
      ...(target.matchPrefixes || []),
    ];
    return patterns.some(
      (p) =>
        (pathname === p || pathname.startsWith(`${p}/`)) &&
        p.length === bestMatchLength,
    );
  };

  const isItemActive = (item) => {
    if (item.path || item.matchPrefixes) return isTargetActive(item);
    if (item.children) {
      return item.children.some((child) => isTargetActive(child));
    }
    return false;
  };

  // Smoothly slide the active highlight pill between sidebar menu items.
  useEffect(() => {
    const navEl = navRef.current;
    const pillEl = indicatorRef.current;
    if (!navEl || !pillEl) return undefined;

    const positionPill = () => {
      const childTarget = navEl.querySelector('[data-sidebar-active="true"]');
      const parentTarget = navEl.querySelector('[data-sidebar-parent-active="true"]');

      let target = null;
      let isChild = false;
      if (childTarget) {
        const rect = childTarget.getBoundingClientRect();
        if (rect.height > 4 && rect.width > 4) {
          target = childTarget;
          isChild = childTarget.getAttribute("data-sidebar-level") === "child";
        }
      }
      if (!target && parentTarget) {
        const rect = parentTarget.getBoundingClientRect();
        if (rect.height > 4 && rect.width > 4) {
          target = parentTarget;
        }
      }

      if (!target) {
        pillEl.style.opacity = "0";
        return;
      }

      const navRect = navEl.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const x = targetRect.left - navRect.left + navEl.scrollLeft;
      const y = targetRect.top - navRect.top + navEl.scrollTop;

      if (!hasMeasuredRef.current) {
        pillEl.style.transition = "none";
      } else {
        pillEl.style.transition = "";
      }

      pillEl.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      pillEl.style.width = `${targetRect.width.toFixed(1)}px`;
      pillEl.style.height = `${targetRect.height.toFixed(1)}px`;
      pillEl.style.borderRadius = isChild ? "0.5rem" : "0.75rem";
      pillEl.style.opacity = "1";

      if (!hasMeasuredRef.current) {
        // Commit initial position before enabling transitions on subsequent route changes.
        void pillEl.offsetHeight;
        pillEl.style.transition = "";
        hasMeasuredRef.current = true;
      }
    };

    const rafId = window.requestAnimationFrame(positionPill);
    const timerId = window.setTimeout(positionPill, 240);

    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(positionPill) : null;
    if (observer) observer.observe(navEl);

    const onTransitionEnd = (e) => {
      if (e.propertyName === "grid-template-rows" || e.propertyName === "width") {
        positionPill();
      }
    };
    navEl.addEventListener("transitionend", onTransitionEnd);
    window.addEventListener("resize", positionPill, { passive: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      if (observer) observer.disconnect();
      navEl.removeEventListener("transitionend", onTransitionEnd);
      window.removeEventListener("resize", positionPill);
    };
  }, [pathname, collapsed]);

  return (
    <>
      {/* Mobile backdrop */}
      <div
        className={`fixed inset-0 z-40 bg-black/30 transition-opacity duration-300 dark:bg-black/60 lg:hidden ${mobileOpen ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        onClick={() => setMobileOpen(false)}
      />

      <aside
        className={`fixed left-0 top-0 z-50 flex h-[100dvh] w-64 shrink-0 flex-col overflow-hidden border-r border-slate-200/80 bg-white transition-[width,transform] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] dark:border-white/[0.07] dark:bg-gradient-to-b dark:from-[#141A2E] dark:via-[#151C32] dark:to-[#101526] lg:relative ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          } ${collapsed ? "lg:w-20" : "lg:w-64"}`}
      >
        {/* Logo + Collapse Toggle */}
        <div
          className={`relative z-10 flex h-16 shrink-0 items-center ${collapsed ? "lg:justify-center lg:px-2 px-5 justify-between" : "justify-between px-4"
            }`}
        >
          <NavLink to="/" className="flex min-w-0 items-center overflow-hidden">
            {/* Collapsed icon - desktop only */}
            <img
              src={resolvedLogoSrc || APP_CONFIG.LOGO_ICON}
              alt={`${companyName} logo`}
              onError={() => {
                if (companyLogoUrl) setFailedLogoUrl(companyLogoUrl);
              }}
              className={`shrink-0 object-contain transition-all duration-300 ${collapsed
                  ? "hidden max-h-9 w-9 opacity-0 lg:block lg:opacity-100"
                  : "hidden w-0 opacity-0"
                }`}
            />

            {/* Full logo */}
            <img
              src={resolvedLogoSrc || APP_CONFIG.LOGO}
              alt={`${companyName} logo`}
              onError={() => {
                if (companyLogoUrl) setFailedLogoUrl(companyLogoUrl);
              }}
              className={`max-h-11 object-contain transition-all duration-300 ${collapsed
                  ? "w-32 opacity-100 lg:w-0 lg:opacity-0"
                  : resolvedLogoSrc
                    ? "max-w-[165px] opacity-100"
                    : "w-40 opacity-100"
                }`}
            />
          </NavLink>

          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className={`hidden h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500 transition-all duration-200 hover:bg-slate-100 hover:text-slate-800 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-300 dark:hover:bg-white/[0.12] dark:hover:text-white lg:flex ${collapsed ? "lg:absolute lg:-right-0 lg:hidden" : ""
                }`}
            >
              <IconChevronsLeft size={15} strokeWidth={2} />
            </button>
          )}
        </div>

        {/* Context / Promo Card (hidden when collapsed) */}
        <div
          className={`relative z-10 shrink-0 px-3.5 pb-1 transition-all duration-200 ${collapsed ? "lg:hidden" : ""
            }`}
        >
          <div className="relative overflow-hidden rounded-xl border border-primary-200/70 bg-gradient-to-br from-primary-50 via-white to-primary-100/60 px-3.5 py-3 dark:border-white/[0.09] dark:from-[#232C4A] dark:via-[#1C2440] dark:to-[#171E36]">
            <div className="relative z-10 max-w-[68%]">
              <p className="text-[12.5px] font-semibold leading-tight text-slate-800 dark:text-white">
                Project Management
              </p>
              <p className="mt-1 text-[10.5px] font-medium text-slate-500 dark:text-slate-300/80">
                Sites • Machinery • Workforce
              </p>
            </div>
            <img
              src="/Images/sidebar-top.webp"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-0.5 right-0 h-16 w-24 object-contain object-right-bottom opacity-95"
            />
            {/* Corner theme accent triangle */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 right-0 h-4 w-4 bg-primary-500 [clip-path:polygon(100%_0,100%_100%,0_100%)]"
            />
          </div>
        </div>

        {/* Navigation */}
        <nav
          ref={navRef}
          className="no-scrollbar relative z-10 flex-1 space-y-5 overflow-y-auto px-3.5 py-4"
        >
          {/* Sliding active highlight pill */}
          <span
            ref={indicatorRef}
            aria-hidden="true"
            style={{ opacity: 0 }}
            className="pointer-events-none absolute left-0 top-0 z-0 rounded-xl bg-primary-500 transition-[transform,width,height,opacity,border-radius] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none will-change-transform"
          />

          {visibleNavConfig.map((group) => (
            <div key={group.section} className="relative z-10">
              <p
                className={`mb-2 h-4 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-primary-200/60 ${collapsed ? "lg:px-0 lg:text-center" : ""
                  }`}
              >
                <span className={collapsed ? "lg:hidden" : ""}>
                  {group.section}
                </span>
                <span className={`hidden ${collapsed ? "lg:inline" : ""}`}>
                  •••
                </span>
              </p>

              <ul className="space-y-1">
                {group.items.map((item) => {
                  const active = isItemActive(item);
                  const Icon = item.icon;

                  if (item.children) {
                    return (
                      <SidebarLinkGroup
                        key={item.title}
                        activecondition={active}
                      >
                        {(handleClick, open) => (
                          <div>
                            <Link
                              to="#"
                              data-sidebar-parent-active={active ? "true" : undefined}
                              title={collapsed ? item.title : undefined}
                              onClick={(e) => {
                                e.preventDefault();
                                handleClick();
                              }}
                              className={`flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 transition-colors duration-200 ${active
                                  ? "bg-primary-50 text-primary-700 ring-1 ring-primary-200/70 dark:bg-primary-500/20 dark:text-white dark:ring-primary-400/25"
                                  : open
                                    ? "text-slate-900 hover:bg-slate-100/80 dark:text-white dark:hover:bg-white/[0.06]"
                                    : "text-slate-600 hover:bg-slate-100/80 dark:text-slate-300 dark:hover:bg-white/[0.06]"
                                } ${collapsed ? "lg:justify-center lg:gap-0 lg:px-0" : "justify-between"}`}
                            >
                              <span
                                className={`flex items-center gap-3 overflow-hidden ${collapsed ? "lg:gap-0" : ""}`}
                              >
                                <Icon
                                  className="h-5 w-5 shrink-0"
                                  strokeWidth={1.75}
                                />

                                <span
                                  className={`overflow-hidden whitespace-nowrap text-[13.5px] font-medium transition-all duration-300 ${collapsed
                                      ? "lg:max-w-0 lg:opacity-0"
                                      : "lg:max-w-[160px] lg:opacity-100"
                                    }`}
                                >
                                  {item.title}
                                </span>
                              </span>

                              <span
                                className={`flex items-center overflow-hidden transition-all duration-300 ${collapsed
                                    ? "lg:max-w-0 lg:gap-0 lg:opacity-0"
                                    : "gap-2 lg:max-w-[80px] lg:opacity-100"
                                  }`}
                              >
                                {item.badge && (
                                  <span className="rounded-full bg-primary-500 px-2 py-0.5 text-[10.5px] font-semibold text-white">
                                    {item.badge.text || item.badge}
                                  </span>
                                )}

                                <IconChevronDown
                                  className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] dark:text-slate-400 ${open ? "rotate-180" : ""
                                    }`}
                                />
                              </span>
                            </Link>

                            <div
                              data-open={open ? "true" : "false"}
                              className={`grid transition-[grid-template-rows,opacity] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${collapsed ? "lg:hidden" : ""
                                } ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
                            >
                              <div className="overflow-hidden">
                                <ul className="my-1.5 ml-[21px] space-y-0.5 border-l border-slate-200 pl-3 dark:border-white/[0.12]">
                                  {item.children.map((child) => {
                                    const childActive = isTargetActive(child);

                                    return (
                                      <li key={child.title}>
                                        <NavLink
                                          to={child.path}
                                          data-sidebar-active={childActive ? "true" : undefined}
                                          data-sidebar-level="child"
                                          onClick={() => setMobileOpen(false)}
                                          className={`relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] leading-5 transition-colors duration-[200ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${childActive
                                              ? "bg-transparent font-semibold text-white"
                                              : "font-normal text-slate-500 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-300/80 dark:hover:bg-white/[0.06] dark:hover:text-white"
                                            }`}
                                        >
                                          <span
                                            className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-[180ms] ${childActive
                                                ? "bg-white"
                                                : "bg-slate-300 dark:bg-slate-500"
                                              }`}
                                          />
                                          <span className="truncate">
                                            {child.title}
                                          </span>
                                        </NavLink>
                                      </li>
                                    );
                                  })}
                                </ul>
                              </div>
                            </div>
                          </div>
                        )}
                      </SidebarLinkGroup>
                    );
                  }

                  return (
                    <li key={item.title}>
                      <NavLink
                        to={item.path}
                        data-sidebar-active={active ? "true" : undefined}
                        data-sidebar-level="root"
                        onClick={() => setMobileOpen(false)}
                        title={collapsed ? item.title : undefined}
                        className={`relative flex items-center gap-2 rounded-xl px-3 py-2.5 transition-colors duration-[200ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${active
                            ? "bg-transparent text-white"
                            : "text-slate-600 hover:bg-slate-100/80 dark:text-slate-300 dark:hover:bg-white/[0.06]"
                          } ${collapsed ? "lg:justify-center lg:gap-0 lg:px-0" : "justify-between"}`}
                      >
                        <span
                          className={`flex items-center gap-3 overflow-hidden ${collapsed ? "lg:gap-0" : ""}`}
                        >
                          <Icon
                            className="h-5 w-5 shrink-0"
                            strokeWidth={1.75}
                          />

                          <span
                            className={`overflow-hidden whitespace-nowrap text-[13.5px] font-medium transition-all duration-300 ${collapsed
                                ? "lg:max-w-0 lg:opacity-0"
                                : "lg:max-w-[160px] lg:opacity-100"
                              }`}
                          >
                            {item.title}
                          </span>
                        </span>

                        {item.badge && (
                          <span
                            className={`shrink-0 overflow-hidden rounded-full px-2 py-0.5 text-[10.5px] font-semibold transition-all duration-300 ${active
                                ? "bg-white/25 text-white"
                                : "bg-primary-500 text-white"
                              } ${collapsed ? "lg:max-w-0 lg:px-0 lg:opacity-0" : "lg:max-w-[60px] lg:opacity-100"}`}
                          >
                            {item.badge.text || item.badge}
                          </span>
                        )}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <SidebarFooter collapsed={collapsed} onLogout={onLogout} />
      </aside>
    </>
  );
}

export default Sidebar;
