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

const machineryDashboardApi = {
  getOverviewApi: (params = {}) =>
    Api.get(`/machinery/dashboard/overview${toQuery(params)}`),

  getFleetApi: (params = {}) =>
    Api.get(`/machinery/dashboard/fleet${toQuery(params)}`),

  getFleetMachinesApi: (params = {}) =>
    Api.get(`/machinery/dashboard/fleet/machines${toQuery(params)}`),

  getBookingsApi: (params = {}) =>
    Api.get(`/machinery/dashboard/bookings${toQuery(params)}`),

  getOperatorsApi: (params = {}) =>
    Api.get(`/machinery/dashboard/operators${toQuery(params)}`),

  getInspectionsApi: (params = {}) =>
    Api.get(`/machinery/dashboard/inspections${toQuery(params)}`),

  getFuelApi: (params = {}) =>
    Api.get(`/machinery/dashboard/fuel${toQuery(params)}`),

  getActionRequiredApi: (params = {}) =>
    Api.get(`/machinery/dashboard/action-required${toQuery(params)}`),

  getActivityApi: (params = {}) =>
    Api.get(`/machinery/dashboard/activity${toQuery(params)}`),

  getFiltersApi: () => Api.get("/machinery/dashboard/filters"),
};

export default machineryDashboardApi;
