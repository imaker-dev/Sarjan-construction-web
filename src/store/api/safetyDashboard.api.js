import Api from "../api-client";

function toQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") {
      qs.set(k, String(v));
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : "";
}

const safetyDashboardApi = {
  getOverviewApi: (params = {}) =>
    Api.get(`/safety/dashboard/overview${toQuery(params)}`),

  getWorkforceApi: (params = {}) =>
    Api.get(`/safety/dashboard/workforce${toQuery(params)}`),

  getLabourApi: (params = {}) =>
    Api.get(`/safety/dashboard/labour${toQuery(params)}`),

  getTvtApi: (params = {}) =>
    Api.get(`/safety/dashboard/tvt${toQuery(params)}`),

  getHazardsApi: (params = {}) =>
    Api.get(`/safety/dashboard/hazards${toQuery(params)}`),

  getRecordsApi: (params = {}) =>
    Api.get(`/safety/dashboard/records${toQuery(params)}`),

  getDocumentsApi: (params = {}) =>
    Api.get(`/safety/dashboard/documents${toQuery(params)}`),

  getInspectionsApi: (params = {}) =>
    Api.get(`/safety/dashboard/inspections${toQuery(params)}`),

  getActionsApi: (params = {}) =>
    Api.get(`/safety/dashboard/actions${toQuery(params)}`),

  getActivityApi: (params = {}) =>
    Api.get(`/safety/dashboard/activity${toQuery(params)}`),

  getUpcomingApi: (params = {}) =>
    Api.get(`/safety/dashboard/upcoming${toQuery(params)}`),

  getFilterOptionsApi: (params = {}) =>
    Api.get(`/safety/dashboard/filter-options${toQuery(params)}`),
};

export default safetyDashboardApi;
