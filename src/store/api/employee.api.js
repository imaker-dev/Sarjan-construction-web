import Api from "../api-client";

export default false
  ? {
      message: "You are Offline. Please turn on the internet",
    }
  : {
      // Employee APIs
      listEmployeesApi: (values) => {
        return Api.get("/employees", { params: values?.params ?? values });
      },
      getEmployeeDetailsApi: (id) => {
        return Api.get(`/employees/${id}`);
      },
      createEmployeeApi: (values) => {
        return Api.post("/employees", values);
      },
      updateEmployeeApi: ({ id, values }) => {
        return Api.patch(`/employees/${id}`, values);
      },
      updateEmployeeStatusApi: ({ id, values }) => {
        return Api.post(`/employees/${id}/status`, values);
      },
      sendEmployeeInviteApi: ({ id, values }) => {
        return Api.post(`/employees/${id}/invite`, values);
      },
      resendEmployeeInviteApi: (id) => {
        return Api.post(`/employees/${id}/invite/resend`);
      },
      employeeClaimAccountApi: (values) => {
        return Api.post(`/auth/claim`, values);
      },

      // ------------------------------------
      // Employee Membership APIs
      // ------------------------------------

      getEmployeeMembershipsApi: (id) => {
        return Api.get(`/employees/${id}/memberships`);
      },

      // ------------------------------------
      // Employee Role Assignment APIs
      // ------------------------------------

      getEmployeeAssignmentsApi: (id) => {
        return Api.get(`/employees/${id}/assignments`);
      },

      grantEmployeeRoleApi: ({ id, values }) => {
        return Api.post(`/employees/${id}/assignments`, values);
      },

      revokeEmployeeRoleApi: ({ id, assignmentId }) => {
        return Api.delete(`/employees/${id}/assignments/${assignmentId}`);
      },

      // ------------------------------------
      // Employee Operations APIs
      // ------------------------------------

      getEmployeeOperationsApi: (id) => {
        return Api.get(`/employees/${id}/operations`);
      },

      assignEmployeeOperationApi: ({ id, values }) => {
        return Api.post(`/employees/${id}/operations`, values);
      },
      updateEmployeeOperationStatusApi: ({ id, operationKey, values }) =>
        Api.patch(
          `/employees/${id}/operations/${encodeURIComponent(operationKey)}`,
          values,
        ),

      revokeEmployeeOperationApi: ({ id, operationKey }) => {
        return Api.delete(
          `/employees/${id}/operations/${encodeURIComponent(operationKey)}`,
        );
      },

      bulkUpdateEmployeeOperationsStatusApi: ({ id, values }) => {
        return Api.post(`/employees/${id}/operations/bulk-status`, values);
      },

      getEmployeeOperationsAuditApi: ({ id, params = {} }) => {
        return Api.get(`/employees/${id}/operations/audit`, { params });
      },

      // Employee Document APIs
      getEmployeeDocumentsApi: (id) => {
        return Api.get(`/employees/${id}/documents`);
      },

      uploadEmployeeDocumentApi: ({ id, formData }) => {
        return Api.post(`/employees/${id}/documents/upload`, formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      },

      verifyEmployeeDocumentApi: ({ id, docId, values }) => {
        return Api.post(`/employees/${id}/documents/${docId}/verify`, values);
      },

      deleteEmployeeDocumentApi: ({ id, docId }) => {
        return Api.delete(`/employees/${id}/documents/${docId}`);
      },
      downloadEmployeeDocumentApi: ({ employeeId, docId }) => {
        return Api.get(`/employees/${employeeId}/documents/${docId}/download`, {
          responseType: "blob",
        });
      },

      deleteEmployeeApi: (id) => {
        return Api.delete(`/employees/${id}`);
      },
    };
