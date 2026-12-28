import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import machineryFuelApi from "@store/api/machineryFuel.api";
import { extractList } from "@utils/api.utils";
import { extractApiError } from "@utils/error.handlers";

export const fetchFuelStorages = createAsyncThunk(
  "machineryFuel/fetchStorages",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { append, ...query } = params;
      const res = await machineryFuelApi.listStoragesApi(query);
      return { data: res.data, append: Boolean(append) };
    } catch (err) {
      return rejectWithValue(extractApiError(err, "Failed to load fuel storages"));
    }
  }
);

export const fetchFuelAlerts = createAsyncThunk(
  "machineryFuel/fetchAlerts",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await machineryFuelApi.listAlertsApi(params);
      return res.data;
    } catch (err) {
      return rejectWithValue(extractApiError(err, "Failed to load fuel alerts"));
    }
  }
);

export const fetchFuelSettings = createAsyncThunk(
  "machineryFuel/fetchSettings",
  async (_, { rejectWithValue }) => {
    try {
      const res = await machineryFuelApi.getSettingsApi();
      return res.data;
    } catch (err) {
      return rejectWithValue(extractApiError(err, "Failed to load fuel settings"));
    }
  }
);

const initialState = {
  storages: [],
  storagesNextCursor: null,
  isLoadingStorages: false,
  storagesError: null,

  alerts: [],
  alertsNextCursor: null,
  isLoadingAlerts: false,
  alertsError: null,

  settings: null,
  isLoadingSettings: false,
  settingsError: null,
};

const machineryFuelSlice = createSlice({
  name: "machineryFuel",
  initialState,
  reducers: {
    resetFuelState: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchFuelStorages.pending, (state) => {
        state.isLoadingStorages = true;
        state.storagesError = null;
      })
      .addCase(fetchFuelStorages.fulfilled, (state, action) => {
        state.isLoadingStorages = false;
        const items = extractList(action.payload.data, "items");
        state.storages = action.payload.append ? [...state.storages, ...items] : items;
        state.storagesNextCursor = action.payload.data?.nextCursor ?? null;
      })
      .addCase(fetchFuelStorages.rejected, (state, action) => {
        state.isLoadingStorages = false;
        state.storagesError = action.payload || action.error?.message || "Failed to load storages";
      })

      .addCase(fetchFuelAlerts.pending, (state) => {
        state.isLoadingAlerts = true;
        state.alertsError = null;
      })
      .addCase(fetchFuelAlerts.fulfilled, (state, action) => {
        state.isLoadingAlerts = false;
        state.alerts = extractList(action.payload, "items");
        state.alertsNextCursor = action.payload?.nextCursor ?? null;
      })
      .addCase(fetchFuelAlerts.rejected, (state, action) => {
        state.isLoadingAlerts = false;
        state.alertsError = action.payload || action.error?.message || "Failed to load alerts";
      })

      .addCase(fetchFuelSettings.pending, (state) => {
        state.isLoadingSettings = true;
        state.settingsError = null;
      })
      .addCase(fetchFuelSettings.fulfilled, (state, action) => {
        state.isLoadingSettings = false;
        state.settings = action.payload?.settings ?? action.payload ?? null;
      })
      .addCase(fetchFuelSettings.rejected, (state, action) => {
        state.isLoadingSettings = false;
        state.settingsError = action.payload || action.error?.message || "Failed to load settings";
      });
  },
});

export const { resetFuelState } = machineryFuelSlice.actions;
export default machineryFuelSlice.reducer;
