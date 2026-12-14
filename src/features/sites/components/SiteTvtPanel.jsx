import { useState } from "react";
import { PERMISSIONS } from "@constants/permissions";
import { useAccess } from "@hooks/useAccess";
import TvtSchedulesPanel from "@features/tvt/components/TvtSchedulesPanel";
import TvtSessionsPanel from "@features/tvt/components/TvtSessionsPanel";

export default function SiteTvtPanel({ siteId }) {
  const { can, isCompanyAdmin } = useAccess();
  const canTvtManage =
    isCompanyAdmin || can({ permissions: [PERMISSIONS.TVT.SESSION_MANAGE] });
  const canTvtConduct =
    isCompanyAdmin || can({ permissions: [PERMISSIONS.TVT.SESSION_CONDUCT] });

  const [subTab, setSubTab] = useState("scheduled");

  return (
    <div className="space-y-4">
      <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800/60">
        {[
          { key: "scheduled", label: "Scheduled Sessions" },
          { key: "schedules", label: "Daily Auto-Schedules" },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setSubTab(t.key)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              subTab === t.key
                ? "bg-white text-slate-800 shadow-sm dark:bg-[#1C2536] dark:text-white"
                : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === "scheduled" ? (
        <TvtSessionsPanel
          siteId={siteId}
          canManage={canTvtManage}
          canConduct={canTvtConduct}
        />
      ) : (
        <TvtSchedulesPanel siteId={siteId} canManage={canTvtManage} />
      )}
    </div>
  );
}
