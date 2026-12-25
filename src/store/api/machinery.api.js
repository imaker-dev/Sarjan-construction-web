import Api from "../api-client";

const machineryApi = {
  // Categories (Global & Scoped/Local)
  listCategoriesApi: (params = {}) => Api.get("/machinery-categories", { params }),
  getCategoryApi: (id) => Api.get(`/machinery-categories/${id}`),
  createCategoryApi: (values) => Api.post("/machinery-categories", values),
  updateCategoryApi: ({ id, values }) => Api.patch(`/machinery-categories/${id}`, values),
  publishCategoryApi: ({ id, expectedVersion }) =>
    Api.post(`/machinery-categories/${id}/publish`, { expectedVersion }),
  archiveCategoryApi: ({ id, expectedVersion }) =>
    Api.post(`/machinery-categories/${id}/archive`, { expectedVersion }),
  createLocalCategoryApi: (values) => Api.post("/machinery-categories/local", values),
  updateLocalCategoryApi: ({ id, values }) =>
    Api.put(`/machinery-categories/local/${id}`, values),
  publishLocalCategoryApi: ({ id, expectedVersion }) =>
    Api.post(`/machinery-categories/local/${id}/publish`, { expectedVersion }),
  setCategoryAvailabilityApi: ({ id, values }) =>
    Api.put(`/machinery-categories/${id}/availability`, values),
  getCategoryAvailabilityApi: (id, params = {}) =>
    Api.get(`/machinery-categories/${id}/availability`, { params }),
  getCategoryEffectiveAvailabilityApi: (id, params = {}) =>
    Api.get(`/machinery-categories/${id}/effective-availability`, { params }),
  archiveScopedCategoryApi: ({ id, values }) =>
    Api.post(`/machinery-categories/${id}/archive-scoped`, values),
  getScopedCategoryDetailApi: (id, params = {}) =>
    Api.get(`/machinery-categories/${id}/scoped-detail`, { params }),
  listCategoryVersionsApi: (id) => Api.get(`/machinery-categories/${id}/versions`),

  // Document Types
  listDocumentTypesApi: (params = {}) => Api.get("/machinery-document-types", { params }),
  createDocumentTypeApi: (values) => Api.post("/machinery-document-types", values),
  updateDocumentTypeApi: ({ id, values }) => Api.patch(`/machinery-document-types/${id}`, values),

  // Providers
  listProvidersApi: (params = {}) => Api.get("/machinery-providers", { params }),
  getProviderApi: (id) => Api.get(`/machinery-providers/${id}`),
  createProviderApi: (values) => Api.post("/machinery-providers", values),
  updateProviderApi: ({ id, values }) => Api.patch(`/machinery-providers/${id}`, values),
  updateProviderStatusApi: ({ id, status, expectedVersion }) =>
    Api.post(`/machinery-providers/${id}/status`, { status, expectedVersion }),

  // Machines
  listMachinesApi: (params = {}) => Api.get("/machines", { params }),
  lookupMachinesApi: (params = {}) => Api.get("/machines/lookup", { params }),
  getMachineApi: (id) => Api.get(`/machines/${id}`),
  createMachineApi: (values) => Api.post("/machines", values),
  updateMachineApi: ({ id, values }) => Api.patch(`/machines/${id}`, values),
  repinCategoryApi: ({ id, expectedVersion }) =>
    Api.post(`/machines/${id}/repin-category`, { expectedVersion }),

  // Photos & Documents
  attachPhotoApi: ({ id, values }) => Api.post(`/machines/${id}/photos`, values),
  removePhotoApi: ({ id, photoId }) => Api.delete(`/machines/${id}/photos/${photoId}`),
  setPrimaryPhotoApi: ({ id, photoId }) =>
    Api.post(`/machines/${id}/photos/${photoId}/primary`, {}),
  attachDocumentApi: ({ id, values }) => Api.post(`/machines/${id}/documents`, values),
  verifyDocumentApi: ({ id, docId, expectedVersion }) =>
    Api.post(`/machines/${id}/documents/${docId}/verify`, { expectedVersion }),
  rejectDocumentApi: ({ id, docId, expectedVersion, rejectionReason }) =>
    Api.post(`/machines/${id}/documents/${docId}/reject`, {
      expectedVersion,
      rejectionReason,
    }),

  // Submission, Review & Register Lifecycle
  submitMachineApi: ({ id, expectedVersion }) =>
    Api.post(`/machines/${id}/submit`, { expectedVersion }),
  reviewStartApi: ({ id, expectedVersion }) =>
    Api.post(`/machines/${id}/review-start`, { expectedVersion }),
  returnMachineApi: ({ id, expectedVersion, returnReason }) =>
    Api.post(`/machines/${id}/return`, { expectedVersion, returnReason }),
  resubmitMachineApi: ({ id, expectedVersion }) =>
    Api.post(`/machines/${id}/resubmit`, { expectedVersion }),
  acceptMachineApi: ({ id, expectedVersion, reviewNotes }) =>
    Api.post(`/machines/${id}/accept`, { expectedVersion, reviewNotes }),
  cancelMachineApi: ({ id, expectedVersion, reason }) =>
    Api.post(`/machines/${id}/cancel`, { expectedVersion, reason }),
  updateRegisterStateApi: ({ id, expectedVersion, registerState, reason }) =>
    Api.post(`/machines/${id}/register-state`, {
      expectedVersion,
      registerState,
      reason,
    }),
  listSubmissionsApi: (id) => Api.get(`/machines/${id}/submissions`),
  listEventsApi: (id) => Api.get(`/machines/${id}/events`),

  // QR Lifecycle
  issueQrApi: (id) => Api.post(`/machines/${id}/qr`, {}),
  scanQrApi: (qrValue) => Api.post("/machines/scan", { qrValue }),
  getQrPrintApi: (id) => Api.get(`/machines/${id}/qr/print`),
  reissueQrApi: ({ id, reason }) => Api.post(`/machines/${id}/qr/reissue`, { reason }),
  revokeQrApi: ({ id, reason }) => Api.post(`/machines/${id}/qr/revoke`, { reason }),
};

export default machineryApi;
