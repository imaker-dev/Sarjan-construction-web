import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import machineryInspectionApi from "@store/api/machineryInspection.api";
import { extractApiError } from "@utils/error.handlers";
import { extractList } from "@utils/api.utils";
import { toast } from "sonner";

export const listInspectionPlans = createAsyncThunk(
  "machineryInspection/listPlans",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await machineryInspectionApi.listPlansApi(params);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const listInspectionTasks = createAsyncThunk(
  "machineryInspection/listTasks",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await machineryInspectionApi.listTasksApi(params);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const listDepartmentInboxTasks = createAsyncThunk(
  "machineryInspection/listInbox",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await machineryInspectionApi.listDepartmentInboxApi(params);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const listMyInspectionTasks = createAsyncThunk(
  "machineryInspection/listMyTasks",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await machineryInspectionApi.listMyTasksApi(params);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

const machineryInspectionSlice = createSlice({
  name: "machineryInspection",
  initialState: {
    plans: [],
    isLoadingPlans: false,
    tasks: [],
    isLoadingTasks: false,
    inboxTasks: [],
    isLoadingInbox: false,
    myTasks: [],
    isLoadingMyTasks: false,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(listInspectionPlans.pending, (state) => {
        state.isLoadingPlans = true;
      })
      .addCase(listInspectionPlans.fulfilled, (state, action) => {
        state.isLoadingPlans = false;
        state.plans = extractList(action.payload, "plans");
      })
      .addCase(listInspectionPlans.rejected, (state, action) => {
        state.isLoadingPlans = false;
        toast.error(extractApiError(action.payload, "Failed to load inspection plans"));
      })

      .addCase(listInspectionTasks.pending, (state) => {
        state.isLoadingTasks = true;
      })
      .addCase(listInspectionTasks.fulfilled, (state, action) => {
        state.isLoadingTasks = false;
        state.tasks = extractList(action.payload, "tasks");
      })
      .addCase(listInspectionTasks.rejected, (state, action) => {
        state.isLoadingTasks = false;
        toast.error(extractApiError(action.payload, "Failed to load inspection tasks"));
      })

      .addCase(listDepartmentInboxTasks.pending, (state) => {
        state.isLoadingInbox = true;
      })
      .addCase(listDepartmentInboxTasks.fulfilled, (state, action) => {
        state.isLoadingInbox = false;
        state.inboxTasks = extractList(action.payload, "tasks");
      })
      .addCase(listDepartmentInboxTasks.rejected, (state) => {
        state.isLoadingInbox = false;
      })

      .addCase(listMyInspectionTasks.pending, (state) => {
        state.isLoadingMyTasks = true;
      })
      .addCase(listMyInspectionTasks.fulfilled, (state, action) => {
        state.isLoadingMyTasks = false;
        state.myTasks = extractList(action.payload, "tasks");
      })
      .addCase(listMyInspectionTasks.rejected, (state) => {
        state.isLoadingMyTasks = false;
      });
  },
});

export default machineryInspectionSlice.reducer;
