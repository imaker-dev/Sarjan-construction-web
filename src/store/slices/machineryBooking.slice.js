import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import machineryBookingApi from "@store/api/machineryBooking.api";
import { extractApiError } from "@utils/error.handlers";
import { extractList } from "@utils/api.utils";
import { toast } from "sonner";

export const listFleetAvailability = createAsyncThunk(
  "machineryBooking/listAvailability",
  async ({ append = false, ...params } = {}, { rejectWithValue }) => {
    try {
      const res = await machineryBookingApi.listAvailabilityApi(params);
      return { data: res.data, append };
    } catch (err) {
      return rejectWithValue(err);
    }
  }
);

export const listMyMachineRequests = createAsyncThunk(
  "machineryBooking/listMyRequests",
  async ({ append = false, ...params } = {}, { rejectWithValue }) => {
    try {
      const res = await machineryBookingApi.listMyRequestsApi(params);
      return { data: res.data, append };
    } catch (err) {
      return rejectWithValue(err);
    }
  }
);

export const listDepartmentMachineRequests = createAsyncThunk(
  "machineryBooking/listDepartmentRequests",
  async ({ append = false, ...params } = {}, { rejectWithValue }) => {
    try {
      const res = await machineryBookingApi.listDepartmentRequestsApi(params);
      return { data: res.data, append };
    } catch (err) {
      return rejectWithValue(err);
    }
  }
);

export const listInboxMachineRequests = createAsyncThunk(
  "machineryBooking/listInboxRequests",
  async ({ append = false, ...params } = {}, { rejectWithValue }) => {
    try {
      const res = await machineryBookingApi.listInboxRequestsApi(params);
      return { data: res.data, append };
    } catch (err) {
      return rejectWithValue(err);
    }
  }
);

export const listMachineAllocations = createAsyncThunk(
  "machineryBooking/listAllocations",
  async ({ append = false, ...params } = {}, { rejectWithValue }) => {
    try {
      const res = await machineryBookingApi.listAllocationsApi(params);
      return { data: res.data, append };
    } catch (err) {
      return rejectWithValue(err);
    }
  }
);

const initialState = {
  availability: [],
  availabilityNextCursor: null,
  isLoadingAvailability: false,

  myRequests: [],
  myRequestsNextCursor: null,
  isLoadingMyRequests: false,

  departmentRequests: [],
  departmentRequestsNextCursor: null,
  isLoadingDepartmentRequests: false,

  inboxRequests: [],
  inboxRequestsNextCursor: null,
  isLoadingInboxRequests: false,

  allocations: [],
  allocationsNextCursor: null,
  isLoadingAllocations: false,
};

const machineryBookingSlice = createSlice({
  name: "machineryBooking",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(listFleetAvailability.pending, (state) => {
        state.isLoadingAvailability = true;
      })
      .addCase(listFleetAvailability.fulfilled, (state, action) => {
        state.isLoadingAvailability = false;
        const items = extractList(action.payload.data, "items");
        state.availability = action.payload.append
          ? [...state.availability, ...items]
          : items;
        state.availabilityNextCursor = action.payload.data?.nextCursor ?? null;
      })
      .addCase(listFleetAvailability.rejected, (state, action) => {
        state.isLoadingAvailability = false;
        toast.error(extractApiError(action.payload, "Failed to load fleet availability"));
      })

      .addCase(listMyMachineRequests.pending, (state) => {
        state.isLoadingMyRequests = true;
      })
      .addCase(listMyMachineRequests.fulfilled, (state, action) => {
        state.isLoadingMyRequests = false;
        const items = extractList(action.payload.data, "items");
        state.myRequests = action.payload.append
          ? [...state.myRequests, ...items]
          : items;
        state.myRequestsNextCursor = action.payload.data?.nextCursor ?? null;
      })
      .addCase(listMyMachineRequests.rejected, (state, action) => {
        state.isLoadingMyRequests = false;
        toast.error(extractApiError(action.payload, "Failed to load your machine requests"));
      })

      .addCase(listDepartmentMachineRequests.pending, (state) => {
        state.isLoadingDepartmentRequests = true;
      })
      .addCase(listDepartmentMachineRequests.fulfilled, (state, action) => {
        state.isLoadingDepartmentRequests = false;
        const items = extractList(action.payload.data, "items");
        state.departmentRequests = action.payload.append
          ? [...state.departmentRequests, ...items]
          : items;
        state.departmentRequestsNextCursor = action.payload.data?.nextCursor ?? null;
      })
      .addCase(listDepartmentMachineRequests.rejected, (state, action) => {
        state.isLoadingDepartmentRequests = false;
        toast.error(extractApiError(action.payload, "Failed to load department requests"));
      })

      .addCase(listInboxMachineRequests.pending, (state) => {
        state.isLoadingInboxRequests = true;
      })
      .addCase(listInboxMachineRequests.fulfilled, (state, action) => {
        state.isLoadingInboxRequests = false;
        const items = extractList(action.payload.data, "items");
        state.inboxRequests = action.payload.append
          ? [...state.inboxRequests, ...items]
          : items;
        state.inboxRequestsNextCursor = action.payload.data?.nextCursor ?? null;
      })
      .addCase(listInboxMachineRequests.rejected, (state, action) => {
        state.isLoadingInboxRequests = false;
        toast.error(extractApiError(action.payload, "Failed to load machinery inbox"));
      })

      .addCase(listMachineAllocations.pending, (state) => {
        state.isLoadingAllocations = true;
      })
      .addCase(listMachineAllocations.fulfilled, (state, action) => {
        state.isLoadingAllocations = false;
        const items = extractList(action.payload.data, "items");
        state.allocations = action.payload.append
          ? [...state.allocations, ...items]
          : items;
        state.allocationsNextCursor = action.payload.data?.nextCursor ?? null;
      })
      .addCase(listMachineAllocations.rejected, (state, action) => {
        state.isLoadingAllocations = false;
        toast.error(extractApiError(action.payload, "Failed to load allocations"));
      });
  },
});

export default machineryBookingSlice.reducer;
