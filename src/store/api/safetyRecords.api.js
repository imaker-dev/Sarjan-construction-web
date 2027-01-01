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

const safetyRecordsApi = {
  // Record Types (company-level configuration)
  listRecordTypesApi: (params = {}) =>
    Api.get(`/safety/record-types${toQuery(params)}`),
  getSubmittableRecordTypesApi: (siteId) =>
    Api.get(`/safety/record-types/submittable${toQuery({ siteId })}`),
  getRecordTypeApi: (id) => Api.get(`/safety/record-types/${id}`),
  createRecordTypeApi: (body) => Api.post("/safety/record-types", body),
  updateRecordTypeApi: (id, body) =>
    Api.patch(`/safety/record-types/${id}`, body),
  publishRecordTypeApi: (id, expectedVersion) =>
    Api.post(`/safety/record-types/${id}/publish`, { expectedVersion }),
  retireRecordTypeApi: (id, expectedVersion) =>
    Api.post(`/safety/record-types/${id}/retire`, { expectedVersion }),

  // Daily Safety Records
  listRecordsApi: (params = {}) =>
    Api.get(`/safety/records${toQuery(params)}`),
  getMissingRecordsApi: (siteId, date) =>
    Api.get(`/safety/records/missing${toQuery({ siteId, date })}`),
  getCalendarApi: (params = {}) =>
    Api.get(`/safety/records/calendar${toQuery(params)}`),
  getRecordApi: (id) => Api.get(`/safety/records/${id}`),
  createRecordApi: (body) => Api.post("/safety/records", body),
  updateRecordApi: (id, body) => Api.patch(`/safety/records/${id}`, body),
  attachDocumentsApi: (id, body) =>
    Api.post(`/safety/records/${id}/documents`, body),
  submitRecordApi: (id, expectedVersion) =>
    Api.post(`/safety/records/${id}/submit`, { expectedVersion }),
  resubmitRecordApi: (id, expectedVersion) =>
    Api.post(`/safety/records/${id}/resubmit`, { expectedVersion }),
  acknowledgeRecordApi: (id, body) =>
    Api.post(`/safety/records/${id}/acknowledge`, body),
  assignActionApi: (id, body) =>
    Api.post(`/safety/records/${id}/assign-action`, body),
  returnRecordApi: (id, body) =>
    Api.post(`/safety/records/${id}/return`, body),
  acceptRecordApi: (id, expectedVersion, notes) =>
    Api.post(`/safety/records/${id}/accept`, {
      expectedVersion,
      ...(notes ? { notes } : {}),
    }),
  downloadRecordDocumentApi: (recordId, documentId) =>
    Api.get(`/safety/records/${recordId}/documents/${documentId}`, {
      responseType: "blob",
    }),
  getRecordEventsApi: (id) => Api.get(`/safety/records/${id}/events`),
  getRecordSubmissionsApi: (id) => Api.get(`/safety/records/${id}/submissions`),
  getRecordSubmissionDetailApi: (id, revision) =>
    Api.get(`/safety/records/${id}/submissions/${revision}`),

  // Site Record Requirements
  listRequirementsApi: (siteId, recordTypeId) =>
    Api.get(`/safety/record-requirements${toQuery({ siteId, recordTypeId })}`),
  createRequirementApi: (body) =>
    Api.post("/safety/record-requirements", body),
  closeRequirementApi: (id, effectiveTo) =>
    Api.patch(`/safety/record-requirements/${id}/close`, { effectiveTo }),
};

export default safetyRecordsApi;
