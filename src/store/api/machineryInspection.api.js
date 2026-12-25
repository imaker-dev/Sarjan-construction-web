import Api from "../api-client";

const machineryInspectionApi = {
  // =========================
  // INSPECTION PLANS & OCCURRENCES (§5.1)
  // =========================
  listPlansApi: (params = {}) => Api.get("/machinery/inspection/plans", { params }),
  getPlanApi: (id) => Api.get(`/machinery/inspection/plans/${id}`),
  createPlanApi: (values) => Api.post("/machinery/inspection/plans", values),
  updatePlanApi: ({ id, values }) => Api.put(`/machinery/inspection/plans/${id}`, values),
  listPlanRevisionsApi: (id) => Api.get(`/machinery/inspection/plans/${id}/revisions`),
  previewPlanMachinesApi: (id) => Api.get(`/machinery/inspection/plans/${id}/preview`),
  activatePlanApi: ({ id, expectedVersion }) =>
    Api.post(`/machinery/inspection/plans/${id}/activate`, { expectedVersion }),
  pausePlanApi: ({ id, expectedVersion }) =>
    Api.post(`/machinery/inspection/plans/${id}/pause`, { expectedVersion }),
  resumePlanApi: ({ id, expectedVersion }) =>
    Api.post(`/machinery/inspection/plans/${id}/resume`, { expectedVersion }),
  retirePlanApi: ({ id, expectedVersion }) =>
    Api.post(`/machinery/inspection/plans/${id}/retire`, { expectedVersion }),
  listPlanOccurrencesApi: (id, params = {}) =>
    Api.get(`/machinery/inspection/plans/${id}/occurrences`, { params }),
  recoverPlanFanoutApi: ({ id, occurrenceId, reason }) =>
    Api.post(`/machinery/inspection/plans/${id}/occurrences/${occurrenceId}/recover-fanout`, {
      reason,
    }),

  // =========================
  // TASKS, INBOX & REPORTS (§5.2)
  // =========================
  getInspectionSettingsApi: () => Api.get("/machinery/inspection/settings"),
  putInspectionSettingsApi: (values) => Api.put("/machinery/inspection/settings", values),
  listTasksApi: (params = {}) => Api.get("/machinery/inspection/tasks", { params }),
  createTaskApi: (values) => Api.post("/machinery/inspection/tasks", values),
  getTaskApi: (id) => Api.get(`/machinery/inspection/tasks/${id}`),
  listTaskRemindersApi: (id) => Api.get(`/machinery/inspection/tasks/${id}/reminders`),
  listTaskHistoryApi: (id) => Api.get(`/machinery/inspection/tasks/${id}/history`),
  reassignTaskApi: ({ id, values }) =>
    Api.post(`/machinery/inspection/tasks/${id}/reassign`, values),
  cancelTaskApi: ({ id, values }) =>
    Api.post(`/machinery/inspection/tasks/${id}/cancel`, values),
  listMyTasksApi: (params = {}) => Api.get("/machinery/inspection/my-tasks", { params }),
  listDepartmentInboxApi: (params = {}) =>
    Api.get("/machinery/inspection/department-inbox", { params }),
  claimTaskApi: ({ id, expectedVersion }) =>
    Api.post(`/machinery/inspection/tasks/${id}/claim`, { expectedVersion }),
  startTaskApi: ({ id, expectedVersion }) =>
    Api.post(`/machinery/inspection/tasks/${id}/start`, { expectedVersion }),
  saveReportDraftApi: ({ id, values }) =>
    Api.put(`/machinery/inspection/reports/${id}/draft`, values),
  submitReportApi: ({ id, values }) =>
    Api.post(`/machinery/inspection/reports/${id}/submit`, values),
  reviewReportApi: ({ id, values }) =>
    Api.post(`/machinery/inspection/reports/${id}/review`, values),
  getReportApi: (id) => Api.get(`/machinery/inspection/reports/${id}`),

  // =========================
  // DAMAGE, HOLDS, PLACEMENTS & HEALTH (§5.2)
  // =========================
  listDamageReportsApi: (machineId, params = {}) =>
    Api.get(`/machinery/inspection/machines/${machineId}/damage-reports`, { params }),
  createDamageReportApi: ({ machineId, values }) =>
    Api.post(`/machinery/inspection/machines/${machineId}/damage-reports`, values),
  listHoldsApi: (machineId, params = {}) =>
    Api.get(`/machinery/inspection/machines/${machineId}/holds`, { params }),
  createHoldApi: ({ machineId, values }) =>
    Api.post(`/machinery/inspection/machines/${machineId}/holds`, values),
  listPlacementsApi: (machineId, params = {}) =>
    Api.get(`/machinery/inspection/machines/${machineId}/placements`, { params }),
  createPlacementApi: ({ machineId, values }) =>
    Api.post(`/machinery/inspection/machines/${machineId}/placements`, values),
  closePlacementApi: ({ placementId, values }) =>
    Api.post(`/machinery/inspection/placements/${placementId}/close`, values),
  getReadinessPreviewApi: (machineId) =>
    Api.get(`/machinery/inspection/machines/${machineId}/readiness-preview`),
  listHealthReportsApi: (machineId, params = {}) =>
    Api.get(`/machinery/inspection/machines/${machineId}/health-reports`, { params }),
  getHealthHistoryApi: (machineId, params = {}) =>
    Api.get(`/machinery/inspection/machines/${machineId}/health-history`, { params }),
};

export default machineryInspectionApi;
