import Api from "../api-client";

export default false
  ? {
      message: "You are Offline. Please turn on the internet",
    }
  : {
      listCompaniesApi: (values = {}) => {
        return Api.get("/platform/companies", values);
      },

      createCompanyApi: (values) => {
        return Api.post("/platform/companies", values);
      },

      reissueCompanyClaimTokenApi: ({ companyId, adminPrincipalId }) => {
        return Api.post(`/platform/companies/${companyId}/claim-token`, {
          adminPrincipalId,
        });
      },

      getCompanyDetailsApi: (companyId) => {
        return Api.get(`/platform/companies/${companyId}`);
      },

      updateCompanyApi: ({ companyId, values }) => {
        return Api.patch(`/platform/companies/${companyId}`, values);
      },

      updateCompanyStatusApi: ({ companyId, values }) => {
        return Api.post(`/platform/companies/${companyId}/status`, values);
      },

      getCompanyDelegationsApi: () => {
        return Api.get("/org/company/delegations");
      },

      updateCompanyDelegationsApi: (values) => {
        return Api.patch("/org/company/delegations", values);
      },

      getSelfApprovalPolicyApi: () => {
        return Api.get("/company/self-approval-policy");
      },

      updateSelfApprovalPolicyApi: (values) => {
        return Api.put("/company/self-approval-policy", values);
      },

      getSelfApprovalPolicyVersionsApi: (params = {}) => {
        return Api.get("/company/self-approval-policy/versions", params);
      },

      getOrgCompanyApi: () => {
        return Api.get("/org/company");
      },

      uploadCompanyLogoApi: (formData) => {
        return Api.post("/org/company/logo", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      },

      deleteCompanyLogoApi: () => {
        return Api.delete("/org/company/logo");
      },
    };
