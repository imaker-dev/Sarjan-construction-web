import Api from "../api-client";

const safetyApi = {
  listHazardsApi: (params = {}) => Api.get("/safety/hazards", { params }),

  getHazardApi: (id) => Api.get(`/safety/hazards/${id}`),

  getHazardEventsApi: (id) => Api.get(`/safety/hazards/${id}/events`),

  getHazardDocumentApi: ({ id, documentId }) =>
    Api.get(`/safety/hazards/${id}/documents/${documentId}`, {
      responseType: "blob",
    }),

  assignHazardApi: ({ id, values }) =>
    Api.post(`/safety/hazards/${id}/assign`, values),

  updateHazardApi: ({ id, values }) =>
    Api.patch(`/safety/hazards/${id}`, values),

  verifyHazardApi: ({ id, values }) =>
    Api.post(`/safety/hazards/${id}/verify`, values),

  reopenHazardApi: ({ id, values }) =>
    Api.post(`/safety/hazards/${id}/reopen`, values),

  listSafetyActionsApi: (params = {}) =>
    Api.get("/safety/actions", { params }),

  createSafetyActionApi: (values) => Api.post("/safety/actions", values),

  escalateSafetyActionApi: ({ id, values = {} }) =>
    Api.post(`/safety/actions/${id}/escalate`, values),
};

export default safetyApi;
