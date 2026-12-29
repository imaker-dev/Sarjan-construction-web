import { useLocation } from "react-router-dom";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import SlidingTabs from "@components/ui/SlidingTabs";
import useAccess from "@hooks/useAccess";
import { MACHINERY_HUBS } from "./machineryHubs";

export default function MachineryHubShell({ hubKey, children }) {
  const { pathname } = useLocation();
  const { can } = useAccess();
  const hub = MACHINERY_HUBS[hubKey];

  const visibleTabs = hub
    ? hub.tabs.filter((tab) => can({ permissions: tab.permissions }))
    : [];

  // Pick the longest matching tab path so "/machinery" doesn't stay active on "/machinery/providers" or "/machinery/operators".
  const activeTabTo = visibleTabs
    .filter((tab) => pathname === tab.to || pathname.startsWith(`${tab.to}/`))
    .sort((a, b) => b.to.length - a.to.length)[0]?.to;

  return (
    <div className="space-y-4">
      <PageHeaderBanner
        title={hub?.title || "Machinery"}
        breadcrumbs={hub?.breadcrumbs}
      />

      {visibleTabs.length > 1 && (
        <SlidingTabs
          variant="pill"
          persistKey={`machinery-hub:${hubKey}`}
          ariaLabel={`${hub?.title || "Machinery"} sections`}
          tabs={visibleTabs.map((tab) => ({
            to: tab.to,
            label: tab.label,
            active: tab.to === activeTabTo,
          }))}
          value={activeTabTo}
        />
      )}

      {/* Hide the embedded page's standalone PageHeaderBanner to avoid double headers */}
      <div
        key={pathname}
        className="motion-tab-panel-enter [&_[data-page-banner='true']]:hidden"
      >
        {children}
      </div>
    </div>
  );
}
