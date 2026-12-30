import Api from "../api-client";

const dashboardApi = {
  getAdminDashboardApi: ({ period = "7d" } = {}) =>
    Api.get(`/dashboard/admin?period=${encodeURIComponent(period)}`),

  getFinanceDashboardApi: ({ period = "mtd" } = {}) =>
    Api.get(`/dashboard/finance?period=${encodeURIComponent(period)}`),

  getSiteDashboardApi: ({ siteId, projectId, period = "7d" } = {}) => {
    const params = new URLSearchParams();
    if (siteId) params.set("siteId", siteId);
    if (projectId) params.set("projectId", projectId);
    if (period) params.set("period", period);
    const qs = params.toString();
    return Api.get(`/dashboard/site${qs ? `?${qs}` : ""}`);
  },
};

export default dashboardApi;
