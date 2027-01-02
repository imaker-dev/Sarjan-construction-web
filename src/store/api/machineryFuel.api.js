import Api from "../api-client";

const machineryFuelApi = {
  // F1 — Storages
  listStoragesApi: (params = {}) => Api.get("/machinery/fuel/storages", { params }),
  getStorageApi: (storageId) => Api.get(`/machinery/fuel/storages/${storageId}`),
  createStorageApi: (values) => Api.post("/machinery/fuel/storages", values),
  updateStorageApi: ({ storageId, values }) =>
    Api.patch(`/machinery/fuel/storages/${storageId}`, values),
  deactivateStorageApi: ({ storageId, values }) =>
    Api.post(`/machinery/fuel/storages/${storageId}/deactivate`, values),
  reactivateStorageApi: ({ storageId, values }) =>
    Api.post(`/machinery/fuel/storages/${storageId}/reactivate`, values),
  initializeOpeningApi: ({ storageId, values }) =>
    Api.post(`/machinery/fuel/storages/${storageId}/opening-balance`, values),

  // F1 — Position / Ledger / Summary
  getPositionApi: ({ storageId, params = {} }) =>
    Api.get(`/machinery/fuel/storages/${storageId}/position`, { params }),
  listLedgerApi: ({ storageId, params = {} }) =>
    Api.get(`/machinery/fuel/storages/${storageId}/ledger`, { params }),
  getSummaryApi: ({ storageId, params = {} }) =>
    Api.get(`/machinery/fuel/storages/${storageId}/summary`, { params }),
  getLedgerEntryApi: (entryId) => Api.get(`/machinery/fuel/ledger-entries/${entryId}`),

  // F1 — Receipts
  createReceiptApi: ({ storageId, values }) =>
    Api.post(`/machinery/fuel/storages/${storageId}/receipts`, values),
  listReceiptsApi: ({ storageId, params = {} }) =>
    Api.get(`/machinery/fuel/storages/${storageId}/receipts`, { params }),
  getReceiptApi: (receiptId) => Api.get(`/machinery/fuel/receipts/${receiptId}`),
  updateReceiptApi: ({ receiptId, values }) =>
    Api.patch(`/machinery/fuel/receipts/${receiptId}`, values),
  postReceiptApi: ({ receiptId, values }) =>
    Api.post(`/machinery/fuel/receipts/${receiptId}/post`, values),
  discardReceiptApi: ({ receiptId, values }) =>
    Api.post(`/machinery/fuel/receipts/${receiptId}/discard`, values),

  // F1 — Counts / Adjustments / Reversals
  recordCountApi: ({ storageId, values }) =>
    Api.post(`/machinery/fuel/storages/${storageId}/counts`, values),
  listCountsApi: ({ storageId, params = {} }) =>
    Api.get(`/machinery/fuel/storages/${storageId}/counts`, { params }),
  getCountApi: (countId) => Api.get(`/machinery/fuel/counts/${countId}`),
  reviewCountApi: ({ countId, values }) =>
    Api.post(`/machinery/fuel/counts/${countId}/review`, values),
  proposeAdjustmentApi: ({ storageId, values }) =>
    Api.post(`/machinery/fuel/storages/${storageId}/adjustments`, values),
  listAdjustmentsApi: ({ storageId, params = {} }) =>
    Api.get(`/machinery/fuel/storages/${storageId}/adjustments`, { params }),
  getAdjustmentApi: (adjustmentId) => Api.get(`/machinery/fuel/adjustments/${adjustmentId}`),
  decideAdjustmentApi: ({ adjustmentId, values }) =>
    Api.post(`/machinery/fuel/adjustments/${adjustmentId}/decide`, values),
  proposeReversalApi: ({ storageId, values }) =>
    Api.post(`/machinery/fuel/storages/${storageId}/reversals`, values),
  listReversalsApi: ({ storageId, params = {} }) =>
    Api.get(`/machinery/fuel/storages/${storageId}/reversals`, { params }),
  getReversalApi: (reversalId) => Api.get(`/machinery/fuel/reversals/${reversalId}`),
  decideReversalApi: ({ reversalId, values }) =>
    Api.post(`/machinery/fuel/reversals/${reversalId}/decide`, values),

  // F1 — Transfers
  createTransferApi: (values) => Api.post("/machinery/fuel/transfers", values),
  listTransfersApi: (params = {}) => Api.get("/machinery/fuel/transfers", { params }),
  getTransferApi: (transferId) => Api.get(`/machinery/fuel/transfers/${transferId}`),
  dispatchTransferApi: ({ transferId, values }) =>
    Api.post(`/machinery/fuel/transfers/${transferId}/dispatch`, values),
  receiveTransferApi: ({ transferId, values }) =>
    Api.post(`/machinery/fuel/transfers/${transferId}/receive`, values),
  returnTransferToSourceApi: ({ transferId, values }) =>
    Api.post(`/machinery/fuel/transfers/${transferId}/return-to-source`, values),
  closeTransferApi: ({ transferId, values }) =>
    Api.post(`/machinery/fuel/transfers/${transferId}/close`, values),
  cancelTransferApi: ({ transferId, values }) =>
    Api.post(`/machinery/fuel/transfers/${transferId}/cancel`, values),

  // F1 — Alerts, Pickers & Settings
  listAlertsApi: (params = {}) => Api.get("/machinery/fuel/alerts", { params }),
  acknowledgeAlertApi: ({ episodeId, values = {} }) =>
    Api.post(`/machinery/fuel/alerts/${episodeId}/acknowledge`, values),
  listFuelSitesApi: (params = {}) => Api.get("/machinery/fuel/sites", { params }),
  listFuelRecipientsApi: (params = {}) =>
    Api.get("/machinery/fuel/recipients", { params }),
  getSettingsApi: () => Api.get("/machinery/fuel/settings"),
  updateSettingsApi: (values) => Api.put("/machinery/fuel/settings", values),
  uploadFuelMediaApi: ({ file, siteId }) => {
    const formData = new FormData();
    formData.append("file", file);
    if (siteId) formData.append("siteId", siteId);
    return Api.post("/media/upload", formData, {
      ...(siteId ? { params: { siteId } } : {}),
      headers: { "Content-Type": "multipart/form-data" },
    });
  },

  // F2 — Requests / Issues / Ack / Returns / Disputes
  createRequestApi: (values) => Api.post("/machinery/fuel/requests", values),
  listRequestsApi: (params = {}) => Api.get("/machinery/fuel/requests", { params }),
  getRequestApi: (requestId) => Api.get(`/machinery/fuel/requests/${requestId}`),
  updateRequestApi: ({ requestId, values }) =>
    Api.patch(`/machinery/fuel/requests/${requestId}`, values),
  submitRequestApi: ({ requestId, values }) =>
    Api.post(`/machinery/fuel/requests/${requestId}/submit`, values),
  decideRequestApi: ({ requestId, values }) =>
    Api.post(`/machinery/fuel/requests/${requestId}/decide`, values),
  cancelRequestApi: ({ requestId, values }) =>
    Api.post(`/machinery/fuel/requests/${requestId}/cancel`, values),
  closeRequestRemainderApi: ({ requestId, values }) =>
    Api.post(`/machinery/fuel/requests/${requestId}/close-remainder`, values),
  recordIssueApi: (values) => Api.post("/machinery/fuel/issues", values),
  getIssueApi: (issueId) => Api.get(`/machinery/fuel/issues/${issueId}`),
  getIssueVoucherApi: (issueId) => Api.get(`/machinery/fuel/issues/${issueId}/voucher`),
  acknowledgeIssueApi: ({ issueId, values }) =>
    Api.post(`/machinery/fuel/issues/${issueId}/acknowledge`, values),
  listStorageIssuesApi: ({ storageId, params = {} }) =>
    Api.get(`/machinery/fuel/storages/${storageId}/issues`, { params }),
  listMachineFillsApi: ({ machineId, params = {} }) =>
    Api.get(`/machinery/fuel/machines/${machineId}/fills`, { params }),
  recordReturnApi: (values) => Api.post("/machinery/fuel/returns", values),
  listStorageReturnsApi: ({ storageId, params = {} }) =>
    Api.get(`/machinery/fuel/storages/${storageId}/returns`, { params }),
  getReturnApi: (returnId) => Api.get(`/machinery/fuel/returns/${returnId}`),
  listDisputesApi: (params = {}) => Api.get("/machinery/fuel/disputes", { params }),
  getDisputeApi: (disputeId) => Api.get(`/machinery/fuel/disputes/${disputeId}`),
  resolveDisputeApi: ({ disputeId, values }) =>
    Api.post(`/machinery/fuel/disputes/${disputeId}/resolve`, values),

  // F3 — Observations / External Fills / Consumption / Reconciliation
  recordObservationApi: ({ machineId, values }) =>
    Api.post(`/machinery/fuel/machines/${machineId}/level-observations`, values),
  listObservationsApi: ({ machineId, params = {} }) =>
    Api.get(`/machinery/fuel/machines/${machineId}/level-observations`, { params }),
  recordExternalFillApi: ({ machineId, values }) =>
    Api.post(`/machinery/fuel/machines/${machineId}/external-fills`, values),
  computeCycleApi: ({ machineId, values }) =>
    Api.post(`/machinery/fuel/machines/${machineId}/consumption-cycles`, values),
  listCyclesApi: ({ machineId, params = {} }) =>
    Api.get(`/machinery/fuel/machines/${machineId}/consumption-cycles`, { params }),
  getCycleApi: (cycleId) => Api.get(`/machinery/fuel/consumption-cycles/${cycleId}`),
  reviewCycleApi: ({ cycleId, values }) =>
    Api.post(`/machinery/fuel/consumption-cycles/${cycleId}/review`, values),
  getConsumptionSummaryApi: ({ machineId, params = {} }) =>
    Api.get(`/machinery/fuel/machines/${machineId}/consumption-summary`, { params }),
  createReconCaseApi: (values) => Api.post("/machinery/fuel/reconciliation-cases", values),
  listReconCasesApi: (params = {}) =>
    Api.get("/machinery/fuel/reconciliation-cases", { params }),
  getReconCaseApi: (caseId) => Api.get(`/machinery/fuel/reconciliation-cases/${caseId}`),
  retryReconCaseApi: ({ caseId, values = {} }) =>
    Api.post(`/machinery/fuel/reconciliation-cases/${caseId}/retry`, values),
  resolveReconCaseApi: ({ caseId, values }) =>
    Api.post(`/machinery/fuel/reconciliation-cases/${caseId}/resolve`, values),
};

export default machineryFuelApi;
