import Api from "../api-client";

const sequenceApi = {
  listSequencesApi: () => Api.get("/sequences"),

  updateSequenceApi: ({ entityKey, values }) =>
    Api.patch(`/sequences/${entityKey}`, values),

  previewSequenceApi: ({ entityKey, values = {} }) =>
    Api.post(`/sequences/${entityKey}/preview`, values),
};

export default sequenceApi;
