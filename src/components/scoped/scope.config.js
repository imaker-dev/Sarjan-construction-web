import {
  fetchSiteTeam,
  executeSiteWorkforceAction,
  fetchSiteDocuments,
  uploadSiteDocument,
  linkSiteDocument,
  updateSiteDocument,
  fetchSiteActivity,
} from "@store/slices/site.slice";
import {
  fetchProjectTeam,
  executeProjectWorkforceAction,
  fetchProjectDocuments,
  uploadProjectDocument,
  linkProjectDocument,
  updateProjectDocument,
  fetchProjectActivity,
} from "@store/slices/project.slice";
import siteApi from "@store/api/site.api";
import projectApi from "@store/api/project.api";

export const SCOPE_HANDLERS = {
  SITE: {
    sliceKey: "site",
    idKey: "siteId",
    teamKey: "siteTeam",
    teamLoadingKey: "isLoadingSiteTeam",
    docsKey: "siteDocuments",
    docsLoadingKey: "isLoadingSiteDocs",
    activityKey: "siteActivity",
    activityLoadingKey: "isLoadingSiteActivity",
    mutatingKey: "isMutatingSiteScope",
    fetchTeam: fetchSiteTeam,
    workforceAction: executeSiteWorkforceAction,
    fetchDocs: fetchSiteDocuments,
    uploadDoc: uploadSiteDocument,
    linkDoc: linkSiteDocument,
    updateDoc: updateSiteDocument,
    downloadDocApi: siteApi.downloadSiteDocumentApi,
    fetchActivity: fetchSiteActivity,
  },
  PROJECT: {
    sliceKey: "project",
    idKey: "projectId",
    teamKey: "projectTeam",
    teamLoadingKey: "isLoadingProjectTeam",
    docsKey: "projectDocuments",
    docsLoadingKey: "isLoadingProjectDocs",
    activityKey: "projectActivity",
    activityLoadingKey: "isLoadingProjectActivity",
    mutatingKey: "isMutatingProjectScope",
    fetchTeam: fetchProjectTeam,
    workforceAction: executeProjectWorkforceAction,
    fetchDocs: fetchProjectDocuments,
    uploadDoc: uploadProjectDocument,
    linkDoc: linkProjectDocument,
    updateDoc: updateProjectDocument,
    downloadDocApi: projectApi.downloadProjectDocumentApi,
    fetchActivity: fetchProjectActivity,
  },
};

export const getScopeHandler = (scopeType) =>
  SCOPE_HANDLERS[scopeType] || SCOPE_HANDLERS.PROJECT;
