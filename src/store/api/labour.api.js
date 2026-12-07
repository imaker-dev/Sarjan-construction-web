import Api from "../api-client";

const labourApi = {
  // ----------------------------------------------
  // LABOUR CONTRACTORS (Company-administered)
  // ----------------------------------------------
  listContractorsApi: (params = {}) => {
    return Api.get("/labour-contractors", { params });
  },

  getContractorApi: (id) => {
    return Api.get(`/labour-contractors/${id}`);
  },

  createContractorApi: (values) => {
    return Api.post("/labour-contractors", values);
  },

  updateContractorApi: ({ id, values }) => {
    return Api.patch(`/labour-contractors/${id}`, values);
  },

  // ----------------------------------------------
  // LABOUR DIRECTORY, LOOKUP & REGISTRATION
  // ----------------------------------------------
  lookupLabourApi: (params = {}) => {
    return Api.get("/labours/lookup", { params });
  },

  listLaboursApi: (params = {}) => {
    return Api.get("/labours", { params });
  },

  getLabourApi: (id) => {
    return Api.get(`/labours/${id}`);
  },

  registerLabourApi: (values) => {
    return Api.post("/labours", values);
  },

  updateLabourApi: ({ id, values }) => {
    return Api.patch(`/labours/${id}`, values);
  },

  // ----------------------------------------------
  // ENGAGEMENT LIFECYCLE
  // ----------------------------------------------
  listEngagementsApi: (id, params = {}) => {
    return Api.get(`/labours/${id}/engagements`, { params });
  },

  createEngagementApi: ({ id, values }) => {
    return Api.post(`/labours/${id}/engagements`, values);
  },

  endEngagementApi: ({ id, engagementId, values }) => {
    return Api.post(`/labours/${id}/engagements/${engagementId}/end`, values);
  },

  // ----------------------------------------------
  // LABOUR ID & CARD LIFECYCLE
  // ----------------------------------------------
  getCardStateApi: (id) => {
    return Api.get(`/labours/${id}/card`);
  },

  getCardPdfApi: (id, params = {}) => {
    return Api.get(`/labours/${id}/card.pdf`, {
      params,
      responseType: "blob",
    });
  },

  reissueCardApi: ({ id, values = {} }) => {
    return Api.post(`/labours/${id}/card`, values);
  },

  revokeCardApi: ({ id, values }) => {
    return Api.post(`/labours/${id}/card/revoke`, values);
  },

  // ----------------------------------------------
  // QR GATE SCAN
  // ----------------------------------------------
  scanLabourQrApi: (values) => {
    return Api.post("/labour/scan", values);
  },
};

export default labourApi;
