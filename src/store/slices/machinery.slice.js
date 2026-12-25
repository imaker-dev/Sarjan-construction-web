import { createAsyncThunk, createSlice, isAnyOf } from "@reduxjs/toolkit";
import machineryApi from "@store/api/machinery.api";
import { extractApiError } from "@utils/error.handlers";
import { extractList } from "@utils/api.utils";
import { toast } from "sonner";

// =========================
// CATEGORIES & DOC TYPES
// =========================
export const listMachineryCategories = createAsyncThunk(
  "machinery/listCategories",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await machineryApi.listCategoriesApi(params);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const createMachineryCategory = createAsyncThunk(
  "machinery/createCategory",
  async (values, { rejectWithValue }) => {
    try {
      const res = await machineryApi.createCategoryApi(values);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const updateMachineryCategory = createAsyncThunk(
  "machinery/updateCategory",
  async ({ id, values }, { rejectWithValue }) => {
    try {
      const res = await machineryApi.updateCategoryApi({ id, values });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const publishMachineryCategory = createAsyncThunk(
  "machinery/publishCategory",
  async ({ id, expectedVersion }, { rejectWithValue }) => {
    try {
      const res = await machineryApi.publishCategoryApi({ id, expectedVersion });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const archiveMachineryCategory = createAsyncThunk(
  "machinery/archiveCategory",
  async ({ id, expectedVersion }, { rejectWithValue }) => {
    try {
      const res = await machineryApi.archiveCategoryApi({ id, expectedVersion });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const listMachineryDocumentTypes = createAsyncThunk(
  "machinery/listDocumentTypes",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await machineryApi.listDocumentTypesApi(params);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const createMachineryDocumentType = createAsyncThunk(
  "machinery/createDocumentType",
  async (values, { rejectWithValue }) => {
    try {
      const res = await machineryApi.createDocumentTypeApi(values);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

// =========================
// PROVIDERS
// =========================
export const listMachineryProviders = createAsyncThunk(
  "machinery/listProviders",
  async ({ append = false, ...params } = {}, { rejectWithValue }) => {
    try {
      const res = await machineryApi.listProvidersApi(params);
      return { data: res.data, append };
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const createMachineryProvider = createAsyncThunk(
  "machinery/createProvider",
  async (values, { rejectWithValue }) => {
    try {
      const res = await machineryApi.createProviderApi(values);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const updateMachineryProvider = createAsyncThunk(
  "machinery/updateProvider",
  async ({ id, values }, { rejectWithValue }) => {
    try {
      const res = await machineryApi.updateProviderApi({ id, values });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const updateMachineryProviderStatus = createAsyncThunk(
  "machinery/updateProviderStatus",
  async ({ id, status, expectedVersion }, { rejectWithValue }) => {
    try {
      const res = await machineryApi.updateProviderStatusApi({ id, status, expectedVersion });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

// =========================
// MACHINES
// =========================
export const listMachines = createAsyncThunk(
  "machinery/listMachines",
  async ({ append = false, ...params } = {}, { rejectWithValue }) => {
    try {
      const res = await machineryApi.listMachinesApi(params);
      return { data: res.data, append };
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const getMachineDetails = createAsyncThunk(
  "machinery/getMachineDetails",
  async (id, { rejectWithValue }) => {
    try {
      const res = await machineryApi.getMachineApi(id);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const createMachine = createAsyncThunk(
  "machinery/createMachine",
  async (values, { rejectWithValue }) => {
    try {
      const res = await machineryApi.createMachineApi(values);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const updateMachine = createAsyncThunk(
  "machinery/updateMachine",
  async ({ id, values }, { rejectWithValue }) => {
    try {
      const res = await machineryApi.updateMachineApi({ id, values });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const listMachineSubmissions = createAsyncThunk(
  "machinery/listSubmissions",
  async (id, { rejectWithValue }) => {
    try {
      const res = await machineryApi.listSubmissionsApi(id);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const listMachineEvents = createAsyncThunk(
  "machinery/listEvents",
  async (id, { rejectWithValue }) => {
    try {
      const res = await machineryApi.listEventsApi(id);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const performMachineAction = createAsyncThunk(
  "machinery/performAction",
  async ({ fn, payload, successMessage }, { rejectWithValue }) => {
    try {
      const res = await fn(payload);
      return { data: res.data, successMessage };
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

const machinerySlice = createSlice({
  name: "machinery",
  initialState: {
    categories: [],
    isLoadingCategories: false,
    documentTypes: [],
    isLoadingDocumentTypes: false,
    providers: [],
    providersNextCursor: null,
    isLoadingProviders: false,
    machines: [],
    machinesNextCursor: null,
    isLoadingMachines: false,
    machineDetails: null,
    isLoadingMachineDetails: false,
    submissions: [],
    events: [],
    isLoadingHistory: false,
    isMutating: false,
  },
  reducers: {
    clearMachineDetails: (state) => {
      state.machineDetails = null;
      state.submissions = [];
      state.events = [];
    },
  },
  extraReducers: (builder) => {
    builder
      // Categories
      .addCase(listMachineryCategories.pending, (state) => {
        state.isLoadingCategories = true;
      })
      .addCase(listMachineryCategories.fulfilled, (state, action) => {
        state.isLoadingCategories = false;
        state.categories = extractList(action.payload, "categories");
      })
      .addCase(listMachineryCategories.rejected, (state, action) => {
        state.isLoadingCategories = false;
        toast.error(extractApiError(action.payload, "Failed to load machinery categories"));
      })

      // Document Types
      .addCase(listMachineryDocumentTypes.pending, (state) => {
        state.isLoadingDocumentTypes = true;
      })
      .addCase(listMachineryDocumentTypes.fulfilled, (state, action) => {
        state.isLoadingDocumentTypes = false;
        state.documentTypes = extractList(action.payload, "documentTypes");
      })
      .addCase(listMachineryDocumentTypes.rejected, (state, action) => {
        state.isLoadingDocumentTypes = false;
        toast.error(extractApiError(action.payload, "Failed to load document types"));
      })

      // Providers
      .addCase(listMachineryProviders.pending, (state) => {
        state.isLoadingProviders = true;
      })
      .addCase(listMachineryProviders.fulfilled, (state, action) => {
        state.isLoadingProviders = false;
        const { data, append } = action.payload;
        const items = extractList(data, "providers");
        state.providers = append ? [...state.providers, ...items] : items;
        state.providersNextCursor = data?.nextCursor || null;
      })
      .addCase(listMachineryProviders.rejected, (state, action) => {
        state.isLoadingProviders = false;
        toast.error(extractApiError(action.payload, "Failed to load providers"));
      })

      // Machines List
      .addCase(listMachines.pending, (state) => {
        state.isLoadingMachines = true;
      })
      .addCase(listMachines.fulfilled, (state, action) => {
        state.isLoadingMachines = false;
        const { data, append } = action.payload;
        const items = extractList(data, "machines");
        state.machines = append ? [...state.machines, ...items] : items;
        state.machinesNextCursor = data?.nextCursor || null;
      })
      .addCase(listMachines.rejected, (state, action) => {
        state.isLoadingMachines = false;
        toast.error(extractApiError(action.payload, "Failed to load machines"));
      })

      // Machine Detail
      .addCase(getMachineDetails.pending, (state) => {
        state.isLoadingMachineDetails = true;
      })
      .addCase(getMachineDetails.fulfilled, (state, action) => {
        state.isLoadingMachineDetails = false;
        const payload = action.payload || {};
        const machine = payload.machine || payload;
        state.machineDetails = machine
          ? {
              ...machine,
              photos: payload.photos ?? machine.photos ?? [],
              documents: payload.documents ?? machine.documents ?? [],
            }
          : null;
      })
      .addCase(getMachineDetails.rejected, (state, action) => {
        state.isLoadingMachineDetails = false;
        toast.error(extractApiError(action.payload, "Failed to load machine details"));
      })

      // History
      .addCase(listMachineSubmissions.pending, (state) => {
        state.isLoadingHistory = true;
      })
      .addCase(listMachineSubmissions.fulfilled, (state, action) => {
        state.isLoadingHistory = false;
        state.submissions = extractList(action.payload, "submissions");
      })
      .addCase(listMachineSubmissions.rejected, (state) => {
        state.isLoadingHistory = false;
      })
      .addCase(listMachineEvents.fulfilled, (state, action) => {
        state.events = extractList(action.payload, "events");
      })

      // Generic Action
      .addCase(performMachineAction.pending, (state) => {
        state.isMutating = true;
      })
      .addCase(performMachineAction.fulfilled, (state, action) => {
        state.isMutating = false;
        if (action.payload?.successMessage) {
          toast.success(action.payload.successMessage);
        }
      })
      .addCase(performMachineAction.rejected, (state, action) => {
        state.isMutating = false;
        toast.error(extractApiError(action.payload, "Operation failed"));
      })

      // Shared Mutation Matchers
      .addMatcher(
        isAnyOf(
          createMachineryCategory.pending,
          updateMachineryCategory.pending,
          publishMachineryCategory.pending,
          archiveMachineryCategory.pending,
          createMachineryDocumentType.pending,
          createMachineryProvider.pending,
          updateMachineryProvider.pending,
          updateMachineryProviderStatus.pending,
          createMachine.pending,
          updateMachine.pending,
        ),
        (state) => {
          state.isMutating = true;
        },
      )
      .addMatcher(
        isAnyOf(
          createMachineryCategory.fulfilled,
          updateMachineryCategory.fulfilled,
          publishMachineryCategory.fulfilled,
          archiveMachineryCategory.fulfilled,
          createMachineryDocumentType.fulfilled,
          createMachineryProvider.fulfilled,
          updateMachineryProvider.fulfilled,
          updateMachineryProviderStatus.fulfilled,
          createMachine.fulfilled,
          updateMachine.fulfilled,
        ),
        (state) => {
          state.isMutating = false;
        },
      )
      .addMatcher(
        isAnyOf(
          createMachineryCategory.rejected,
          updateMachineryCategory.rejected,
          publishMachineryCategory.rejected,
          archiveMachineryCategory.rejected,
          createMachineryDocumentType.rejected,
          createMachineryProvider.rejected,
          updateMachineryProvider.rejected,
          updateMachineryProviderStatus.rejected,
          createMachine.rejected,
          updateMachine.rejected,
        ),
        (state, action) => {
          state.isMutating = false;
          toast.error(extractApiError(action.payload, "Operation failed"));
        },
      );
  },
});

export const { clearMachineDetails } = machinerySlice.actions;
export default machinerySlice.reducer;
