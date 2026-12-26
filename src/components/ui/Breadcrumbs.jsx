import React from "react";
import { NavLink } from "react-router-dom";
import { IconChevronRight, IconHome } from "@tabler/icons-react";

/**
 * Reusable breadcrumb trail with smart mobile truncation and crisp underline hover.
 *
 * items: [{ label: string, to?: string, icon?: Component }]
 */
export default function Breadcrumbs({
  items = [],
  showHome = true,
  homeTo = "/dashboard",
  homeLabel = "Dashboard",
  className = "",
}) {
  if (!items.length && !showHome) return null;

  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex items-center gap-1 text-[11px] sm:text-xs md:text-[13px] min-w-0">
        {showHome && (
          <li className="flex shrink-0 items-center">
            <NavLink
              to={homeTo}
              aria-label={homeLabel}
              className="motion-underline inline-flex items-center gap-1 text-slate-600 transition-colors hover:text-primary-600 dark:text-slate-400 dark:hover:text-primary-300"
            >
              <IconHome size={14} stroke={1.9} className="shrink-0" />
              {items.length === 0 && <span>{homeLabel}</span>}
            </NavLink>
          </li>
        )}

        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          const isMiddle = index < items.length - 1 && items.length > 1;
          const Icon = item.icon;

          return (
            <React.Fragment key={`${item.label}-${index}`}>
              {(showHome || index > 0) && (
                <li
                  aria-hidden="true"
                  className={`shrink-0 text-slate-400 dark:text-slate-500 ${
                    isMiddle ? "hidden sm:flex items-center" : "flex items-center"
                  }`}
                >
                  <IconChevronRight size={13} stroke={2} />
                </li>
              )}

              {/* Compact ellipsis indicator on mobile when middle segments are collapsed */}
              {index === 0 && isMiddle && (
                <li
                  aria-hidden="true"
                  className="flex sm:hidden items-center text-slate-400 dark:text-slate-500"
                >
                  …
                </li>
              )}

              <li
                className={`min-w-0 items-center ${
                  isMiddle ? "hidden sm:flex" : "flex"
                }`}
              >
                {item.to && !isLast ? (
                  <NavLink
                    to={item.to}
                    className="motion-underline inline-flex max-w-[160px] items-center gap-1 truncate text-slate-600 transition-colors hover:text-primary-600 dark:text-slate-400 dark:hover:text-primary-300 md:max-w-[220px]"
                  >
                    {Icon && <Icon size={13} stroke={1.9} className="shrink-0" />}
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                ) : (
                  <span
                    aria-current={isLast ? "page" : undefined}
                    className={`inline-flex max-w-[180px] items-center gap-1 truncate md:max-w-[260px] ${
                      isLast
                        ? "font-medium text-slate-800 dark:text-slate-100"
                        : "text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    {Icon && <Icon size={13} stroke={1.9} className="shrink-0" />}
                    <span className="truncate">{item.label}</span>
                  </span>
                )}
              </li>
            </React.Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
