import Api from "../api-client";

const machineryBookingApi = {
  // =========================
  // M1 — AVAILABILITY & SCHEDULE
  // =========================
  listAvailabilityApi: (params = {}) => Api.get("/machines/availability", { params }),
  getMachineAvailabilityApi: (id, params = {}) =>
    Api.get(`/machines/${id}/availability`, { params }),
  getMachineScheduleApi: (id, params = {}) =>
    Api.get(`/machines/${id}/schedule`, { params }),

  // =========================
  // M2 & M3 — REQUESTS & REVIEW
  // =========================
  listMyRequestsApi: (params = {}) => Api.get("/machinery-requests/my", { params }),
  listDepartmentRequestsApi: (params = {}) =>
    Api.get("/machinery-requests/department", { params }),
  listInboxRequestsApi: (params = {}) => Api.get("/machinery-requests/inbox", { params }),
  getRequestApi: (id) => Api.get(`/machinery-requests/${id}`),
  getRequestHistoryApi: (id, params = {}) =>
    Api.get(`/machinery-requests/${id}/history`, { params }),
  createRequestApi: (values) => Api.post("/machinery-requests", values),
  updateRequestApi: ({ id, values }) => Api.patch(`/machinery-requests/${id}`, values),
  submitRequestApi: ({ id, values }) =>
    Api.post(`/machinery-requests/${id}/submit`, values),
  cancelRequestApi: ({ id, values }) =>
    Api.post(`/machinery-requests/${id}/cancel`, values),
  startReviewApi: ({ id, values }) =>
    Api.post(`/machinery-requests/${id}/review`, values),
  acceptRequestApi: ({ id, values }) =>
    Api.post(`/machinery-requests/${id}/accept`, values),
  rejectRequestApi: ({ id, values }) =>
    Api.post(`/machinery-requests/${id}/reject`, values),
  holdRequestApi: ({ id, values }) =>
    Api.post(`/machinery-requests/${id}/hold`, values),
  resumeRequestApi: ({ id, values }) =>
    Api.post(`/machinery-requests/${id}/resume`, values),
  askClarificationApi: ({ id, values }) =>
    Api.post(`/machinery-requests/${id}/clarification`, values),
  respondClarificationApi: ({ id, values }) =>
    Api.post(`/machinery-requests/${id}/clarification/respond`, values),
  proposeAlternativeApi: ({ id, values }) =>
    Api.post(`/machinery-requests/${id}/alternative`, values),
  decideAlternativeApi: ({ id, values }) =>
    Api.post(`/machinery-requests/${id}/alternative/decide`, values),

  // =========================
  // M4 — ALLOCATIONS & CUSTODY LIFECYCLE
  // =========================
  listAllocationsApi: (params = {}) => Api.get("/machinery-allocations", { params }),
  getAllocationApi: (id) => Api.get(`/machinery-allocations/${id}`),
  getAllocationHistoryApi: (id, params = {}) =>
    Api.get(`/machinery-allocations/${id}/history`, { params }),
  handoverAllocationApi: ({ id, values }) =>
    Api.post(`/machinery-allocations/${id}/handover`, values),
  startWorkApi: ({ id, values }) =>
    Api.post(`/machinery-allocations/${id}/start`, values),
  finishWorkApi: ({ id, values }) =>
    Api.post(`/machinery-allocations/${id}/work-finish`, values),
  submitReturnApi: ({ id, values }) =>
    Api.post(`/machinery-allocations/${id}/return`, values),
  confirmReturnApi: ({ id, values }) =>
    Api.post(`/machinery-allocations/${id}/return-confirm`, values),
  requestExtensionApi: ({ id, values }) =>
    Api.post(`/machinery-allocations/${id}/extension-request`, values),
  decideExtensionApi: ({ id, values }) =>
    Api.post(`/machinery-allocations/${id}/extension-decide`, values),
  manageOperatorApi: ({ id, values }) =>
    Api.post(`/machinery-allocations/${id}/operator`, values),
  rescheduleAllocationApi: ({ id, values }) =>
    Api.post(`/machinery-allocations/${id}/reschedule`, values),
  releaseAllocationApi: ({ id, values }) =>
    Api.post(`/machinery-allocations/${id}/release`, values),
  markNoShowApi: ({ id, values }) =>
    Api.post(`/machinery-allocations/${id}/no-show`, values),
  cancelAllocationApi: ({ id, values }) =>
    Api.post(`/machinery-allocations/${id}/cancel`, values),

  // =========================
  // M6 / M7 — PI/PD OVERSIGHT, 7-DAY GRID, REPORTS, DISPUTES & OPERATORS
  // =========================
  listOversightMachinesApi: (params = {}) =>
    Api.get("/machinery/oversight/machines", { params }),
  getOversightMachineApi: (id) => Api.get(`/machinery/oversight/machines/${id}`),
  listOversightMachineActivityApi: (id, params = {}) =>
    Api.get(`/machinery/oversight/machines/${id}/activity`, { params }),
  getWeeklyScheduleGridApi: (params = {}) =>
    Api.get("/machinery/schedule/week", { params }),
  getPreWorkReportApi: (allocationId) =>
    Api.get(`/machinery-allocations/${allocationId}/pre-work-report`),
  getCompletionReportApi: (allocationId) =>
    Api.get(`/machinery-allocations/${allocationId}/completion-report`),
  getCompletionReviewApi: (allocationId) =>
    Api.get(`/machinery-allocations/${allocationId}/completion-review`),
  resolveCompletionDisputeApi: ({ allocationId, values }) =>
    Api.post(`/machinery-allocations/${allocationId}/completion-review/dispute-resolve`, values),
  appointReplacementReviewerApi: ({ allocationId, values }) =>
    Api.post(`/machinery-allocations/${allocationId}/review-replacement`, values),
  listMachineryOperatorsApi: (params = {}) =>
    Api.get("/machinery-operators", { params }),
  getMachineryOperatorApi: (employeeId) =>
    Api.get(`/machinery-operators/${employeeId}`),
  registerMachineryOperatorApi: (values) =>
    Api.post("/machinery-operators", values),
  registerManagedOperatorApi: (values) =>
    Api.post("/machinery-operators/managed", values),
  updateMachineryOperatorApi: ({ employeeId, values }) =>
    Api.patch(`/machinery-operators/${employeeId}`, values),
  setOperatorEligibilityApi: ({ employeeId, values }) =>
    Api.post(`/machinery-operators/${employeeId}/eligibility`, values),
  suspendOperatorAtSiteApi: ({ employeeId, values }) =>
    Api.post(`/machinery-operators/${employeeId}/site-suspension`, values),
  reinstateOperatorAtSiteApi: ({ employeeId, values }) =>
    Api.post(`/machinery-operators/${employeeId}/site-reinstatement`, values),
  listOperatorEngagementsApi: (employeeId, params = {}) =>
    Api.get(`/machinery-operators/${employeeId}/engagements`, { params }),
  recordOperatorEngagementApi: ({ employeeId, values }) =>
    Api.post(`/machinery-operators/${employeeId}/engagements`, values),
  closeOperatorEngagementApi: ({ employeeId, engagementId, values }) =>
    Api.post(`/machinery-operators/${employeeId}/engagements/${engagementId}/close`, values),
  listOperatorHistoryApi: (employeeId, params = {}) =>
    Api.get(`/machinery-operators/${employeeId}/history`, { params }),
  getOperatorWorkHistoryApi: (employeeId, params = {}) =>
    Api.get(`/machinery-operators/${employeeId}/work-history`, { params }),
  getOperatorWorkSummaryApi: (employeeId, params = {}) =>
    Api.get(`/machinery-operators/${employeeId}/work-summary`, { params }),

  // ------------------------------------------------------------------
  // Booking Settings (Work Evidence Rollout & Booking Rules)
  // ------------------------------------------------------------------
  getBookingSettingsApi: () => Api.get("/machinery/booking-settings"),
  updateBookingSettingsApi: (values) => Api.put("/machinery/booking-settings", values),
};

export default machineryBookingApi;
