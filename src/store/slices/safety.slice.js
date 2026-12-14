import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import safetyApi from "@store/api/safety.api";
import { extractApiError } from "@utils/error.handlers";
import { extractList } from "@utils/api.utils";
import { toast } from "sonner";

export const listHazards = createAsyncThunk(
  "safety/listHazards",
  async ({ append = false, ...params } = {}, { rejectWithValue }) => {
    try {
      const res = await safetyApi.listHazardsApi(params);
      return { data: res.data, append };
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const getHazardDetails = createAsyncThunk(
  "safety/getHazardDetails",
  async (id, { rejectWithValue }) => {
    try {
      const res = await safetyApi.getHazardApi(id);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const getHazardEvents = createAsyncThunk(
  "safety/getHazardEvents",
  async (id, { rejectWithValue }) => {
    try {
      const res = await safetyApi.getHazardEventsApi(id);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const assignHazard = createAsyncThunk(
  "safety/assignHazard",
  async ({ id, values }, { rejectWithValue }) => {
    try {
      const res = await safetyApi.assignHazardApi({ id, values });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const updateHazard = createAsyncThunk(
  "safety/updateHazard",
  async ({ id, values }, { rejectWithValue }) => {
    try {
      const res = await safetyApi.updateHazardApi({ id, values });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const verifyHazard = createAsyncThunk(
  "safety/verifyHazard",
  async ({ id, values }, { rejectWithValue }) => {
    try {
      const res = await safetyApi.verifyHazardApi({ id, values });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const reopenHazard = createAsyncThunk(
  "safety/reopenHazard",
  async ({ id, values }, { rejectWithValue }) => {
    try {
      const res = await safetyApi.reopenHazardApi({ id, values });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const listSafetyActions = createAsyncThunk(
  "safety/listSafetyActions",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await safetyApi.listSafetyActionsApi(params);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const createSafetyAction = createAsyncThunk(
  "safety/createSafetyAction",
  async (values, { rejectWithValue }) => {
    try {
      const res = await safetyApi.createSafetyActionApi(values);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const escalateSafetyAction = createAsyncThunk(
  "safety/escalateSafetyAction",
  async ({ id, values = {} }, { rejectWithValue }) => {
    try {
      const res = await safetyApi.escalateSafetyActionApi({ id, values });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

const initialState = {
  hazards: [],
  hazardsNextCursor: null,
  hazardDetails: null,
  hazardEvents: [],
  safetyActions: [],

  isListingHazards: false,
  isFetchingHazardDetails: false,
  isFetchingHazardEvents: false,
  isMutatingHazard: false,
  isListingActions: false,
  isMutatingAction: false,
};

const safetySlice = createSlice({
  name: "safety",
  initialState,
  reducers: {
    clearHazardDetails: (state) => {
      state.hazardDetails = null;
      state.hazardEvents = [];
      state.safetyActions = [];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(listHazards.pending, (state) => {
        state.isListingHazards = true;
      })
      .addCase(listHazards.fulfilled, (state, action) => {
        state.isListingHazards = false;
        const payload = action.payload?.data ?? action.payload;
        const append = Boolean(action.payload?.append);
        const list = extractList(payload, "hazards");
        if (append) {
          const seen = new Set(state.hazards.map((h) => h.id));
          state.hazards = [
            ...state.hazards,
            ...list.filter((h) => !seen.has(h.id)),
          ];
        } else {
          state.hazards = list;
        }
        state.hazardsNextCursor =
          payload?.nextCursor ?? payload?.data?.nextCursor ?? null;
      })
      .addCase(listHazards.rejected, (state, action) => {
        state.isListingHazards = false;
        toast.error(extractApiError(action.payload, "Failed to load hazards"));
      })

      .addCase(getHazardDetails.pending, (state) => {
        state.isFetchingHazardDetails = true;
      })
      .addCase(getHazardDetails.fulfilled, (state, action) => {
        state.isFetchingHazardDetails = false;
        state.hazardDetails = action.payload?.data || action.payload || null;
      })
      .addCase(getHazardDetails.rejected, (state, action) => {
        state.isFetchingHazardDetails = false;
        toast.error(
          extractApiError(action.payload, "Failed to load hazard details"),
        );
      })

      .addCase(getHazardEvents.pending, (state) => {
        state.isFetchingHazardEvents = true;
      })
      .addCase(getHazardEvents.fulfilled, (state, action) => {
        state.isFetchingHazardEvents = false;
        state.hazardEvents = extractList(action.payload, "events");
      })
      .addCase(getHazardEvents.rejected, (state, action) => {
        state.isFetchingHazardEvents = false;
        toast.error(
          extractApiError(action.payload, "Failed to load hazard timeline"),
        );
      })

      .addCase(assignHazard.pending, (state) => {
        state.isMutatingHazard = true;
      })
      .addCase(assignHazard.fulfilled, (state, action) => {
        state.isMutatingHazard = false;
        const updated = action.payload?.data || action.payload;
        if (updated?.id) state.hazardDetails = updated;
        toast.success("Responder assigned successfully.");
      })
      .addCase(assignHazard.rejected, (state, action) => {
        state.isMutatingHazard = false;
        toast.error(
          extractApiError(action.payload, "Failed to assign responder"),
        );
      })

      .addCase(updateHazard.pending, (state) => {
        state.isMutatingHazard = true;
      })
      .addCase(updateHazard.fulfilled, (state, action) => {
        state.isMutatingHazard = false;
        const updated = action.payload?.data || action.payload;
        if (updated?.id) state.hazardDetails = updated;
        toast.success("Hazard updated successfully.");
      })
      .addCase(updateHazard.rejected, (state, action) => {
        state.isMutatingHazard = false;
        toast.error(extractApiError(action.payload, "Failed to update hazard"));
      })

      .addCase(verifyHazard.pending, (state) => {
        state.isMutatingHazard = true;
      })
      .addCase(verifyHazard.fulfilled, (state, action) => {
        state.isMutatingHazard = false;
        const updated = action.payload?.data || action.payload;
        if (updated?.id) state.hazardDetails = updated;
        toast.success(
          updated?.status === "CLOSED"
            ? "Hazard verified and closed."
            : "Hazard returned for rework.",
        );
      })
      .addCase(verifyHazard.rejected, (state, action) => {
        state.isMutatingHazard = false;
        toast.error(
          extractApiError(action.payload, "Failed to verify hazard resolution"),
        );
      })

      .addCase(reopenHazard.pending, (state) => {
        state.isMutatingHazard = true;
      })
      .addCase(reopenHazard.fulfilled, (state, action) => {
        state.isMutatingHazard = false;
        const updated = action.payload?.data || action.payload;
        if (updated?.id) state.hazardDetails = updated;
        toast.success("Hazard reopened.");
      })
      .addCase(reopenHazard.rejected, (state, action) => {
        state.isMutatingHazard = false;
        toast.error(extractApiError(action.payload, "Failed to reopen hazard"));
      })

      .addCase(listSafetyActions.pending, (state) => {
        state.isListingActions = true;
      })
      .addCase(listSafetyActions.fulfilled, (state, action) => {
        state.isListingActions = false;
        state.safetyActions = extractList(action.payload, "actions");
      })
      .addCase(listSafetyActions.rejected, (state, action) => {
        state.isListingActions = false;
        toast.error(
          extractApiError(action.payload, "Failed to load CAPA actions"),
        );
      })

      .addCase(createSafetyAction.pending, (state) => {
        state.isMutatingAction = true;
      })
      .addCase(createSafetyAction.fulfilled, (state) => {
        state.isMutatingAction = false;
        toast.success("CAPA action created.");
      })
      .addCase(createSafetyAction.rejected, (state, action) => {
        state.isMutatingAction = false;
        toast.error(
          extractApiError(action.payload, "Failed to create CAPA action"),
        );
      })

      .addCase(escalateSafetyAction.pending, (state) => {
        state.isMutatingAction = true;
      })
      .addCase(escalateSafetyAction.fulfilled, (state) => {
        state.isMutatingAction = false;
        toast.success("CAPA action escalated.");
      })
      .addCase(escalateSafetyAction.rejected, (state, action) => {
        state.isMutatingAction = false;
        toast.error(
          extractApiError(action.payload, "Failed to escalate CAPA action"),
        );
      });
  },
});

export const { clearHazardDetails } = safetySlice.actions;

export default safetySlice.reducer;
