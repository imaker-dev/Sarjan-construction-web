import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import tvtApi from "@store/api/tvt.api";
import { extractApiError } from "@utils/error.handlers";
import { extractList } from "@utils/api.utils";
import { toast } from "sonner";

// --------------------------------------------------
// ASYNC THUNKS
// --------------------------------------------------

export const listTvtSchedules = createAsyncThunk(
  "tvt/listSchedules",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await tvtApi.listSchedulesApi(params);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const createTvtSchedule = createAsyncThunk(
  "tvt/createSchedule",
  async (values, { rejectWithValue }) => {
    try {
      const res = await tvtApi.createScheduleApi(values);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const updateTvtSchedule = createAsyncThunk(
  "tvt/updateSchedule",
  async ({ id, values }, { rejectWithValue }) => {
    try {
      const res = await tvtApi.updateScheduleApi({ id, values });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const listTvtSessions = createAsyncThunk(
  "tvt/listSessions",
  async ({ append = false, ...params } = {}, { rejectWithValue }) => {
    try {
      const res = await tvtApi.listSessionsApi(params);
      return { data: res.data, append };
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const getTvtSessionDetails = createAsyncThunk(
  "tvt/getSessionDetails",
  async (id, { rejectWithValue }) => {
    try {
      const res = await tvtApi.getSessionApi(id);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const createTvtScheduledSession = createAsyncThunk(
  "tvt/createSession",
  async (values, { rejectWithValue }) => {
    try {
      const res = await tvtApi.createSessionApi(values);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const updateTvtScheduledSession = createAsyncThunk(
  "tvt/updateSession",
  async ({ id, values }, { rejectWithValue }) => {
    try {
      const res = await tvtApi.updateSessionApi({ id, values });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const cancelTvtScheduledSession = createAsyncThunk(
  "tvt/cancelSession",
  async ({ id, values }, { rejectWithValue }) => {
    try {
      const res = await tvtApi.cancelSessionApi({ id, values });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const startTvtScheduledSession = createAsyncThunk(
  "tvt/startSession",
  async ({ id, values }, { rejectWithValue }) => {
    try {
      const res = await tvtApi.startSessionApi({ id, values });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const closeTvtScheduledSession = createAsyncThunk(
  "tvt/closeSession",
  async ({ id, values }, { rejectWithValue }) => {
    try {
      const res = await tvtApi.closeSessionApi({ id, values });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const getTvtSessionRoster = createAsyncThunk(
  "tvt/getRoster",
  async ({ id, append = false, ...params }, { rejectWithValue }) => {
    try {
      const res = await tvtApi.getRosterApi(id, params);
      return { data: res.data, append };
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const markTvtManualAttendance = createAsyncThunk(
  "tvt/markManualAttendance",
  async ({ id, values }, { rejectWithValue }) => {
    try {
      const res = await tvtApi.markManualAttendanceApi({ id, values });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const markTvtQrAttendance = createAsyncThunk(
  "tvt/markQrAttendance",
  async ({ id, values }, { rejectWithValue }) => {
    try {
      const res = await tvtApi.markQrAttendanceApi({ id, values });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const listTvtCorrections = createAsyncThunk(
  "tvt/listCorrections",
  async (id, { rejectWithValue }) => {
    try {
      const res = await tvtApi.listCorrectionsApi(id);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const createTvtCorrection = createAsyncThunk(
  "tvt/createCorrection",
  async ({ id, values }, { rejectWithValue }) => {
    try {
      const res = await tvtApi.createCorrectionApi({ id, values });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const listTvtSessionReminders = createAsyncThunk(
  "tvt/listSessionReminders",
  async (id, { rejectWithValue }) => {
    try {
      const res = await tvtApi.listSessionRemindersApi(id);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const exportTvtSession = createAsyncThunk(
  "tvt/exportSession",
  async ({ id, params = {} }, { rejectWithValue }) => {
    try {
      const res = await tvtApi.exportSessionApi({ id, params });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

// --------------------------------------------------
// INITIAL STATE
// --------------------------------------------------

const initialState = {
  schedules: [],
  sessions: [],
  sessionsNextCursor: null,
  sessionDetails: null,
  roster: [],
  rosterNextCursor: null,
  corrections: [],
  sessionReminders: [],
  lastQrResult: null,

  isListingSchedules: false,
  isSavingSchedule: false,
  isListingSessions: false,
  isFetchingSessionDetails: false,
  isSavingSession: false,
  isTransitioningSession: false,
  isFetchingRoster: false,
  isMarkingAttendance: false,
  isFetchingCorrections: false,
  isSavingCorrection: false,
  isFetchingReminders: false,
  isExportingSession: false,
};

// --------------------------------------------------
// SLICE
// --------------------------------------------------

const tvtSlice = createSlice({
  name: "tvt",
  initialState,
  reducers: {
    clearTvtSessionDetails: (state) => {
      state.sessionDetails = null;
      state.roster = [];
      state.rosterNextCursor = null;
      state.corrections = [];
      state.sessionReminders = [];
      state.lastQrResult = null;
    },
    clearTvtQrResult: (state) => {
      state.lastQrResult = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Schedules
      .addCase(listTvtSchedules.pending, (state) => {
        state.isListingSchedules = true;
      })
      .addCase(listTvtSchedules.fulfilled, (state, action) => {
        state.isListingSchedules = false;
        state.schedules = extractList(action.payload, "schedules");
      })
      .addCase(listTvtSchedules.rejected, (state, action) => {
        state.isListingSchedules = false;
        toast.error(
          extractApiError(action.payload, "Failed to load TVT schedules"),
        );
      })

      .addCase(createTvtSchedule.pending, (state) => {
        state.isSavingSchedule = true;
      })
      .addCase(createTvtSchedule.fulfilled, (state) => {
        state.isSavingSchedule = false;
        toast.success("Recurring TVT schedule created.");
      })
      .addCase(createTvtSchedule.rejected, (state, action) => {
        state.isSavingSchedule = false;
        toast.error(
          extractApiError(action.payload, "Failed to create TVT schedule"),
        );
      })

      .addCase(updateTvtSchedule.pending, (state) => {
        state.isSavingSchedule = true;
      })
      .addCase(updateTvtSchedule.fulfilled, (state) => {
        state.isSavingSchedule = false;
        toast.success("TVT schedule updated.");
      })
      .addCase(updateTvtSchedule.rejected, (state, action) => {
        state.isSavingSchedule = false;
        toast.error(
          extractApiError(action.payload, "Failed to update TVT schedule"),
        );
      })

      // Sessions
      .addCase(listTvtSessions.pending, (state) => {
        state.isListingSessions = true;
      })
      .addCase(listTvtSessions.fulfilled, (state, action) => {
        state.isListingSessions = false;
        const payload = action.payload?.data ?? action.payload;
        const append = Boolean(action.payload?.append);
        const list = extractList(payload, "sessions");
        if (append) {
          const seen = new Set(state.sessions.map((s) => s.id));
          state.sessions = [
            ...state.sessions,
            ...list.filter((s) => !seen.has(s.id)),
          ];
        } else {
          state.sessions = list;
        }
        state.sessionsNextCursor =
          payload?.nextCursor ?? payload?.data?.nextCursor ?? null;
      })
      .addCase(listTvtSessions.rejected, (state, action) => {
        state.isListingSessions = false;
        toast.error(
          extractApiError(action.payload, "Failed to load TVT sessions"),
        );
      })

      .addCase(getTvtSessionDetails.pending, (state) => {
        state.isFetchingSessionDetails = true;
      })
      .addCase(getTvtSessionDetails.fulfilled, (state, action) => {
        state.isFetchingSessionDetails = false;
        state.sessionDetails = action.payload?.data || action.payload || null;
      })
      .addCase(getTvtSessionDetails.rejected, (state, action) => {
        state.isFetchingSessionDetails = false;
        toast.error(
          extractApiError(action.payload, "Failed to load TVT session details"),
        );
      })

      .addCase(createTvtScheduledSession.pending, (state) => {
        state.isSavingSession = true;
      })
      .addCase(createTvtScheduledSession.fulfilled, (state) => {
        state.isSavingSession = false;
        toast.success("TVT session scheduled.");
      })
      .addCase(createTvtScheduledSession.rejected, (state, action) => {
        state.isSavingSession = false;
        toast.error(
          extractApiError(action.payload, "Failed to schedule TVT session"),
        );
      })

      .addCase(updateTvtScheduledSession.pending, (state) => {
        state.isSavingSession = true;
      })
      .addCase(updateTvtScheduledSession.fulfilled, (state) => {
        state.isSavingSession = false;
        toast.success("TVT session updated.");
      })
      .addCase(updateTvtScheduledSession.rejected, (state, action) => {
        state.isSavingSession = false;
        toast.error(
          extractApiError(action.payload, "Failed to update TVT session"),
        );
      })

      .addCase(cancelTvtScheduledSession.pending, (state) => {
        state.isTransitioningSession = true;
      })
      .addCase(cancelTvtScheduledSession.fulfilled, (state) => {
        state.isTransitioningSession = false;
        toast.success("TVT session cancelled.");
      })
      .addCase(cancelTvtScheduledSession.rejected, (state, action) => {
        state.isTransitioningSession = false;
        toast.error(
          extractApiError(action.payload, "Failed to cancel TVT session"),
        );
      })

      .addCase(startTvtScheduledSession.pending, (state) => {
        state.isTransitioningSession = true;
      })
      .addCase(startTvtScheduledSession.fulfilled, (state) => {
        state.isTransitioningSession = false;
        toast.success("TVT session started (OPEN).");
      })
      .addCase(startTvtScheduledSession.rejected, (state, action) => {
        state.isTransitioningSession = false;
        toast.error(
          extractApiError(action.payload, "Failed to start TVT session"),
        );
      })

      .addCase(closeTvtScheduledSession.pending, (state) => {
        state.isTransitioningSession = true;
      })
      .addCase(closeTvtScheduledSession.fulfilled, (state) => {
        state.isTransitioningSession = false;
        toast.success("TVT session closed.");
      })
      .addCase(closeTvtScheduledSession.rejected, (state, action) => {
        state.isTransitioningSession = false;
        toast.error(
          extractApiError(action.payload, "Failed to close TVT session"),
        );
      })

      // Roster & Attendance
      .addCase(getTvtSessionRoster.pending, (state) => {
        state.isFetchingRoster = true;
      })
      .addCase(getTvtSessionRoster.fulfilled, (state, action) => {
        state.isFetchingRoster = false;
        const payload = action.payload?.data ?? action.payload;
        const append = Boolean(action.payload?.append);
        const list = extractList(payload, "items");
        if (append) {
          const seen = new Set(state.roster.map((r) => r.id));
          state.roster = [
            ...state.roster,
            ...list.filter((r) => !seen.has(r.id)),
          ];
        } else {
          state.roster = list;
        }
        state.rosterNextCursor =
          payload?.nextCursor ?? payload?.data?.nextCursor ?? null;
      })
      .addCase(getTvtSessionRoster.rejected, (state, action) => {
        state.isFetchingRoster = false;
        toast.error(
          extractApiError(action.payload, "Failed to load session roster"),
        );
      })

      .addCase(markTvtManualAttendance.pending, (state) => {
        state.isMarkingAttendance = true;
      })
      .addCase(markTvtManualAttendance.fulfilled, (state, action) => {
        state.isMarkingAttendance = false;
        const results = action.payload?.results || action.payload?.data?.results;
        const count = Array.isArray(results) ? results.length : 1;
        toast.success(`Marked ${count} worker(s) PRESENT.`);
      })
      .addCase(markTvtManualAttendance.rejected, (state, action) => {
        state.isMarkingAttendance = false;
        toast.error(
          extractApiError(action.payload, "Failed to mark manual attendance"),
        );
      })

      .addCase(markTvtQrAttendance.pending, (state) => {
        state.isMarkingAttendance = true;
      })
      .addCase(markTvtQrAttendance.fulfilled, (state, action) => {
        state.isMarkingAttendance = false;
        const res = action.payload?.data || action.payload || null;
        state.lastQrResult = res;
        if (res?.outcome === "ALREADY_MARKED") {
          toast.info(`${res.displayName || "Worker"} is already marked present.`);
        } else {
          toast.success(`${res?.displayName || "Worker"} marked PRESENT.`);
        }
      })
      .addCase(markTvtQrAttendance.rejected, (state, action) => {
        state.isMarkingAttendance = false;
        state.lastQrResult = null;
        toast.error(
          extractApiError(
            action.payload,
            "QR scan failed — card not found, revoked, or outside site scope",
          ),
        );
      })

      // Corrections & Reminders
      .addCase(listTvtCorrections.pending, (state) => {
        state.isFetchingCorrections = true;
      })
      .addCase(listTvtCorrections.fulfilled, (state, action) => {
        state.isFetchingCorrections = false;
        state.corrections = extractList(action.payload, "corrections");
      })
      .addCase(listTvtCorrections.rejected, (state, action) => {
        state.isFetchingCorrections = false;
        toast.error(
          extractApiError(action.payload, "Failed to load corrections"),
        );
      })

      .addCase(createTvtCorrection.pending, (state) => {
        state.isSavingCorrection = true;
      })
      .addCase(createTvtCorrection.fulfilled, (state) => {
        state.isSavingCorrection = false;
        toast.success("Attendance correction recorded.");
      })
      .addCase(createTvtCorrection.rejected, (state, action) => {
        state.isSavingCorrection = false;
        toast.error(
          extractApiError(action.payload, "Failed to record correction"),
        );
      })

      .addCase(listTvtSessionReminders.pending, (state) => {
        state.isFetchingReminders = true;
      })
      .addCase(listTvtSessionReminders.fulfilled, (state, action) => {
        state.isFetchingReminders = false;
        state.sessionReminders = extractList(action.payload, "reminders");
      })
      .addCase(listTvtSessionReminders.rejected, (state, action) => {
        state.isFetchingReminders = false;
        toast.error(
          extractApiError(action.payload, "Failed to load reminder dispatches"),
        );
      })

      .addCase(exportTvtSession.pending, (state) => {
        state.isExportingSession = true;
      })
      .addCase(exportTvtSession.fulfilled, (state) => {
        state.isExportingSession = false;
      })
      .addCase(exportTvtSession.rejected, (state, action) => {
        state.isExportingSession = false;
        toast.error(
          extractApiError(action.payload, "Failed to export TVT session"),
        );
      });
  },
});

export const { clearTvtSessionDetails, clearTvtQrResult } = tvtSlice.actions;

export default tvtSlice.reducer;
