import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import machineryHealthApi from "@store/api/machineryHealth.api";
import { extractApiError } from "@utils/error.handlers";
import { extractList } from "@utils/api.utils";
import { toast } from "sonner";

export const fetchHealthLibrary = createAsyncThunk(
  "machineryHealth/fetchLibrary",
  async (_, { rejectWithValue }) => {
    try {
      const [lib, matrix, upgrades] = await Promise.all([
        machineryHealthApi.getLibraryApi(),
        machineryHealthApi.getCoverageMatrixApi(),
        machineryHealthApi.getUpgradesApi(),
      ]);
      return {
        library: lib.data,
        matrix: matrix.data,
        upgrades: upgrades.data,
      };
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const listChecklistTemplates = createAsyncThunk(
  "machineryHealth/listTemplates",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await machineryHealthApi.listTemplatesApi(params);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const listHealthOverrides = createAsyncThunk(
  "machineryHealth/listOverrides",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await machineryHealthApi.listOverridesApi(params);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const listHealthDocRequirements = createAsyncThunk(
  "machineryHealth/listDocRequirements",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await machineryHealthApi.listDocRequirementsApi(params);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

const machineryHealthSlice = createSlice({
  name: "machineryHealth",
  initialState: {
    library: null,
    coverageMatrix: null,
    upgrades: [],
    isLoadingLibrary: false,
    templates: [],
    isLoadingTemplates: false,
    overrides: [],
    isLoadingOverrides: false,
    docRequirements: [],
    isLoadingDocRequirements: false,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchHealthLibrary.pending, (state) => {
        state.isLoadingLibrary = true;
      })
      .addCase(fetchHealthLibrary.fulfilled, (state, action) => {
        state.isLoadingLibrary = false;
        state.library = action.payload.library;
        state.coverageMatrix = action.payload.matrix;
        state.upgrades = extractList(action.payload.upgrades, "upgrades");
      })
      .addCase(fetchHealthLibrary.rejected, (state, action) => {
        state.isLoadingLibrary = false;
        toast.error(extractApiError(action.payload, "Failed to load starter library"));
      })

      .addCase(listChecklistTemplates.pending, (state) => {
        state.isLoadingTemplates = true;
      })
      .addCase(listChecklistTemplates.fulfilled, (state, action) => {
        state.isLoadingTemplates = false;
        state.templates = extractList(action.payload, "items");
      })
      .addCase(listChecklistTemplates.rejected, (state, action) => {
        state.isLoadingTemplates = false;
        toast.error(extractApiError(action.payload, "Failed to load checklist templates"));
      })

      .addCase(listHealthOverrides.pending, (state) => {
        state.isLoadingOverrides = true;
      })
      .addCase(listHealthOverrides.fulfilled, (state, action) => {
        state.isLoadingOverrides = false;
        state.overrides = extractList(action.payload, "items");
      })
      .addCase(listHealthOverrides.rejected, (state, action) => {
        state.isLoadingOverrides = false;
        toast.error(extractApiError(action.payload, "Failed to load overrides"));
      })

      .addCase(listHealthDocRequirements.pending, (state) => {
        state.isLoadingDocRequirements = true;
      })
      .addCase(listHealthDocRequirements.fulfilled, (state, action) => {
        state.isLoadingDocRequirements = false;
        state.docRequirements = extractList(action.payload, "items");
      })
      .addCase(listHealthDocRequirements.rejected, (state, action) => {
        state.isLoadingDocRequirements = false;
        toast.error(extractApiError(action.payload, "Failed to load document requirements"));
      });
  },
});

export default machineryHealthSlice.reducer;
