
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import companyApi from "@store/api/company.api";
import { extractApiError } from "@utils/error.handlers";
import { toast } from "sonner";

// ----------------------------------------------------------------------
// Async Thunks
// ----------------------------------------------------------------------

// List Companies
export const getAllCompanies = createAsyncThunk(
  "company/getAllCompanies",
  async (values = {}) => {
    const res = await companyApi.listCompaniesApi(values);
    return res.data;
  },
);

// Create Company
export const createCompany = createAsyncThunk(
  "company/createCompany",
  async (values) => {
    const res = await companyApi.createCompanyApi(values);
    return res.data;
  },
);

// Get Company Details
export const getCompanyDetails = createAsyncThunk(
  "company/getCompanyDetails",
  async (companyId) => {
    const res = await companyApi.getCompanyDetailsApi(companyId);
    return res.data;
  },
);

// Update Company
export const updateCompany = createAsyncThunk(
  "company/updateCompany",
  async (values) => {
    const res = await companyApi.updateCompanyApi(values);
    return res.data;
  },
);

// Reissue Company Admin Claim Token
export const reissueCompanyClaimToken = createAsyncThunk(
  "company/reissueCompanyClaimToken",
  async ({ companyId, adminPrincipalId }) => {
    const res = await companyApi.reissueCompanyClaimTokenApi({ companyId, adminPrincipalId });
    return res.data;
  },
);

// Update Company Status
export const updateCompanyStatus = createAsyncThunk(
  "company/updateCompanyStatus",
  async (values) => {
    const res = await companyApi.updateCompanyStatusApi(values);
    return res.data;
  },
);

export const getCompanyDelegations = createAsyncThunk(
  "company/getCompanyDelegations",
  async (_, { rejectWithValue }) => {
    try {
      const res = await companyApi.getCompanyDelegationsApi();
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const updateCompanyDelegations = createAsyncThunk(
  "company/updateCompanyDelegations",
  async (values, { rejectWithValue }) => {
    try {
      const res = await companyApi.updateCompanyDelegationsApi(values);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const getSelfApprovalPolicy = createAsyncThunk(
  "company/getSelfApprovalPolicy",
  async (_, { rejectWithValue }) => {
    try {
      const res = await companyApi.getSelfApprovalPolicyApi();
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const updateSelfApprovalPolicy = createAsyncThunk(
  "company/updateSelfApprovalPolicy",
  async (values, { rejectWithValue }) => {
    try {
      const res = await companyApi.updateSelfApprovalPolicyApi(values);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const getSelfApprovalPolicyVersions = createAsyncThunk(
  "company/getSelfApprovalPolicyVersions",
  async (params = { limit: 25 }, { rejectWithValue }) => {
    try {
      const res = await companyApi.getSelfApprovalPolicyVersionsApi(params);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const getOrgCompany = createAsyncThunk(
  "company/getOrgCompany",
  async (_, { rejectWithValue }) => {
    try {
      const res = await companyApi.getOrgCompanyApi();
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const uploadCompanyLogo = createAsyncThunk(
  "company/uploadCompanyLogo",
  async (formData, { rejectWithValue }) => {
    try {
      const res = await companyApi.uploadCompanyLogoApi(formData);
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

export const deleteCompanyLogo = createAsyncThunk(
  "company/deleteCompanyLogo",
  async (_, { rejectWithValue }) => {
    try {
      const res = await companyApi.deleteCompanyLogoApi();
      return res.data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

// ----------------------------------------------------------------------
// Initial State
// ----------------------------------------------------------------------

const initialState = {
  companiesData: [],
  companyDetails: null,
  delegations: null,
  selfApprovalPolicy: null,
  selfApprovalVersions: [],
  orgCompany: null,

  isListingCompanies: false,
  isCreatingCompany: false,
  isFetchingCompanyDetails: false,
  isUpdatingCompany: false,
  isReissuingClaimToken: false,
  isUpdatingCompanyStatus: false,
  isLoadingDelegations: false,
  isUpdatingDelegations: false,
  isLoadingSelfApprovalPolicy: false,
  isUpdatingSelfApprovalPolicy: false,
  isLoadingSelfApprovalVersions: false,
  isLoadingOrgCompany: false,
  isUpdatingCompanyLogo: false,
};

// ----------------------------------------------------------------------
// Slice
// ----------------------------------------------------------------------

const companySlice = createSlice({
  name: "company",
  initialState,
  reducers: {
    clearCompanyDetails: (state) => {
      state.companyDetails = null;
    },
  },
  extraReducers: (builder) => {
    builder

      // List Companies
      .addCase(getAllCompanies.pending, (state) => {
        state.isListingCompanies = true;
      })
      .addCase(getAllCompanies.fulfilled, (state, action) => {
        state.isListingCompanies = false;
        state.companiesData = action.payload;
      })
      .addCase(getAllCompanies.rejected, (state) => {
        state.isListingCompanies = false;
        toast.error("Failed to fetch companies");
      })

      // Create Company
      .addCase(createCompany.pending, (state) => {
        state.isCreatingCompany = true;
      })
      .addCase(createCompany.fulfilled, (state, action) => {
        state.isCreatingCompany = false;

        if (action.payload) {
          state.companiesData.unshift(action.payload);
        }

        toast.success("Company created successfully");
      })
      .addCase(createCompany.rejected, (state) => {
        state.isCreatingCompany = false;
        toast.error("Failed to create company");
      })

      // Get Company Details
      .addCase(getCompanyDetails.pending, (state) => {
        state.isFetchingCompanyDetails = true;
      })
      .addCase(getCompanyDetails.fulfilled, (state, action) => {
        state.isFetchingCompanyDetails = false;
        state.companyDetails = action.payload;
      })
      .addCase(getCompanyDetails.rejected, (state) => {
        state.isFetchingCompanyDetails = false;
        toast.error("Failed to fetch company details");
      })

      // Update Company
      .addCase(updateCompany.pending, (state) => {
        state.isUpdatingCompany = true;
      })
      .addCase(updateCompany.fulfilled, (state, action) => {
        state.isUpdatingCompany = false;

        const updatedCompany = action.payload;
        const index = state.companiesData.findIndex(
          (company) => company.id === updatedCompany?.id,
        );

        if (index !== -1) {
          state.companiesData[index] = updatedCompany;
        }

        if (
          state.companyDetails?.id === updatedCompany?.id
        ) {
          state.companyDetails = updatedCompany;
        }

        toast.success("Company updated successfully");
      })
      .addCase(updateCompany.rejected, (state) => {
        state.isUpdatingCompany = false;
        toast.error("Failed to update company");
      })

      // Reissue Claim Token
      .addCase(reissueCompanyClaimToken.pending, (state) => {
        state.isReissuingClaimToken = true;
      })
      .addCase(reissueCompanyClaimToken.fulfilled, (state) => {
        state.isReissuingClaimToken = false;
        toast.success("Claim code reissued successfully");
      })
      .addCase(reissueCompanyClaimToken.rejected, (state) => {
        state.isReissuingClaimToken = false;
        toast.error("Failed to reissue claim code");
      })

      // Update Company Status
      .addCase(updateCompanyStatus.pending, (state) => {
        state.isUpdatingCompanyStatus = true;
      })
      .addCase(updateCompanyStatus.fulfilled, (state, action) => {
        state.isUpdatingCompanyStatus = false;

        const updatedCompany = action.payload;
        const index = state.companiesData.findIndex(
          (company) => company.id === updatedCompany?.id,
        );

        if (index !== -1) {
          state.companiesData[index] = updatedCompany;
        }

        if (
          state.companyDetails?.id === updatedCompany?.id
        ) {
          state.companyDetails = updatedCompany;
        }

        toast.success("Company status updated successfully");
      })
      .addCase(updateCompanyStatus.rejected, (state) => {
        state.isUpdatingCompanyStatus = false;
        toast.error("Failed to update company status");
      })

      // Company Delegations
      .addCase(getCompanyDelegations.pending, (state) => {
        state.isLoadingDelegations = true;
      })
      .addCase(getCompanyDelegations.fulfilled, (state, action) => {
        state.isLoadingDelegations = false;
        state.delegations = action.payload?.delegations || action.payload?.data || action.payload;
      })
      .addCase(getCompanyDelegations.rejected, (state) => {
        state.isLoadingDelegations = false;
      })

      .addCase(updateCompanyDelegations.pending, (state) => {
        state.isUpdatingDelegations = true;
      })
      .addCase(updateCompanyDelegations.fulfilled, (state, action) => {
        state.isUpdatingDelegations = false;
        state.delegations = action.payload?.delegations || action.payload?.data || action.payload;
        toast.success("Delegation settings updated.");
      })
      .addCase(updateCompanyDelegations.rejected, (state, action) => {
        state.isUpdatingDelegations = false;
        toast.error(action.payload?.message || "Failed to update delegation settings");
      })

      // Self-Approval Policy
      .addCase(getSelfApprovalPolicy.pending, (state) => {
        state.isLoadingSelfApprovalPolicy = true;
      })
      .addCase(getSelfApprovalPolicy.fulfilled, (state, action) => {
        state.isLoadingSelfApprovalPolicy = false;
        state.selfApprovalPolicy = action.payload || null;
      })
      .addCase(getSelfApprovalPolicy.rejected, (state, action) => {
        state.isLoadingSelfApprovalPolicy = false;
        toast.error(extractApiError(action.payload, "Failed to load self-approval policy"));
      })

      .addCase(updateSelfApprovalPolicy.pending, (state) => {
        state.isUpdatingSelfApprovalPolicy = true;
      })
      .addCase(updateSelfApprovalPolicy.fulfilled, (state) => {
        state.isUpdatingSelfApprovalPolicy = false;
        toast.success("Self-approval policy updated.");
      })
      .addCase(updateSelfApprovalPolicy.rejected, (state, action) => {
        state.isUpdatingSelfApprovalPolicy = false;
        toast.error(extractApiError(action.payload, "Failed to update self-approval policy"));
      })

      .addCase(getSelfApprovalPolicyVersions.pending, (state) => {
        state.isLoadingSelfApprovalVersions = true;
      })
      .addCase(getSelfApprovalPolicyVersions.fulfilled, (state, action) => {
        state.isLoadingSelfApprovalVersions = false;
        state.selfApprovalVersions = Array.isArray(action.payload?.items)
          ? action.payload.items
          : [];
      })
      .addCase(getSelfApprovalPolicyVersions.rejected, (state, action) => {
        state.isLoadingSelfApprovalVersions = false;
        toast.error(extractApiError(action.payload, "Failed to load policy history"));
      })

      // Org Company Profile & Logo
      .addCase(getOrgCompany.pending, (state) => {
        state.isLoadingOrgCompany = true;
      })
      .addCase(getOrgCompany.fulfilled, (state, action) => {
        state.isLoadingOrgCompany = false;
        state.orgCompany = action.payload?.data || action.payload || null;
      })
      .addCase(getOrgCompany.rejected, (state, action) => {
        state.isLoadingOrgCompany = false;
        toast.error(extractApiError(action.payload, "Failed to load company profile"));
      })

      .addCase(uploadCompanyLogo.pending, (state) => {
        state.isUpdatingCompanyLogo = true;
      })
      .addCase(uploadCompanyLogo.fulfilled, (state, action) => {
        state.isUpdatingCompanyLogo = false;
        const payload = action.payload?.data || action.payload || {};
        if (state.orgCompany) {
          state.orgCompany = {
            ...state.orgCompany,
            logoDocumentId: payload.logoDocumentId ?? null,
            logoUrl: payload.logoUrl ?? null,
          };
        }
        toast.success("Company logo updated successfully.");
      })
      .addCase(uploadCompanyLogo.rejected, (state, action) => {
        state.isUpdatingCompanyLogo = false;
        toast.error(extractApiError(action.payload, "Failed to upload company logo"));
      })

      .addCase(deleteCompanyLogo.pending, (state) => {
        state.isUpdatingCompanyLogo = true;
      })
      .addCase(deleteCompanyLogo.fulfilled, (state) => {
        state.isUpdatingCompanyLogo = false;
        if (state.orgCompany) {
          state.orgCompany = {
            ...state.orgCompany,
            logoDocumentId: null,
            logoUrl: null,
          };
        }
        toast.success("Company logo removed.");
      })
      .addCase(deleteCompanyLogo.rejected, (state, action) => {
        state.isUpdatingCompanyLogo = false;
        toast.error(extractApiError(action.payload, "Failed to remove company logo"));
      });
  },
});

export const { clearCompanyDetails } = companySlice.actions;

export default companySlice.reducer;
