import { useCallback, useEffect, useMemo, useState } from "react";
import { Building2, HardHat, ShieldCheck, Truck, Wallet } from "lucide-react";
import useAccess from "@hooks/useAccess";
import { PERMISSIONS } from "@constants/permissions";
import SlidingTabs from "@components/ui/SlidingTabs";
import RefreshButton from "@components/ui/RefreshButton";
import dashboardApi from "@store/api/dashboard.api";
import AdminDashboardView from "../components/AdminDashboardView";
import FinanceDashboardView from "../components/FinanceDashboardView";
import SiteDashboardView from "../components/SiteDashboardView";
import MachineryDashboardView from "../components/MachineryDashboardView";
import SafetyDashboardView from "../components/SafetyDashboardView";

const DashboardPage = () => {
  const { can, user } = useAccess();

  const canAdmin = Boolean(user?.isCompanyScoped);
  const canFinance =
    canAdmin ||
    can({
      permissions: [
        PERMISSIONS.WALLET.FINANCE_READ,
        PERMISSIONS.WALLET.FINANCE_MANAGE,
      ],
    });
  const canSite =
    canAdmin ||
    can({
      permissions: [
        PERMISSIONS.WALLET.SITE_VIEW,
        PERMISSIONS.ATTENDANCE.RECORD,
      ],
    });
  const canMachinery =
    canAdmin ||
    can({
      permissions: [
        PERMISSIONS.MACHINERY.REQUEST_PORTAL,
        PERMISSIONS.MACHINERY.FUEL_READ,
        PERMISSIONS.MACHINERY.FUEL_MANAGE,
      ],
    });
  const canSafety =
    canAdmin ||
    can({
      permissions: [PERMISSIONS.SAFETY.HAZARD_READ],
    });

  const tabs = useMemo(() => {
    const list = [];
    if (canAdmin) {
      list.push({ id: "admin", label: "Overview", icon: Building2 });
    }
    if (canFinance) {
      list.push({ id: "finance", label: "Finance", icon: Wallet });
    }
    if (canMachinery) {
      list.push({ id: "machinery", label: "Machinery", icon: Truck });
    }
    if (canSafety) {
      list.push({ id: "safety", label: "Safety", icon: ShieldCheck });
    }
    if (canSite || list.length === 0) {
      list.push({ id: "site", label: "Site / PI-PD", icon: HardHat });
    }
    return list;
  }, [canAdmin, canFinance, canMachinery, canSafety, canSite]);

  const [activeTab, setActiveTab] = useState(tabs[0]?.id || "site");
  const [period, setPeriod] = useState("7d");
  const [selectedSiteId, setSelectedSiteId] = useState("");
  const [dataByTab, setDataByTab] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [machineryRefreshKey, setMachineryRefreshKey] = useState(0);
  const [safetyRefreshKey, setSafetyRefreshKey] = useState(0);

  const resolvedTab = tabs.some((t) => t.id === activeTab)
    ? activeTab
    : tabs[0]?.id || "site";

  const fetchDashboard = useCallback(async () => {
    if (resolvedTab === "machinery" || resolvedTab === "safety") return null;
    let res;
    if (resolvedTab === "admin") {
      res = await dashboardApi.getAdminDashboardApi({ period });
    } else if (resolvedTab === "finance") {
      res = await dashboardApi.getFinanceDashboardApi({ period });
    } else {
      res = await dashboardApi.getSiteDashboardApi({
        siteId: selectedSiteId || undefined,
        period,
      });
    }
    return res?.data ?? res;
  }, [resolvedTab, period, selectedSiteId]);

  const loadTab = useCallback(async () => {
    if (resolvedTab === "machinery") {
      setMachineryRefreshKey((k) => k + 1);
      return;
    }
    if (resolvedTab === "safety") {
      setSafetyRefreshKey((k) => k + 1);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const payload = await fetchDashboard();
      setDataByTab((prev) => ({ ...prev, [resolvedTab]: payload }));
    } catch (err) {
      setError(
        err?.response?.data?.error?.message ||
          err?.message ||
          "Failed to load dashboard data.",
      );
    } finally {
      setLoading(false);
    }
  }, [fetchDashboard, resolvedTab]);

  useEffect(() => {
    if (resolvedTab === "machinery" || resolvedTab === "safety") return undefined;
    let cancelled = false;
    fetchDashboard()
      .then((payload) => {
        if (cancelled) return;
        setError("");
        setDataByTab((prev) => ({ ...prev, [resolvedTab]: payload }));
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err?.response?.data?.error?.message ||
            err?.message ||
            "Failed to load dashboard data.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchDashboard, resolvedTab]);

  return (
    <div className="space-y-5">
      {/* Header + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Dashboard
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Live operations snapshot tailored to your department &amp; scope.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Compact Period Toggle */}
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800/60">
            {[
              { id: "7d", label: "Last 7 Days" },
              { id: "mtd", label: "Month to Date" },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                  period === p.id
                    ? "bg-white text-slate-900 shadow-xs dark:bg-[#1C2536] dark:text-white"
                    : "text-slate-500 hover:text-slate-700 dark:text-slate-400"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <RefreshButton onClick={loadTab} loading={loading} />
        </div>
      </div>

      {/* Role/Department Tab Switcher */}
      {tabs.length > 1 && (
        <SlidingTabs
          tabs={tabs}
          activeTab={resolvedTab}
          onChange={(id) => setActiveTab(id)}
        />
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {resolvedTab === "admin" && (
        <AdminDashboardView data={dataByTab.admin} loading={loading} />
      )}
      {resolvedTab === "finance" && (
        <FinanceDashboardView data={dataByTab.finance} loading={loading} />
      )}
      {resolvedTab === "machinery" && (
        <MachineryDashboardView
          key={machineryRefreshKey}
          period={period}
        />
      )}
      {resolvedTab === "safety" && (
        <SafetyDashboardView
          key={safetyRefreshKey}
          period={period}
        />
      )}
      {resolvedTab === "site" && (
        <SiteDashboardView
          data={dataByTab.site}
          loading={loading}
          selectedSiteId={selectedSiteId}
          onSiteChange={setSelectedSiteId}
        />
      )}
    </div>
  );
};

export default DashboardPage;
