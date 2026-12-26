import { useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import SidebarLinkGroup from "./SidebarLinkGroup";
import SidebarFooter from "./SidebarFooter";
import { NAV_CONFIG } from "@config/navigation.config";
import { APP_CONFIG } from "@config/app.config";
import { ROUTES } from "@constants/routes";
import { useSidebarPendingCounts } from "@hooks/useSidebarPendingCounts";
import { IconChevronDown } from "@tabler/icons-react";
import useAccess from "@hooks/useAccess";

function Sidebar({ mobileOpen, setMobileOpen, collapsed, onLogout }) {
  const { pathname } = useLocation();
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

  return (
    <>
      {/* Mobile backdrop */}
      <div
        className={`fixed inset-0 z-40 bg-black/30 transition-opacity duration-300 dark:bg-black/50 lg:hidden ${mobileOpen ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        onClick={() => setMobileOpen(false)}
      />

      <aside
        className={`fixed left-0 top-0 z-50 flex h-[100dvh] w-64 shrink-0 flex-col border-border border-r bg-background  lg:static ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          } ${collapsed ? "lg:w-20" : "lg:w-64"}`}
      >
        {/* Logo */}
        <div
          className={`relative flex h-16 shrink-0 items-center px-5 ${collapsed ? "lg:justify-center lg:px-0" : ""
            }`}
        >
          <NavLink to="/" className="flex items-center overflow-hidden">
            {/* Collapsed icon - desktop only */}
            <img
              src={resolvedLogoSrc || APP_CONFIG.LOGO_ICON}
              alt={`${companyName} logo`}
              onError={() => {
                if (companyLogoUrl) setFailedLogoUrl(companyLogoUrl);
              }}
              className={`shrink-0 object-contain transition-all duration-300 ${collapsed
                ? "hidden max-h-10 w-11 opacity-0 lg:block lg:opacity-100"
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
              className={`max-h-12 object-contain transition-all duration-300 ${collapsed
                ? "w-32 opacity-100 lg:w-0 lg:opacity-0"
                : resolvedLogoSrc
                  ? "max-w-[180px] opacity-100"
                  : "w-48 opacity-100"
                }`}
            />
          </NavLink>
        </div>

        {/* Navigation */}
        <nav className="no-scrollbar flex-1 space-y-7 overflow-y-auto p-5">
          {visibleNavConfig.map((group) => (
            <div key={group.section}>
              <p
                className={`mb-2.5 h-4 text-[12px] font-semibold uppercase tracking-wide text-gray-800 dark:text-slate-400 ${collapsed ? "lg:px-0 lg:text-center" : ""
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
                              title={collapsed ? item.title : undefined}
                              onClick={(e) => {
                                e.preventDefault();
                                handleClick();
                              }}
                              className={`flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2.5 transition-colors duration-200 ${active
                                ? "bg-primary-50 text-primary-600 dark:bg-primary-500/15 dark:text-primary-300"
                                : open
                                  ? "text-gray-900 hover:bg-gray-50 dark:text-white dark:hover:bg-slate-800/50"
                                  : "text-gray-600 hover:bg-gray-50 dark:text-slate-300 dark:hover:bg-slate-800/60"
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
                                  className={`overflow-hidden whitespace-nowrap text-[14px] font-normal transition-all duration-300 ${collapsed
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
                                  <span className="rounded-full bg-primary-500 px-2.5 py-0.5 text-[11px] font-medium text-white">
                                    {item.badge.text || item.badge}
                                  </span>
                                )}

                                <IconChevronDown
                                  className={`h-4 w-4 shrink-0 text-gray-400 transition-transform duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] dark:text-slate-500 ${open ? "rotate-180" : ""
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
                                <ul className="my-1.5 ml-[21px] space-y-0.5 border-l border-gray-200 pl-3 dark:border-slate-700/70">
                                  {item.children.map((child) => {
                                    const childActive = isTargetActive(child);

                                    return (
                                      <li key={child.title}>
                                        <NavLink
                                          to={child.path}
                                          onClick={() => setMobileOpen(false)}
                                          className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] leading-5 transition-colors duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${childActive
                                            ? "bg-primary-500 font-medium text-white"
                                            : "font-normal text-gray-500 hover:bg-gray-50 hover:text-gray-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100"
                                            }`}
                                        >
                                          <span
                                            className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-[180ms] ${childActive
                                              ? "bg-white"
                                              : "bg-gray-300 dark:bg-slate-600"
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
                        onClick={() => setMobileOpen(false)}
                        title={collapsed ? item.title : undefined}
                        className={`flex items-center gap-2 rounded-lg px-3 py-3 transition-colors duration-200 ${active
                          ? "bg-primary-500 text-white shadow-sm shadow-primary-200/40 dark:shadow-primary-950/30"
                          : "text-gray-600 hover:bg-gray-50 dark:text-slate-300 dark:hover:bg-slate-800/60"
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
                            className={`overflow-hidden whitespace-nowrap text-[14px] font-normal transition-all duration-300 ${collapsed
                              ? "lg:max-w-0 lg:opacity-0"
                              : "lg:max-w-[160px] lg:opacity-100"
                              }`}
                          >
                            {item.title}
                          </span>
                        </span>

                        {item.badge && (
                          <span
                            className={`shrink-0 overflow-hidden rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-all duration-300 ${active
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
