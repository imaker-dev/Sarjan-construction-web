import { NavLink, useLocation } from "react-router-dom";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import useAccess from "@hooks/useAccess";
import { MACHINERY_HUBS } from "./machineryHubs";

export default function MachineryHubShell({ hubKey, children }) {
  const { pathname } = useLocation();
  const { can } = useAccess();
  const hub = MACHINERY_HUBS[hubKey];

  const visibleTabs = hub
    ? hub.tabs.filter((tab) => can({ permissions: tab.permissions }))
    : [];

  return (
    <div className="space-y-4">
      <PageHeaderBanner
        title={hub?.title || "Machinery"}
        breadcrumbs={hub?.breadcrumbs}
      />

      {visibleTabs.length > 1 && (
        <div className="overflow-x-auto no-scrollbar border-b border-slate-200 dark:border-slate-700/70">
          <nav
            aria-label={`${hub?.title || "Machinery"} sections`}
            className="flex min-w-max items-center gap-1"
          >
            {visibleTabs.map((tab) => {
              const isActive =
                pathname === tab.to || pathname.startsWith(`${tab.to}/`);
              return (
                <NavLink
                  key={tab.to}
                  to={tab.to}
                  className={`relative whitespace-nowrap px-4 py-2.5 text-[13px] font-medium transition-colors duration-[200ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isActive
                      ? "text-primary-600 dark:text-primary-300"
                      : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                >
                  {tab.label}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-primary-500 transition-transform duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                      isActive ? "scale-x-100" : "scale-x-0"
                    }`}
                  />
                </NavLink>
              );
            })}
          </nav>
        </div>
      )}

      {/* Hide the embedded page's standalone PageHeaderBanner to avoid double headers */}
      <div className="[&_[data-page-banner='true']]:hidden">{children}</div>
    </div>
  );
}
