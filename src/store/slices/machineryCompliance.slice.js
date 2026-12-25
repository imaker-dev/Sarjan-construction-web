import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import machineryComplianceApi from "@store/api/machineryCompliance.api";
import { extractApiError } from "@utils/error.handlers";
import { extractList } from "@utils/api.utils";
import { toast } from "sonner";

export const listCompetencies = createAsyncThunk(
  "machineryCompliance/listCompetencies",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await machineryComplianceApi.listCompetenciesApi(params);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const listExamRequirements = createAsyncThunk(
  "machineryCompliance/listExamRequirements",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await machineryComplianceApi.listExamRequirementsApi(params);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

const machineryComplianceSlice = createSlice({
  name: "machineryCompliance",
  initialState: {
    competencies: [],
    isLoadingCompetencies: false,
    examRequirements: [],
    isLoadingExamRequirements: false,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(listCompetencies.pending, (state) => {
        state.isLoadingCompetencies = true;
      })
      .addCase(listCompetencies.fulfilled, (state, action) => {
        state.isLoadingCompetencies = false;
        state.competencies = extractList(action.payload, "items");
      })
      .addCase(listCompetencies.rejected, (state, action) => {
        state.isLoadingCompetencies = false;
        toast.error(extractApiError(action.payload, "Failed to load competency rules"));
      })

      .addCase(listExamRequirements.pending, (state) => {
        state.isLoadingExamRequirements = true;
      })
      .addCase(listExamRequirements.fulfilled, (state, action) => {
        state.isLoadingExamRequirements = false;
        state.examRequirements = extractList(action.payload, "requirements");
      })
      .addCase(listExamRequirements.rejected, (state, action) => {
        state.isLoadingExamRequirements = false;
        toast.error(extractApiError(action.payload, "Failed to load examination requirements"));
      });
  },
});

export default machineryComplianceSlice.reducer;
