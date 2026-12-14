import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Building2, ImagePlus, Trash2, Upload } from "lucide-react";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import ModalBasic from "@components/ui/ModalBasic";
import RefreshButton from "@components/ui/RefreshButton";
import StatusBadge from "@components/ui/StatusBadge";
import {
  deleteCompanyLogo,
  getOrgCompany,
  uploadCompanyLogo,
} from "@store/slices/company.slice";
import { handleResponse } from "@utils/async.utils";
import { formatText } from "@utils/text.utils";
import { toast } from "sonner";

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const ALLOWED_LOGO_TYPES = new Set(["image/png", "image/jpeg"]);

const InfoRow = ({ label, value, mono = false }) => (
  <div className="flex items-start justify-between gap-4 border-b border-slate-100 py-2.5 text-xs last:border-b-0 dark:border-slate-700/50">
    <span className="shrink-0 text-slate-400 dark:text-slate-500">{label}</span>
    <span
      className={`text-right font-medium text-slate-800 dark:text-slate-100 ${
        mono ? "font-mono tabular-nums" : ""
      }`}
    >
      {value || "—"}
    </span>
  </div>
);

export default function CompanySettingsPage() {
  const dispatch = useDispatch();
  const { orgCompany, isLoadingOrgCompany, isUpdatingCompanyLogo } =
    useSelector((state) => state.company);
  const { meData } = useSelector((state) => state.auth);

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false);

  useEffect(() => {
    dispatch(getOrgCompany());
  }, [dispatch]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const company = orgCompany || meData?.company || {};
  const activeLogoUrl = previewUrl || company.logoUrl || null;

  const updateSelectedFile = (file) => {
    setSelectedFile(file);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return file ? URL.createObjectURL(file) : null;
    });
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      updateSelectedFile(null);
      return;
    }
    if (!ALLOWED_LOGO_TYPES.has(file.type)) {
      toast.error("Only PNG or JPEG images are allowed.");
      e.target.value = "";
      updateSelectedFile(null);
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      toast.error("Company logo must be 2 MB or smaller.");
      e.target.value = "";
      updateSelectedFile(null);
      return;
    }
    updateSelectedFile(file);
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    const formData = new FormData();
    formData.append("file", selectedFile);
    await handleResponse(dispatch(uploadCompanyLogo(formData)), () => {
      updateSelectedFile(null);
      dispatch(getOrgCompany());
    });
  };

  const handleRemoveLogo = async () => {
    await handleResponse(dispatch(deleteCompanyLogo()), () => {
      setConfirmRemoveOpen(false);
      updateSelectedFile(null);
      dispatch(getOrgCompany());
    });
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeaderBanner
        title="Company Settings"
        description="Manage your organization profile and company branding logo."
      />

      <div className="flex justify-end">
        <RefreshButton
          onClick={() => dispatch(getOrgCompany())}
          loading={isLoadingOrgCompany}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Company Logo Card */}
        <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ImagePlus size={18} className="text-indigo-500" />
              <div>
                <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                  Company Logo
                </h3>
                <p className="text-[12px] text-slate-400 dark:text-slate-500">
                  PNG or JPEG, max 2 MB. Shown across the sidebar &amp; reports.
                </p>
              </div>
            </div>
            {company.logoUrl && (
              <StatusBadge label="Active" tone="emerald" size="xs" />
            )}
          </div>

          <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 dark:border-slate-700 dark:bg-slate-900/30">
            {activeLogoUrl ? (
              <img
                src={activeLogoUrl}
                alt={company.name ? `${company.name} logo` : "Company logo"}
                className="max-h-28 max-w-full rounded-lg object-contain"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-slate-400 dark:text-slate-500">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800">
                  <Building2 size={24} />
                </div>
                <span className="text-xs">No company logo uploaded</span>
              </div>
            )}

            <div className="w-full space-y-3">
              <input
                type="file"
                accept="image/png,image/jpeg"
                onChange={handleFileChange}
                className="block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-600 hover:file:bg-indigo-100 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-200 dark:file:bg-indigo-500/15 dark:file:text-indigo-300"
              />

              <div className="flex flex-wrap items-center justify-end gap-2">
                {company.logoUrl && (
                  <button
                    type="button"
                    disabled={isUpdatingCompanyLogo}
                    onClick={() => setConfirmRemoveOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50 dark:border-rose-500/30 dark:text-rose-400 dark:hover:bg-rose-500/10"
                  >
                    <Trash2 size={14} />
                    Remove Logo
                  </button>
                )}

                <button
                  type="button"
                  disabled={!selectedFile || isUpdatingCompanyLogo}
                  onClick={handleUpload}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Upload size={14} />
                  {isUpdatingCompanyLogo
                    ? "Saving..."
                    : company.logoUrl
                      ? "Replace Logo"
                      : "Upload Logo"}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Organization Details Card */}
        <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-700/60 dark:bg-[#1C2536]">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Building2 size={18} className="text-indigo-500" />
              <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
                Organization Profile
              </h3>
            </div>
            {company.status && (
              <StatusBadge
                label={formatText(company.status)}
                tone={company.status === "ACTIVE" ? "emerald" : "slate"}
                size="xs"
              />
            )}
          </div>

          <InfoRow label="Company Name" value={company.name} />
          <InfoRow label="Company Code" value={company.code} mono />
          <InfoRow label="Legal Name" value={company.legalName} />
          <InfoRow label="Email" value={company.email || company.contactEmail} />
          <InfoRow label="Phone" value={company.phone || company.contactPhone} mono />
          <InfoRow label="GST Number" value={company.gstNumber} mono />
          <InfoRow label="PAN Number" value={company.panNumber} mono />
          <InfoRow label="Address" value={company.address} />
        </section>
      </div>

      <ModalBasic
        isOpen={confirmRemoveOpen}
        onClose={() => setConfirmRemoveOpen(false)}
        title="Remove Company Logo"
        description="Are you sure you want to remove the company logo? The sidebar will revert to the default branding."
        size="sm"
      >
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setConfirmRemoveOpen(false)}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isUpdatingCompanyLogo}
            onClick={handleRemoveLogo}
            className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
          >
            {isUpdatingCompanyLogo ? "Removing..." : "Remove Logo"}
          </button>
        </div>
      </ModalBasic>
    </div>
  );
}
