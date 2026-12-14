import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import labourApi from "@store/api/labour.api";
import { extractApiError } from "@utils/error.handlers";
import { extractList } from "@utils/api.utils";
import { toast } from "sonner";

// --------------------------------------------------
// ASYNC THUNKS
// --------------------------------------------------

export const listLabourContractors = createAsyncThunk(
  "labour/listContractors",
  async ({ append = false, ...params } = {}, { rejectWithValue }) => {
    try {
      const res = await labourApi.listContractorsApi(params);
      return { data: res.data, append };
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const getLabourContractorDetails = createAsyncThunk(
  "labour/getContractorDetails",
  async (id, { rejectWithValue }) => {
    try {
      const res = await labourApi.getContractorApi(id);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const createLabourContractor = createAsyncThunk(
  "labour/createContractor",
  async (values, { rejectWithValue }) => {
    try {
      const res = await labourApi.createContractorApi(values);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const updateLabourContractor = createAsyncThunk(
  "labour/updateContractor",
  async ({ id, values }, { rejectWithValue }) => {
    try {
      const res = await labourApi.updateContractorApi({ id, values });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const lookupLabour = createAsyncThunk(
  "labour/lookup",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await labourApi.lookupLabourApi(params);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const listLabours = createAsyncThunk(
  "labour/listLabours",
  async ({ append = false, ...params } = {}, { rejectWithValue }) => {
    try {
      const res = await labourApi.listLaboursApi(params);
      return { data: res.data, append };
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const getLabourDetails = createAsyncThunk(
  "labour/getDetails",
  async (id, { rejectWithValue }) => {
    try {
      const res = await labourApi.getLabourApi(id);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const registerLabour = createAsyncThunk(
  "labour/register",
  async (values, { rejectWithValue }) => {
    try {
      const res = await labourApi.registerLabourApi(values);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const updateLabourProfile = createAsyncThunk(
  "labour/updateProfile",
  async ({ id, values }, { rejectWithValue }) => {
    try {
      const res = await labourApi.updateLabourApi({ id, values });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const listLabourEngagements = createAsyncThunk(
  "labour/listEngagements",
  async ({ id, params = {} }, { rejectWithValue }) => {
    try {
      const res = await labourApi.listEngagementsApi(id, params);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const createLabourEngagement = createAsyncThunk(
  "labour/createEngagement",
  async ({ id, values }, { rejectWithValue }) => {
    try {
      const res = await labourApi.createEngagementApi({ id, values });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const endLabourEngagement = createAsyncThunk(
  "labour/endEngagement",
  async ({ id, engagementId, values }, { rejectWithValue }) => {
    try {
      const res = await labourApi.endEngagementApi({ id, engagementId, values });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const getLabourCardState = createAsyncThunk(
  "labour/getCardState",
  async (id, { rejectWithValue }) => {
    try {
      const res = await labourApi.getCardStateApi(id);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const reissueLabourCard = createAsyncThunk(
  "labour/reissueCard",
  async ({ id, values = {} }, { rejectWithValue }) => {
    try {
      const res = await labourApi.reissueCardApi({ id, values });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const revokeLabourCard = createAsyncThunk(
  "labour/revokeCard",
  async ({ id, values }, { rejectWithValue }) => {
    try {
      const res = await labourApi.revokeCardApi({ id, values });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const scanLabourQr = createAsyncThunk(
  "labour/scanQr",
  async (values, { rejectWithValue }) => {
    try {
      const res = await labourApi.scanLabourQrApi(values);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const sendLabourOnboardingReminder = createAsyncThunk(
  "labour/sendLabourOnboardingReminder",
  async ({ id, values = {} }, { rejectWithValue }) => {
    try {
      const res = await labourApi.sendLabourOnboardingReminderApi({ id, values });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const sendContractorOnboardingReminder = createAsyncThunk(
  "labour/sendContractorOnboardingReminder",
  async ({ id, values = {} }, { rejectWithValue }) => {
    try {
      const res = await labourApi.sendContractorOnboardingReminderApi({
        id,
        values,
      });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const listLabourDocuments = createAsyncThunk(
  "labour/listLabourDocuments",
  async (id, { rejectWithValue }) => {
    try {
      const res = await labourApi.listLabourDocumentsApi(id);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const uploadLabourDocument = createAsyncThunk(
  "labour/uploadLabourDocument",
  async ({ id, formData }, { rejectWithValue }) => {
    try {
      const res = await labourApi.uploadLabourDocumentApi({ id, formData });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const downloadLabourDocument = createAsyncThunk(
  "labour/downloadLabourDocument",
  async ({ id, docId }, { rejectWithValue }) => {
    try {
      const res = await labourApi.downloadLabourDocumentApi({ id, docId });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const listContractorDocuments = createAsyncThunk(
  "labour/listContractorDocuments",
  async (id, { rejectWithValue }) => {
    try {
      const res = await labourApi.listContractorDocumentsApi(id);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const uploadContractorDocument = createAsyncThunk(
  "labour/uploadContractorDocument",
  async ({ id, formData }, { rejectWithValue }) => {
    try {
      const res = await labourApi.uploadContractorDocumentApi({ id, formData });
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const downloadContractorDocument = createAsyncThunk(
  "labour/downloadContractorDocument",
  async ({ id, docId }, { rejectWithValue }) => {
    try {
      const res = await labourApi.downloadContractorDocumentApi({ id, docId });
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
  contractors: [],
  contractorsNextCursor: null,
  contractorDetails: null,
  labours: [],
  laboursNextCursor: null,
  lookupCandidates: [],
  labourDetails: null,
  engagements: [],
  cardState: null,
  scanResult: null,
  labourDocuments: { items: [], history: [] },
  contractorDocuments: { items: [], history: [] },

  isListingContractors: false,
  isFetchingContractorDetails: false,
  isCreatingContractor: false,
  isUpdatingContractor: false,
  isLookingUpLabour: false,
  isListingLabours: false,
  isFetchingLabourDetails: false,
  isRegisteringLabour: false,
  isUpdatingLabour: false,
  isListingEngagements: false,
  isCreatingEngagement: false,
  isEndingEngagement: false,
  isFetchingCardState: false,
  isReissuingCard: false,
  isRevokingCard: false,
  isScanningQr: false,
  isSendingOnboardingReminder: false,
  isListingLabourDocuments: false,
  isUploadingLabourDocument: false,
  isListingContractorDocuments: false,
  isUploadingContractorDocument: false,
};

// --------------------------------------------------
// SLICE
// --------------------------------------------------

const labourSlice = createSlice({
  name: "labour",
  initialState,
  reducers: {
    clearLookupCandidates: (state) => {
      state.lookupCandidates = [];
    },
    clearScanResult: (state) => {
      state.scanResult = null;
    },
    clearLabourDetails: (state) => {
      state.labourDetails = null;
      state.engagements = [];
      state.cardState = null;
      state.labourDocuments = { items: [], history: [] };
    },
    clearContractorDetails: (state) => {
      state.contractorDetails = null;
      state.contractorDocuments = { items: [], history: [] };
    },
  },
  extraReducers: (builder) => {
    builder
      // Contractors
      .addCase(listLabourContractors.pending, (state) => {
        state.isListingContractors = true;
      })
      .addCase(listLabourContractors.fulfilled, (state, action) => {
        state.isListingContractors = false;
        const payload = action.payload?.data ?? action.payload;
        const append = Boolean(action.payload?.append);
        const list = extractList(payload, "contractors");
        if (append) {
          const seen = new Set(state.contractors.map((c) => c.id));
          state.contractors = [
            ...state.contractors,
            ...list.filter((c) => !seen.has(c.id)),
          ];
        } else {
          state.contractors = list;
        }
        state.contractorsNextCursor =
          payload?.nextCursor ?? payload?.data?.nextCursor ?? null;
      })
      .addCase(listLabourContractors.rejected, (state, action) => {
        state.isListingContractors = false;
        toast.error(extractApiError(action.payload, "Failed to load contractors"));
      })

      .addCase(getLabourContractorDetails.pending, (state) => {
        state.isFetchingContractorDetails = true;
      })
      .addCase(getLabourContractorDetails.fulfilled, (state, action) => {
        state.isFetchingContractorDetails = false;
        state.contractorDetails = action.payload?.data || action.payload || null;
      })
      .addCase(getLabourContractorDetails.rejected, (state, action) => {
        state.isFetchingContractorDetails = false;
        toast.error(
          extractApiError(action.payload, "Failed to load contractor details"),
        );
      })

      .addCase(createLabourContractor.pending, (state) => {
        state.isCreatingContractor = true;
      })
      .addCase(createLabourContractor.fulfilled, (state) => {
        state.isCreatingContractor = false;
        toast.success("Contractor created successfully.");
      })
      .addCase(createLabourContractor.rejected, (state, action) => {
        state.isCreatingContractor = false;
        toast.error(extractApiError(action.payload, "Failed to create contractor"));
      })

      .addCase(updateLabourContractor.pending, (state) => {
        state.isUpdatingContractor = true;
      })
      .addCase(updateLabourContractor.fulfilled, (state) => {
        state.isUpdatingContractor = false;
        toast.success("Contractor updated successfully.");
      })
      .addCase(updateLabourContractor.rejected, (state, action) => {
        state.isUpdatingContractor = false;
        toast.error(extractApiError(action.payload, "Failed to update contractor"));
      })

      // Lookup
      .addCase(lookupLabour.pending, (state) => {
        state.isLookingUpLabour = true;
      })
      .addCase(lookupLabour.fulfilled, (state, action) => {
        state.isLookingUpLabour = false;
        state.lookupCandidates = extractList(action.payload, "candidates");
      })
      .addCase(lookupLabour.rejected, (state, action) => {
        state.isLookingUpLabour = false;
        toast.error(extractApiError(action.payload, "Lookup failed"));
      })

      // List & Details
      .addCase(listLabours.pending, (state) => {
        state.isListingLabours = true;
      })
      .addCase(listLabours.fulfilled, (state, action) => {
        state.isListingLabours = false;
        const payload = action.payload?.data ?? action.payload;
        const append = Boolean(action.payload?.append);
        const list = extractList(payload, "labours");
        if (append) {
          const seen = new Set(state.labours.map((w) => w.id || w.employeeId));
          state.labours = [
            ...state.labours,
            ...list.filter((w) => !seen.has(w.id || w.employeeId)),
          ];
        } else {
          state.labours = list;
        }
        state.laboursNextCursor =
          payload?.nextCursor ?? payload?.data?.nextCursor ?? null;
      })
      .addCase(listLabours.rejected, (state, action) => {
        state.isListingLabours = false;
        toast.error(extractApiError(action.payload, "Failed to load labour directory"));
      })

      .addCase(getLabourDetails.pending, (state) => {
        state.isFetchingLabourDetails = true;
      })
      .addCase(getLabourDetails.fulfilled, (state, action) => {
        state.isFetchingLabourDetails = false;
        state.labourDetails = action.payload?.data || action.payload || null;
      })
      .addCase(getLabourDetails.rejected, (state, action) => {
        state.isFetchingLabourDetails = false;
        toast.error(extractApiError(action.payload, "Failed to load worker details"));
      })

      // Register & Update
      .addCase(registerLabour.pending, (state) => {
        state.isRegisteringLabour = true;
      })
      .addCase(registerLabour.fulfilled, (state) => {
        state.isRegisteringLabour = false;
        toast.success("Worker registered and Labour ID card issued.");
      })
      .addCase(registerLabour.rejected, (state, action) => {
        state.isRegisteringLabour = false;
        toast.error(extractApiError(action.payload, "Failed to register worker"));
      })

      .addCase(updateLabourProfile.pending, (state) => {
        state.isUpdatingLabour = true;
      })
      .addCase(updateLabourProfile.fulfilled, (state) => {
        state.isUpdatingLabour = false;
        toast.success("Worker profile updated.");
      })
      .addCase(updateLabourProfile.rejected, (state, action) => {
        state.isUpdatingLabour = false;
        toast.error(extractApiError(action.payload, "Failed to update worker profile"));
      })

      // Engagements
      .addCase(listLabourEngagements.pending, (state) => {
        state.isListingEngagements = true;
      })
      .addCase(listLabourEngagements.fulfilled, (state, action) => {
        state.isListingEngagements = false;
        state.engagements = extractList(action.payload, "engagements");
      })
      .addCase(listLabourEngagements.rejected, (state, action) => {
        state.isListingEngagements = false;
        toast.error(extractApiError(action.payload, "Failed to load engagements"));
      })

      .addCase(createLabourEngagement.pending, (state) => {
        state.isCreatingEngagement = true;
      })
      .addCase(createLabourEngagement.fulfilled, (state) => {
        state.isCreatingEngagement = false;
        toast.success("Engagement updated successfully.");
      })
      .addCase(createLabourEngagement.rejected, (state, action) => {
        state.isCreatingEngagement = false;
        toast.error(extractApiError(action.payload, "Failed to update engagement"));
      })

      .addCase(endLabourEngagement.pending, (state) => {
        state.isEndingEngagement = true;
      })
      .addCase(endLabourEngagement.fulfilled, (state) => {
        state.isEndingEngagement = false;
        toast.success("Site exit recorded.");
      })
      .addCase(endLabourEngagement.rejected, (state, action) => {
        state.isEndingEngagement = false;
        toast.error(extractApiError(action.payload, "Failed to record site exit"));
      })

      // Card Lifecycle
      .addCase(getLabourCardState.pending, (state) => {
        state.isFetchingCardState = true;
      })
      .addCase(getLabourCardState.fulfilled, (state, action) => {
        state.isFetchingCardState = false;
        state.cardState = action.payload?.data || action.payload || null;
      })
      .addCase(getLabourCardState.rejected, (state) => {
        state.isFetchingCardState = false;
        state.cardState = null;
      })

      .addCase(reissueLabourCard.pending, (state) => {
        state.isReissuingCard = true;
      })
      .addCase(reissueLabourCard.fulfilled, (state) => {
        state.isReissuingCard = false;
        toast.success("Labour card reissued with a new QR.");
      })
      .addCase(reissueLabourCard.rejected, (state, action) => {
        state.isReissuingCard = false;
        toast.error(extractApiError(action.payload, "Failed to reissue card"));
      })

      .addCase(revokeLabourCard.pending, (state) => {
        state.isRevokingCard = true;
      })
      .addCase(revokeLabourCard.fulfilled, (state) => {
        state.isRevokingCard = false;
        toast.success("Labour card revoked.");
      })
      .addCase(revokeLabourCard.rejected, (state, action) => {
        state.isRevokingCard = false;
        toast.error(extractApiError(action.payload, "Failed to revoke card"));
      })

      // QR Scan
      .addCase(scanLabourQr.pending, (state) => {
        state.isScanningQr = true;
      })
      .addCase(scanLabourQr.fulfilled, (state, action) => {
        state.isScanningQr = false;
        state.scanResult = action.payload?.data || action.payload || null;
      })
      .addCase(scanLabourQr.rejected, (state, action) => {
        state.isScanningQr = false;
        state.scanResult = null;
        toast.error(
          extractApiError(
            action.payload,
            "Card not found, revoked, or outside your site boundary",
          ),
        );
      })

      // Onboarding Reminders
      .addCase(sendLabourOnboardingReminder.pending, (state) => {
        state.isSendingOnboardingReminder = true;
      })
      .addCase(sendLabourOnboardingReminder.fulfilled, (state, action) => {
        state.isSendingOnboardingReminder = false;
        const count = Number(
          action.payload?.recipientCount ??
            action.payload?.data?.recipientCount ??
            0,
        );
        if (count > 0) {
          toast.success(`Reminder sent to ${count} Site Engineer(s)`);
        } else {
          toast.info("No active Site Engineer assigned to this site");
        }
      })
      .addCase(sendLabourOnboardingReminder.rejected, (state, action) => {
        state.isSendingOnboardingReminder = false;
        toast.error(
          extractApiError(action.payload, "Failed to send onboarding reminder"),
        );
      })

      .addCase(sendContractorOnboardingReminder.pending, (state) => {
        state.isSendingOnboardingReminder = true;
      })
      .addCase(sendContractorOnboardingReminder.fulfilled, (state, action) => {
        state.isSendingOnboardingReminder = false;
        const count = Number(
          action.payload?.recipientCount ??
            action.payload?.data?.recipientCount ??
            0,
        );
        if (count > 0) {
          toast.success(`Reminder sent to ${count} Site Engineer(s)`);
        } else {
          toast.info("No active Site Engineer assigned to this site");
        }
      })
      .addCase(sendContractorOnboardingReminder.rejected, (state, action) => {
        state.isSendingOnboardingReminder = false;
        toast.error(
          extractApiError(action.payload, "Failed to send onboarding reminder"),
        );
      })

      // Labour Documents
      .addCase(listLabourDocuments.pending, (state) => {
        state.isListingLabourDocuments = true;
      })
      .addCase(listLabourDocuments.fulfilled, (state, action) => {
        state.isListingLabourDocuments = false;
        const payload = action.payload?.data ?? action.payload ?? {};
        state.labourDocuments = {
          items: Array.isArray(payload.items) ? payload.items : [],
          history: Array.isArray(payload.history) ? payload.history : [],
        };
      })
      .addCase(listLabourDocuments.rejected, (state, action) => {
        state.isListingLabourDocuments = false;
        toast.error(extractApiError(action.payload, "Failed to load worker documents"));
      })

      .addCase(uploadLabourDocument.pending, (state) => {
        state.isUploadingLabourDocument = true;
      })
      .addCase(uploadLabourDocument.fulfilled, (state) => {
        state.isUploadingLabourDocument = false;
        toast.success("Document uploaded successfully.");
      })
      .addCase(uploadLabourDocument.rejected, (state, action) => {
        state.isUploadingLabourDocument = false;
        toast.error(extractApiError(action.payload, "Failed to upload document"));
      })

      // Contractor Documents
      .addCase(listContractorDocuments.pending, (state) => {
        state.isListingContractorDocuments = true;
      })
      .addCase(listContractorDocuments.fulfilled, (state, action) => {
        state.isListingContractorDocuments = false;
        const payload = action.payload?.data ?? action.payload ?? {};
        state.contractorDocuments = {
          items: Array.isArray(payload.items) ? payload.items : [],
          history: Array.isArray(payload.history) ? payload.history : [],
        };
      })
      .addCase(listContractorDocuments.rejected, (state, action) => {
        state.isListingContractorDocuments = false;
        toast.error(
          extractApiError(action.payload, "Failed to load contractor documents"),
        );
      })

      .addCase(uploadContractorDocument.pending, (state) => {
        state.isUploadingContractorDocument = true;
      })
      .addCase(uploadContractorDocument.fulfilled, (state) => {
        state.isUploadingContractorDocument = false;
        toast.success("Document uploaded successfully.");
      })
      .addCase(uploadContractorDocument.rejected, (state, action) => {
        state.isUploadingContractorDocument = false;
        toast.error(extractApiError(action.payload, "Failed to upload document"));
      });
  },
});

export const {
  clearLookupCandidates,
  clearScanResult,
  clearLabourDetails,
  clearContractorDetails,
} = labourSlice.actions;

export default labourSlice.reducer;
