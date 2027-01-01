import Api from "../api-client";

export default false
  ? {
      message: "You are Offline. Please turn on the internet",
    }
  : {
      // List projects
      listProjectsApi: (values) => {
        return Api.get("/org/projects", { params: values?.params ?? values });
      },

      // Get project details
      getProjectDetailsApi: (id) => {
        return Api.get(`/org/projects/${id}`);
      },

      // Create project
      createProjectApi: (values) => {
        return Api.post("/org/projects", values);
      },

      // Update project
      updateProjectApi: ({ id, values }) => {
        return Api.patch(`/org/projects/${id}`, values);
      },

      // Update project status
      updateProjectStatusApi: ({ id, values }) => {
        return Api.post(`/org/projects/${id}/status`, values);
      },

      // Soft-delete (archive) project
      deleteProjectApi: ({ id, expectedVersion } = {}) => {
        return Api.delete(`/org/projects/${id}`, {
          ...(expectedVersion !== undefined
            ? { params: { expectedVersion } }
            : {}),
        });
      },

      getProjectTeamApi: (id, params = {}) => {
        return Api.get(`/org/projects/${id}/team`, { params });
      },

      workforceActionProjectApi: ({ id, employeeId, action, values = {} }) => {
        return Api.post(`/org/projects/${id}/workforce/${employeeId}/${action}`, values);
      },

      getProjectDocumentsApi: (id, params = {}) => {
        return Api.get(`/org/projects/${id}/documents`, { params });
      },

      uploadProjectDocumentApi: ({ id, formData }) => {
        return Api.post(`/org/projects/${id}/documents/upload`, formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      },

      linkProjectDocumentApi: ({ id, values }) => {
        return Api.post(`/org/projects/${id}/documents`, values);
      },

      updateProjectDocumentApi: ({ id, linkId, values }) => {
        return Api.patch(`/org/projects/${id}/documents/${linkId}`, values);
      },

      downloadProjectDocumentApi: ({ id, linkId, disposition = "attachment" }) => {
        return Api.get(`/org/projects/${id}/documents/${linkId}/download`, {
          params: { disposition },
          responseType: "blob",
        });
      },

      getProjectActivityApi: (id, params = {}) => {
        return Api.get(`/org/projects/${id}/activity`, { params });
      },
    };
