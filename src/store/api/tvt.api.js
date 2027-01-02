import Api from "../api-client";

const tvtApi = {
  // ----------------------------------------------
  // RECURRING DAILY SCHEDULES
  // ----------------------------------------------
  listSchedulesApi: (params = {}) => Api.get("/tvt/schedules", { params }),

  getScheduleApi: (id) => Api.get(`/tvt/schedules/${id}`),

  createScheduleApi: (values) => Api.post("/tvt/schedules", values),

  updateScheduleApi: ({ id, values }) =>
    Api.patch(`/tvt/schedules/${id}`, values),

  // ----------------------------------------------
  // RESPONSIBILITY ASSIGNMENT & MY TASKS
  // ----------------------------------------------
  getMyTasksApi: (params = {}) => Api.get("/tvt/my-tasks", { params }),

  assignSessionApi: ({ id, values }) =>
    Api.post(`/tvt/sessions/${id}/assignment`, values),

  listSessionAssignmentsApi: (id) =>
    Api.get(`/tvt/sessions/${id}/assignments`),

  // ----------------------------------------------
  // SCHEDULED SESSIONS
  // ----------------------------------------------
  listSessionsApi: (params = {}) => Api.get("/tvt/sessions", { params }),

  getSessionApi: (id) => Api.get(`/tvt/sessions/${id}`),

  createSessionApi: (values) => Api.post("/tvt/sessions", values),

  updateSessionApi: ({ id, values }) =>
    Api.patch(`/tvt/sessions/${id}`, values),

  cancelSessionApi: ({ id, values }) =>
    Api.post(`/tvt/sessions/${id}/cancel`, values),

  startSessionApi: ({ id, values }) =>
    Api.post(`/tvt/sessions/${id}/start`, values),

  closeSessionApi: ({ id, values }) =>
    Api.post(`/tvt/sessions/${id}/close`, values),

  // ----------------------------------------------
  // ROSTER & ATTENDANCE MARKING
  // ----------------------------------------------
  getRosterApi: (id, params = {}) =>
    Api.get(`/tvt/sessions/${id}/roster`, { params }),

  markManualAttendanceApi: ({ id, values }) =>
    Api.post(`/tvt/sessions/${id}/attendance/manual`, values),

  markQrAttendanceApi: ({ id, values }) =>
    Api.post(`/tvt/sessions/${id}/attendance/qr`, values),

  // ----------------------------------------------
  // POST-CLOSE CORRECTIONS & REMINDERS
  // ----------------------------------------------
  listCorrectionsApi: (id) => Api.get(`/tvt/sessions/${id}/corrections`),

  createCorrectionApi: ({ id, values }) =>
    Api.post(`/tvt/sessions/${id}/corrections`, values),

  listSessionRemindersApi: (id) => Api.get(`/tvt/sessions/${id}/reminders`),

  exportSessionApi: ({ id, params = {} }) =>
    Api.get(`/tvt/sessions/${id}/export`, {
      params,
      responseType: "blob",
    }),
};

export default tvtApi;
