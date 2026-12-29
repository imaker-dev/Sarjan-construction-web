import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { IconPlus, IconTrash, IconUpload, IconUserPlus } from "@tabler/icons-react";
import { toast } from "sonner";
import ModalBasic from "@components/ui/ModalBasic";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import Api from "@store/api-client";
import machineryBookingApi from "@store/api/machineryBooking.api";
import { listSites } from "@store/slices/site.slice";
import { listDepartments } from "@store/slices/department.slice";
import { listEmployees } from "@store/slices/employee.slice";
import { listMachines, listMachineryProviders } from "@store/slices/machinery.slice";
import { listLabourContractors } from "@store/slices/labour.slice";
import { extractList } from "@utils/api.utils";
import { formatBookingErrorMessage } from "../booking.constants";

const ENGAGEMENT_TYPE_OPTIONS = [
  { value: "DIRECT_EMPLOYEE", label: "Direct Employee" },
  { value: "CONTRACTOR_WORKER", label: "Contractor Worker" },
  { value: "DAILY_WAGE", label: "Daily Wage" },
  { value: "APPRENTICE", label: "Apprentice" },
  { value: "CONSULTANT", label: "Consultant" },
  { value: "OTHER", label: "Other" },
];

const SOURCE_KIND_OPTIONS = [
  { value: "COMPANY_EMPLOYED", label: "Company Employed" },
  { value: "INDEPENDENT_HIRE", label: "Independent Hire" },
  { value: "CONTRACTOR_SUPPLIED", label: "Contractor Supplied" },
  { value: "MACHINE_SUPPLIED", label: "Machine Supplied" },
];

const DOC_TYPE_OPTIONS = [
  { value: "OPERATOR_LICENSE", label: "Operator License" },
  { value: "DRIVING_LICENSE", label: "Driving License" },
  { value: "TRADE_CERTIFICATE", label: "Trade Certificate" },
  { value: "FITNESS_CERTIFICATE", label: "Fitness Certificate" },
  { value: "ACADEMIC_CERTIFICATE", label: "Academic Certificate" },
  { value: "POLICE_VERIFICATION", label: "Police Verification" },
  { value: "EMPLOYMENT_CONTRACT", label: "Employment Contract" },
  { value: "AADHAAR", label: "Aadhaar" },
  { value: "PAN", label: "PAN" },
  { value: "VOTER_ID", label: "Voter ID" },
  { value: "PASSPORT", label: "Passport" },
  { value: "BANK_DETAILS", label: "Bank Details" },
  { value: "OTHER", label: "Other" },
];

function makeIdempotencyKey() {
  return `opreg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function uploadMediaFile(file) {
  const form = new FormData();
  form.append("file", file);
  const res = await Api.post("/media/upload", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data?.document?.id || res.data?.id || res.data?.documentId || null;
}

export default function RegisterOperatorModal({ isOpen, onClose, onRegistered }) {
  const dispatch = useDispatch();
  const { sitesData } = useSelector((state) => state.site);
  const { departmentsData } = useSelector((state) => state.department);
  const { employeesData } = useSelector((state) => state.employee);
  const { machines, providers } = useSelector((state) => state.machinery);
  const { contractorsData } = useSelector((state) => state.labour || {});

  const sites = useMemo(() => extractList(sitesData), [sitesData]);
  const departments = useMemo(() => extractList(departmentsData), [departmentsData]);
  const employees = useMemo(() => extractList(employeesData, "employees"), [employeesData]);
  const contractors = useMemo(() => extractList(contractorsData, "contractors"), [contractorsData]);

  const [tab, setTab] = useState("managed");
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Managed form state
  const [displayName, setDisplayName] = useState("");
  const [employeeCode, setEmployeeCode] = useState("");
  const [engagementType, setEngagementType] = useState("DAILY_WAGE");
  const [designation, setDesignation] = useState("");
  const [tradeCategory, setTradeCategory] = useState("");
  const [joiningDate, setJoiningDate] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [emergencyContactName, setEmergencyContactName] = useState("");
  const [emergencyContactPhone, setEmergencyContactPhone] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [currentAddress, setCurrentAddress] = useState("");
  const [permanentAddress, setPermanentAddress] = useState("");
  const [experienceStartDate, setExperienceStartDate] = useState("");
  const [managingDepartmentId, setManagingDepartmentId] = useState("");
  const [siteId, setSiteId] = useState("");
  const [sourceKind, setSourceKind] = useState("INDEPENDENT_HIRE");
  const [contractorId, setContractorId] = useState("");
  const [providerId, setProviderId] = useState("");
  const [machineId, setMachineId] = useState("");
  const [engagementStartDate, setEngagementStartDate] = useState("");
  const [engagementEndDate, setEngagementEndDate] = useState("");
  const [remarks, setRemarks] = useState("");
  const [notes, setNotes] = useState("");
  const [documents, setDocuments] = useState([]);
  const [profilePhoto, setProfilePhoto] = useState(null);

  // Existing employee form state
  const [existingEmployeeId, setExistingEmployeeId] = useState("");
  const [existingDob, setExistingDob] = useState("");
  const [existingCurrentAddress, setExistingCurrentAddress] = useState("");
  const [existingPermanentAddress, setExistingPermanentAddress] = useState("");
  const [existingExperienceStartDate, setExistingExperienceStartDate] = useState("");
  const [existingNotes, setExistingNotes] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    if (!sites.length) dispatch(listSites());
    if (!departments.length) dispatch(listDepartments());
    if (!employees.length) dispatch(listEmployees({ limit: 100 }));
    if (!machines.length) dispatch(listMachines({ limit: 100 }));
    if (!providers.length) dispatch(listMachineryProviders({ status: "ACTIVE", limit: 100 }));
    if (!contractors.length) {
      dispatch(listLabourContractors({ limit: 100 }));
    }
  }, [
    isOpen,
    dispatch,
    sites.length,
    departments.length,
    employees.length,
    machines.length,
    providers.length,
    contractors.length,
  ]);

  const machineryDepartments = useMemo(
    () =>
      departments.filter(
        (d) => d.category === "MACHINERY" && d.status === "ACTIVE"
      ),
    [departments]
  );

  const effectiveSiteId = siteId || sites[0]?.id || "";
  const effectiveDeptId = managingDepartmentId || machineryDepartments[0]?.id || "";

  const resetForms = () => {
    setDisplayName("");
    setEmployeeCode("");
    setEngagementType("DAILY_WAGE");
    setDesignation("");
    setTradeCategory("");
    setJoiningDate("");
    setContactPhone("");
    setContactEmail("");
    setEmergencyContactName("");
    setEmergencyContactPhone("");
    setDateOfBirth("");
    setCurrentAddress("");
    setPermanentAddress("");
    setExperienceStartDate("");
    setSourceKind("INDEPENDENT_HIRE");
    setContractorId("");
    setProviderId("");
    setMachineId("");
    setEngagementStartDate("");
    setEngagementEndDate("");
    setRemarks("");
    setNotes("");
    setDocuments([]);
    setProfilePhoto(null);
    setExistingEmployeeId("");
    setExistingDob("");
    setExistingCurrentAddress("");
    setExistingPermanentAddress("");
    setExistingExperienceStartDate("");
    setExistingNotes("");
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const id = await uploadMediaFile(file);
      if (!id) throw new Error("Upload succeeded but returned no document ID");
      setProfilePhoto({ documentId: id, fileName: file.name });
      toast.success("Profile photo uploaded");
    } catch (err) {
      toast.error(formatBookingErrorMessage(err, "Failed to upload photo"));
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleDocUpload = async (e, idx) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const id = await uploadMediaFile(file);
      if (!id) throw new Error("Upload succeeded but returned no document ID");
      setDocuments((prev) =>
        prev.map((row, i) =>
          i === idx ? { ...row, documentId: id, fileName: file.name } : row
        )
      );
      toast.success("Document uploaded");
    } catch (err) {
      toast.error(formatBookingErrorMessage(err, "Failed to upload document"));
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleAddDocumentRow = () => {
    if (documents.length >= 19) {
      toast.error("Maximum 20 documents allowed (including profile photo)");
      return;
    }
    setDocuments((prev) => [
      ...prev,
      {
        documentId: "",
        fileName: "",
        documentType: "OPERATOR_LICENSE",
        title: "",
        documentNumber: "",
        issuingAuthority: "",
        issueDate: "",
        expiryDate: "",
      },
    ]);
  };

  const handleSubmitManaged = async (e) => {
    e.preventDefault();
    if (!displayName.trim() || !effectiveDeptId || !effectiveSiteId) {
      toast.error("Display name, managing department, and site are required");
      return;
    }
    const hasEmName = Boolean(emergencyContactName.trim());
    const hasEmPhone = Boolean(emergencyContactPhone.trim());
    if (hasEmName !== hasEmPhone) {
      toast.error("Provide both Emergency Contact Name and Phone, or leave both blank");
      return;
    }
    if (sourceKind === "CONTRACTOR_SUPPLIED" && !contractorId) {
      toast.error("Select a contractor for contractor-supplied operators");
      return;
    }
    if (sourceKind === "MACHINE_SUPPLIED" && !machineId) {
      toast.error("Select a machine for machine-supplied operators");
      return;
    }

    const compiledDocs = [];
    for (const d of documents) {
      if (!d.documentId && !d.title.trim()) continue;
      if (!d.documentId || !d.title.trim()) {
        toast.error("Every document row requires both an uploaded file and a title");
        return;
      }
      compiledDocs.push({
        documentId: d.documentId,
        documentType: d.documentType || "OTHER",
        title: d.title.trim(),
        ...(d.documentNumber.trim() ? { documentNumber: d.documentNumber.trim() } : {}),
        ...(d.issuingAuthority.trim() ? { issuingAuthority: d.issuingAuthority.trim() } : {}),
        ...(d.issueDate ? { issueDate: d.issueDate } : {}),
        ...(d.expiryDate ? { expiryDate: d.expiryDate } : {}),
      });
    }
    if (profilePhoto?.documentId) {
      compiledDocs.push({
        documentId: profilePhoto.documentId,
        documentType: "PHOTO",
        title: "Profile photo",
      });
    }

    const payload = {
      displayName: displayName.trim(),
      engagementType,
      managingDepartmentId: effectiveDeptId,
      siteId: effectiveSiteId,
      sourceKind,
      idempotencyKey: makeIdempotencyKey(),
      ...(employeeCode.trim() ? { employeeCode: employeeCode.trim() } : {}),
      ...(designation.trim() ? { designation: designation.trim() } : {}),
      ...(tradeCategory.trim() ? { tradeCategory: tradeCategory.trim() } : {}),
      ...(joiningDate ? { joiningDate } : {}),
      ...(contactPhone.trim() ? { contactPhone: contactPhone.trim() } : {}),
      ...(contactEmail.trim() ? { contactEmail: contactEmail.trim() } : {}),
      ...(hasEmName ? { emergencyContactName: emergencyContactName.trim() } : {}),
      ...(hasEmPhone ? { emergencyContactPhone: emergencyContactPhone.trim() } : {}),
      ...(dateOfBirth ? { dateOfBirth } : {}),
      ...(currentAddress.trim() ? { currentAddress: currentAddress.trim() } : {}),
      ...(permanentAddress.trim() ? { permanentAddress: permanentAddress.trim() } : {}),
      ...(experienceStartDate ? { experienceStartDate } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
      ...(sourceKind === "CONTRACTOR_SUPPLIED" && contractorId ? { contractorId } : {}),
      ...(sourceKind === "CONTRACTOR_SUPPLIED" && providerId ? { providerId } : {}),
      ...(sourceKind === "MACHINE_SUPPLIED" && machineId ? { machineId } : {}),
      ...(sourceKind === "MACHINE_SUPPLIED" && providerId ? { providerId } : {}),
      ...(engagementStartDate ? { engagementStartDate } : {}),
      ...(engagementEndDate ? { engagementEndDate } : {}),
      ...(remarks.trim() ? { remarks: remarks.trim() } : {}),
      ...(compiledDocs.length ? { documents: compiledDocs } : {}),
      ...(profilePhoto?.documentId ? { profilePhotoDocumentId: profilePhoto.documentId } : {}),
    };

    setSubmitting(true);
    try {
      const res = await machineryBookingApi.registerManagedOperatorApi(payload);
      toast.success(
        `Managed operator ${res.data?.employee?.displayName || ""} registered`
      );
      resetForms();
      onRegistered?.(res.data);
      onClose();
    } catch (err) {
      toast.error(formatBookingErrorMessage(err, "Failed to register managed operator"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitExisting = async (e) => {
    e.preventDefault();
    if (!existingEmployeeId) {
      toast.error("Select an employee to register as operator");
      return;
    }
    const payload = {
      employeeId: existingEmployeeId,
      ...(existingDob ? { dateOfBirth: existingDob } : {}),
      ...(existingCurrentAddress.trim() ? { currentAddress: existingCurrentAddress.trim() } : {}),
      ...(existingPermanentAddress.trim()
        ? { permanentAddress: existingPermanentAddress.trim() }
        : {}),
      ...(existingExperienceStartDate
        ? { experienceStartDate: existingExperienceStartDate }
        : {}),
      ...(existingNotes.trim() ? { notes: existingNotes.trim() } : {}),
    };
    setSubmitting(true);
    try {
      const res = await machineryBookingApi.registerMachineryOperatorApi(payload);
      toast.success("Employee registered in operator directory");
      resetForms();
      onRegistered?.(res.data);
      onClose();
    } catch (err) {
      toast.error(formatBookingErrorMessage(err, "Failed to link existing employee"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalBasic
      isOpen={isOpen}
      onClose={onClose}
      title="Register Machinery Operator"
      description="Create an account-less managed operator or link an existing employee."
      size="4xl"
    >
      <div className="max-h-[82vh] overflow-y-auto px-6 py-4 space-y-5">
        <div className="flex gap-1 border-b border-slate-200 dark:border-slate-700/70">
          {[
            { key: "managed", label: "New Managed Operator (No Login)" },
            { key: "existing", label: "Link Existing Employee" },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`relative px-4 py-2 text-xs font-semibold transition-colors ${
                tab === item.key
                  ? "text-primary-600 dark:text-primary-300"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              }`}
            >
              {item.label}
              <span
                className={`absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-primary-500 transition-transform ${
                  tab === item.key ? "scale-x-100" : "scale-x-0"
                }`}
              />
            </button>
          ))}
        </div>

        {tab === "managed" ? (
          <form onSubmit={handleSubmitManaged} className="space-y-5">
            {/* Personal & Role Details */}
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 space-y-4 dark:border-slate-700/60 dark:bg-slate-800/20">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Operator Details
              </h4>
              <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <InputField
                  label="Full Name"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Ramesh Kumar Yadav"
                />
                <InputField
                  label="Operator Code"
                  value={employeeCode}
                  onChange={(e) => setEmployeeCode(e.target.value)}
                  placeholder="Auto if blank"
                />
                <SelectField
                  label="Engagement Type"
                  required
                  options={ENGAGEMENT_TYPE_OPTIONS}
                  value={engagementType}
                  onChange={(e) => setEngagementType(e.target.value)}
                />
                <InputField
                  label="Designation"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder="Excavator Operator"
                />
                <InputField
                  label="Trade Category"
                  value={tradeCategory}
                  onChange={(e) => setTradeCategory(e.target.value)}
                  placeholder="Heavy Equipment"
                />
                <InputField
                  label="Experience Since"
                  type="date"
                  value={experienceStartDate}
                  onChange={(e) => setExperienceStartDate(e.target.value)}
                />
                <InputField
                  label="Joining Date"
                  type="date"
                  value={joiningDate}
                  onChange={(e) => setJoiningDate(e.target.value)}
                />
                <InputField
                  label="Date of Birth"
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                />
              </div>
            </div>

            {/* Contact & Addresses */}
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 space-y-4 dark:border-slate-700/60 dark:bg-slate-800/20">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Contact & Addresses
              </h4>
              <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2">
                <InputField
                  label="Phone Number"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+91 98220 11223"
                />
                <InputField
                  label="Email Address"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="operator@example.com"
                />
                <InputField
                  label="Emergency Contact Name"
                  value={emergencyContactName}
                  onChange={(e) => setEmergencyContactName(e.target.value)}
                  placeholder="Both name & phone required"
                />
                <InputField
                  label="Emergency Contact Phone"
                  value={emergencyContactPhone}
                  onChange={(e) => setEmergencyContactPhone(e.target.value)}
                  placeholder="+91 98220 44556"
                />
                <TextareaField
                  label="Current Address"
                  rows={2}
                  value={currentAddress}
                  onChange={(e) => setCurrentAddress(e.target.value)}
                />
                <TextareaField
                  label="Permanent Address"
                  rows={2}
                  value={permanentAddress}
                  onChange={(e) => setPermanentAddress(e.target.value)}
                />
              </div>
            </div>

            {/* Sourcing Engagement */}
            <div className="rounded-xl border border-slate-200/80 p-4 space-y-4 dark:border-slate-700/60">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Initial Sourcing Engagement
              </h4>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <SelectField
                  label="Site"
                  required
                  value={effectiveSiteId}
                  onChange={(e) => setSiteId(e.target.value)}
                  options={sites.map((s) => ({
                    value: s.id,
                    label: `${s.name} (${s.code})`,
                  }))}
                />
                <SelectField
                  label="Managing Machinery Dept"
                  required
                  value={effectiveDeptId}
                  onChange={(e) => setManagingDepartmentId(e.target.value)}
                  options={machineryDepartments.map((d) => ({
                    value: d.id,
                    label: `${d.name} (${d.code})`,
                  }))}
                />
                <SelectField
                  label="Source Kind"
                  required
                  value={sourceKind}
                  onChange={(e) => {
                    const next = e.target.value;
                    setSourceKind(next);
                    if (next === "COMPANY_EMPLOYED" || next === "INDEPENDENT_HIRE") {
                      setContractorId("");
                      setProviderId("");
                      setMachineId("");
                    }
                  }}
                  options={SOURCE_KIND_OPTIONS}
                />
                {sourceKind === "CONTRACTOR_SUPPLIED" && (
                  <SelectField
                    label="Contractor"
                    required
                    value={contractorId}
                    onChange={(e) => setContractorId(e.target.value)}
                    options={[
                      { value: "", label: "Select contractor..." },
                      ...contractors.map((c) => ({
                        value: c.id,
                        label: `${c.name}${c.code ? ` (${c.code})` : ""}`,
                      })),
                    ]}
                  />
                )}
                {sourceKind === "MACHINE_SUPPLIED" && (
                  <SelectField
                    label="Machine"
                    required
                    value={machineId}
                    onChange={(e) => setMachineId(e.target.value)}
                    options={[
                      { value: "", label: "Select machine..." },
                      ...machines.map((m) => ({
                        value: m.id,
                        label: `${m.name} (${m.code})`,
                      })),
                    ]}
                  />
                )}
                {(sourceKind === "CONTRACTOR_SUPPLIED" ||
                  sourceKind === "MACHINE_SUPPLIED") && (
                  <SelectField
                    label="Provider (Optional)"
                    value={providerId}
                    onChange={(e) => setProviderId(e.target.value)}
                    options={[
                      { value: "", label: "Auto / None" },
                      ...providers.map((p) => ({
                        value: p.id,
                        label: `${p.name} (${p.code})`,
                      })),
                    ]}
                  />
                )}
                <InputField
                  label="Engagement Start"
                  type="date"
                  value={engagementStartDate}
                  onChange={(e) => setEngagementStartDate(e.target.value)}
                />
                <InputField
                  label="Engagement End"
                  type="date"
                  value={engagementEndDate}
                  onChange={(e) => setEngagementEndDate(e.target.value)}
                />
              </div>
              <TextareaField
                label="Engagement Remarks"
                rows={2}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
              />
            </div>

            {/* Optional Profile Photo & Documents */}
            <div className="rounded-xl border border-slate-200/80 p-4 space-y-3 dark:border-slate-700/60">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Profile Photo & Documents (Optional)
                </h4>
                <button
                  type="button"
                  onClick={handleAddDocumentRow}
                  className="btn btn-outline btn-xs inline-flex items-center gap-1"
                >
                  <IconPlus size={13} />
                  <span>Add Document</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="btn btn-outline btn-xs inline-flex cursor-pointer items-center gap-1.5">
                  <IconUpload size={13} />
                  <span>
                    {profilePhoto ? `Photo: ${profilePhoto.fileName}` : "Upload Profile Photo"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoUpload}
                    className="hidden"
                    disabled={uploading}
                  />
                </label>
                {profilePhoto && (
                  <button
                    type="button"
                    onClick={() => setProfilePhoto(null)}
                    className="text-xs text-rose-600 hover:underline"
                  >
                    Remove photo
                  </button>
                )}
              </div>

              {documents.map((d, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-3 rounded-lg bg-slate-50/70 p-3 dark:bg-slate-800/35 sm:grid-cols-2 lg:grid-cols-3"
                >
                  <SelectField
                    label="Document Type"
                    value={d.documentType}
                    options={DOC_TYPE_OPTIONS}
                    onChange={(e) =>
                      setDocuments((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, documentType: e.target.value } : row
                        )
                      )
                    }
                  />
                  <InputField
                    label="Title"
                    required
                    value={d.title}
                    placeholder="Heavy Equipment License"
                    onChange={(e) =>
                      setDocuments((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, title: e.target.value } : row
                        )
                      )
                    }
                  />
                  <InputField
                    label="Document No."
                    value={d.documentNumber}
                    onChange={(e) =>
                      setDocuments((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, documentNumber: e.target.value } : row
                        )
                      )
                    }
                  />
                  <InputField
                    label="Issuing Authority"
                    value={d.issuingAuthority}
                    onChange={(e) =>
                      setDocuments((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, issuingAuthority: e.target.value } : row
                        )
                      )
                    }
                  />
                  <InputField
                    label="Expiry Date"
                    type="date"
                    value={d.expiryDate}
                    onChange={(e) =>
                      setDocuments((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, expiryDate: e.target.value } : row
                        )
                      )
                    }
                  />
                  <div className="flex items-end justify-between gap-2">
                    <label className="btn btn-outline btn-xs inline-flex cursor-pointer items-center gap-1.5 truncate">
                      <IconUpload size={13} />
                      <span className="truncate">
                        {d.fileName || "Upload File"}
                      </span>
                      <input
                        type="file"
                        accept="application/pdf,image/jpeg,image/png,image/webp"
                        onChange={(e) => handleDocUpload(e, idx)}
                        className="hidden"
                        disabled={uploading}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setDocuments((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                      aria-label="Remove document row"
                    >
                      <IconTrash size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <TextareaField
              label="Notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-700/60">
              <button type="button" onClick={onClose} className="btn btn-outline btn-sm">
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || uploading}
                className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
              >
                <IconUserPlus size={15} />
                <span>{submitting ? "Registering..." : "Register Managed Operator"}</span>
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmitExisting} className="space-y-4">
            <SelectField
              label="Existing Employee"
              required
              value={existingEmployeeId}
              onChange={(e) => setExistingEmployeeId(e.target.value)}
              options={[
                { value: "", label: "Select employee..." },
                ...employees.map((emp) => ({
                  value: emp.id,
                  label: `${emp.displayName || emp.name}${emp.employeeCode ? ` (${emp.employeeCode})` : ""}`,
                })),
              ]}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <InputField
                label="Date of Birth"
                type="date"
                value={existingDob}
                onChange={(e) => setExistingDob(e.target.value)}
              />
              <InputField
                label="Experience Start Date"
                type="date"
                value={existingExperienceStartDate}
                onChange={(e) => setExistingExperienceStartDate(e.target.value)}
              />
              <TextareaField
                label="Current Address"
                rows={2}
                value={existingCurrentAddress}
                onChange={(e) => setExistingCurrentAddress(e.target.value)}
              />
              <TextareaField
                label="Permanent Address"
                rows={2}
                value={existingPermanentAddress}
                onChange={(e) => setExistingPermanentAddress(e.target.value)}
              />
            </div>
            <TextareaField
              label="Notes"
              rows={2}
              value={existingNotes}
              onChange={(e) => setExistingNotes(e.target.value)}
            />
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-700/60">
              <button type="button" onClick={onClose} className="btn btn-outline btn-sm">
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !existingEmployeeId}
                className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
              >
                <IconUserPlus size={15} />
                <span>{submitting ? "Linking..." : "Register as Operator"}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </ModalBasic>
  );
}
