import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import sequenceApi from "@store/api/sequence.api";
import { extractApiError } from "@utils/error.handlers";
import { extractList } from "@utils/api.utils";
import { toast } from "sonner";

export const listSequences = createAsyncThunk(
  "sequence/listSequences",
  async (_, { rejectWithValue }) => {
    try {
      const res = await sequenceApi.listSequencesApi();
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const updateSequence = createAsyncThunk(
  "sequence/updateSequence",
  async ({ entityKey, values }, { rejectWithValue }) => {
    try {
      const res = await sequenceApi.updateSequenceApi({ entityKey, values });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const previewSequence = createAsyncThunk(
  "sequence/previewSequence",
  async ({ entityKey, values = {} }, { rejectWithValue }) => {
    try {
      const res = await sequenceApi.previewSequenceApi({ entityKey, values });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

const initialState = {
  sequences: [],
  previewResult: null,
  isListingSequences: false,
  isUpdatingSequence: false,
  isPreviewingSequence: false,
};

const sequenceSlice = createSlice({
  name: "sequence",
  initialState,
  reducers: {
    clearSequencePreview: (state) => {
      state.previewResult = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(listSequences.pending, (state) => {
        state.isListingSequences = true;
      })
      .addCase(listSequences.fulfilled, (state, action) => {
        state.isListingSequences = false;
        state.sequences = extractList(action.payload, "sequences");
      })
      .addCase(listSequences.rejected, (state, action) => {
        state.isListingSequences = false;
        toast.error(
          extractApiError(action.payload, "Failed to load code sequences"),
        );
      })

      .addCase(updateSequence.pending, (state) => {
        state.isUpdatingSequence = true;
      })
      .addCase(updateSequence.fulfilled, (state, action) => {
        state.isUpdatingSequence = false;
        const updated = action.payload?.data || action.payload;
        if (updated?.entityKey) {
          state.sequences = state.sequences.map((item) =>
            item.entityKey === updated.entityKey
              ? { ...item, ...updated }
              : item,
          );
        }
        toast.success("Sequence updated successfully.");
      })
      .addCase(updateSequence.rejected, (state, action) => {
        state.isUpdatingSequence = false;
        toast.error(
          extractApiError(action.payload, "Failed to update sequence"),
        );
      })

      .addCase(previewSequence.pending, (state) => {
        state.isPreviewingSequence = true;
      })
      .addCase(previewSequence.fulfilled, (state, action) => {
        state.isPreviewingSequence = false;
        state.previewResult = action.payload?.data || action.payload || null;
      })
      .addCase(previewSequence.rejected, (state, action) => {
        state.isPreviewingSequence = false;
        toast.error(
          extractApiError(action.payload, "Failed to preview sequence"),
        );
      });
  },
});

export const { clearSequencePreview } = sequenceSlice.actions;

export default sequenceSlice.reducer;
