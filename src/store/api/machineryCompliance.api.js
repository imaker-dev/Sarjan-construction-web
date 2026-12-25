import Api from "../api-client";

const machineryComplianceApi = {
  // =========================
  // COMPETENCY RULES (§4)
  // =========================
  listCompetenciesApi: (params = {}) =>
    Api.get("/machinery/competency-applicabilities", { params }),
  createCompetencyApi: (values) =>
    Api.post("/machinery/competency-applicabilities", values),
  reviewCompetencyApi: ({ id, values }) =>
    Api.post(`/machinery/competency-applicabilities/${id}/review`, values),
  revokeCompetencyApi: ({ id, values }) =>
    Api.post(`/machinery/competency-applicabilities/${id}/revoke`, values),
  evaluateCompetencyApi: (params = {}) =>
    Api.get("/machinery/competency-applicabilities/evaluate", { params }),

  // =========================
  // STATUTORY EXAMINATION REQUIREMENTS (§6)
  // =========================
  listExamRequirementsApi: (params = {}) =>
    Api.get("/machinery/examination-requirements", { params }),
  createExamRequirementApi: (values) =>
    Api.post("/machinery/examination-requirements", values),
  deactivateExamRequirementApi: ({ requirementId, values = {} }) =>
    Api.post(`/machinery/examination-requirements/${requirementId}/deactivate`, values),

  // =========================
  // MACHINE EXTERNAL EXAMINATIONS (§6)
  // =========================
  listExternalExamsApi: (machineId, params = {}) =>
    Api.get(`/machines/${machineId}/external-examinations`, { params }),
  createExternalExamApi: ({ machineId, values }) =>
    Api.post(`/machines/${machineId}/external-examinations`, values),
  verifyExternalExamApi: ({ machineId, examinationId, values }) =>
    Api.post(`/machines/${machineId}/external-examinations/${examinationId}/verify`, values),

  // =========================
  // MACHINE MAINTENANCE EPISODES (§6)
  // =========================
  listMaintenanceEpisodesApi: (machineId, params = {}) =>
    Api.get(`/machines/${machineId}/maintenance-episodes`, { params }),
  createMaintenanceEpisodeApi: ({ machineId, values }) =>
    Api.post(`/machines/${machineId}/maintenance-episodes`, values),
  attachRepairEvidenceApi: ({ machineId, episodeId, values }) =>
    Api.post(`/machines/${machineId}/maintenance-episodes/${episodeId}/repair-evidence`, values),
  closeMaintenanceEpisodeApi: ({ machineId, episodeId, values }) =>
    Api.post(`/machines/${machineId}/maintenance-episodes/${episodeId}/close`, values),

  // =========================
  // HOLD RELEASE & RETURN TO SERVICE (§6)
  // =========================
  listHoldReleaseRequestsApi: ({ machineId, holdId, params = {} }) =>
    Api.get(`/machines/${machineId}/holds/${holdId}/release-requests`, { params }),
  createHoldReleaseRequestApi: ({ machineId, holdId, values }) =>
    Api.post(`/machines/${machineId}/holds/${holdId}/release-requests`, values),
  decideHoldReleaseRequestApi: ({ machineId, holdId, requestId, values }) =>
    Api.post(
      `/machines/${machineId}/holds/${holdId}/release-requests/${requestId}/decide`,
      values
    ),

  listRtsRequestsApi: (machineId, params = {}) =>
    Api.get(`/machines/${machineId}/return-to-service/requests`, { params }),
  createRtsRequestApi: ({ machineId, values }) =>
    Api.post(`/machines/${machineId}/return-to-service/requests`, values),
  decideRtsRequestApi: ({ machineId, requestId, values }) =>
    Api.post(`/machines/${machineId}/return-to-service/requests/${requestId}/decide`, values),

  // =========================
  // READINESS & COMBINED HEALTH HISTORY (§6)
  // =========================
  getMachineReadinessApi: (machineId) => Api.get(`/machines/${machineId}/readiness`),
  getCombinedHealthHistoryApi: (machineId, params = {}) =>
    Api.get(`/machines/${machineId}/health-history`, { params }),
};

export default machineryComplianceApi;
