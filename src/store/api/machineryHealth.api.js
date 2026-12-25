import Api from "../api-client";

const machineryHealthApi = {
  // Starter Library
  getLibraryApi: () => Api.get("/machinery/health/library"),
  getCoverageMatrixApi: () => Api.get("/machinery/health/library/coverage-matrix"),
  importLibraryApi: (values) => Api.post("/machinery/health/library/import", values),
  getUpgradesApi: () => Api.get("/machinery/health/library/upgrades"),
  getProvisioningStatusApi: () => Api.get("/machinery/health/library/provisioning-status"),
  reconcileLibraryApi: (values = {}) => Api.post("/machinery/health/library/reconcile", values),

  // Checklist Templates
  listTemplatesApi: (params = {}) => Api.get("/machinery/health/checklist-templates", { params }),
  getTemplateApi: (id) => Api.get(`/machinery/health/checklist-templates/${id}`),
  createTemplateApi: (values) => Api.post("/machinery/health/checklist-templates", values),
  updateTemplateApi: ({ id, values }) =>
    Api.patch(`/machinery/health/checklist-templates/${id}`, values),
  openRevisionApi: ({ id, expectedVersion }) =>
    Api.post(`/machinery/health/checklist-templates/${id}/revisions`, { expectedVersion }),
  publishTemplateApi: ({ id, expectedVersion }) =>
    Api.post(`/machinery/health/checklist-templates/${id}/publish`, { expectedVersion }),
  retireTemplateApi: ({ id, expectedVersion, reason }) =>
    Api.post(`/machinery/health/checklist-templates/${id}/retire`, {
      expectedVersion,
      reason,
    }),
  getTemplateVersionApi: ({ id, revision }) =>
    Api.get(`/machinery/health/checklist-templates/${id}/versions/${revision}`),
  submitWeakeningReviewApi: ({ id, revision, notes }) =>
    Api.post(`/machinery/health/checklist-templates/${id}/weakening-reviews`, {
      revision,
      notes,
    }),

  // Site / Machine Overrides
  listOverridesApi: (params = {}) => Api.get("/machinery/health/overrides", { params }),
  getOverrideApi: (id) => Api.get(`/machinery/health/overrides/${id}`),
  createOverrideApi: (values) => Api.post("/machinery/health/overrides", values),
  submitOverrideApi: ({ id, expectedVersion }) =>
    Api.post(`/machinery/health/overrides/${id}/submit`, { expectedVersion }),
  reviewOverrideApi: ({ id, decision, notes, expectedVersion }) =>
    Api.post(`/machinery/health/overrides/${id}/review`, {
      decision,
      notes,
      expectedVersion,
    }),

  // Document Requirements
  listDocRequirementsApi: (params = {}) =>
    Api.get("/machinery/health/document-requirements", { params }),
  createDocRequirementApi: (values) =>
    Api.post("/machinery/health/document-requirements", values),
  updateDocRequirementApi: ({ id, values }) =>
    Api.patch(`/machinery/health/document-requirements/${id}`, values),

  // Resolution Previews
  getChecklistPreviewApi: ({ machineId, purpose }) =>
    Api.get(`/machinery/health/machines/${machineId}/checklist-preview`, {
      params: { purpose },
    }),
  getDocCompliancePreviewApi: (machineId) =>
    Api.get(`/machinery/health/machines/${machineId}/document-compliance-preview`),
};

export default machineryHealthApi;
