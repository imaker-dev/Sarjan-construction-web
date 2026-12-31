import { useMemo, useState } from "react";
import Alert from "@components/ui/Alert";
import Avatar from "@components/ui/Avatar";
import ModalBasic from "@components/ui/ModalBasic";
import { SelectField } from "@components/fields/SelectField";
import { ROUTES } from "@constants/routes";
import { formatDate } from "@utils/date.utils";
import { Check, Copy, Loader2, MailPlus } from "lucide-react";
import { toast } from "sonner";

const ROLE_OPTIONS = [
  { label: "None (assign later)", value: "" },
  { label: "Company Owner", value: "COMPANY_OWNER" },
  { label: "Head Office Admin", value: "HO_ADMIN" },
  { label: "Finance Manager", value: "FINANCE_MANAGER" },
  { label: "Project Director", value: "PROJECT_DIRECTOR" },
  { label: "Project Incharge", value: "PROJECT_INCHARGE" },
  { label: "Project Manager", value: "PROJECT_MANAGER" },
  { label: "Site Engineer", value: "SITE_ENGINEER" },
  { label: "Department Head", value: "DEPT_HEAD" },
  { label: "Employee", value: "EMPLOYEE" },
];

const SCOPE_OPTIONS = [
  { label: "Company", value: "COMPANY" },
  { label: "Head Office", value: "HEAD_OFFICE" },
  { label: "Project", value: "PROJECT" },
  { label: "Site", value: "SITE" },
];

const EMPTY_DRAFT = {
  employeeId: null,
  loginId: null,
  departmentId: "",
  isPrimary: true,
  roleKey: "",
  scopeType: "COMPANY",
  scopeId: "",
};

const SendInviteModal = ({
  isOpen,
  onClose,
  loading = false,
  employee,
  inviteResult,
  onSubmit,
  departments = [],
  headOffices = [],
  projects = [],
  sites = [],
  roles = ROLE_OPTIONS,
}) => {
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [scopeError, setScopeError] = useState("");

  const currentEmpId = employee?.id ?? null;
  const activeDraft =
    isOpen && draft.employeeId === currentEmpId
      ? draft
      : { ...EMPTY_DRAFT, employeeId: currentEmpId };

  const defaultEmail = employee?.contactEmail || employee?.email || "";
  const loginId =
    activeDraft.loginId !== null ? activeDraft.loginId : defaultEmail;

  const updateDraft = (patch) => {
    setDraft({ ...activeDraft, ...patch, employeeId: currentEmpId });
  };

  const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(loginId.trim());

  const departmentOptions = useMemo(
    () => [
      { label: "None (add later)", value: "" },
      ...(Array.isArray(departments) ? departments : [])
        .filter((d) => d.status === "ACTIVE")
        .map((d) => ({
          label: d.name || d.code || "Unnamed Department",
          value: d.id,
        }))
        .filter((o) => o.value),
    ],
    [departments],
  );

  const headOfficeOptions = useMemo(
    () =>
      (Array.isArray(headOffices) ? headOffices : [])
        .filter((o) => o.status === "ACTIVE")
        .map((o) => ({ label: o.name || o.code || o.id, value: o.id }))
        .filter((o) => o.value),
    [headOffices],
  );

  const projectOptions = useMemo(
    () =>
      (Array.isArray(projects) ? projects : [])
        .filter((p) => p.status === "ACTIVE")
        .map((p) => ({ label: p.name || p.code || p.id, value: p.id }))
        .filter((o) => o.value),
    [projects],
  );

  const siteOptions = useMemo(
    () =>
      (Array.isArray(sites) ? sites : [])
        .filter((s) => s.status !== "ARCHIVED" && s.status !== "INACTIVE")
        .map((s) => ({
          label: s.code ? `${s.name} (${s.code})` : s.name || s.id,
          value: s.id,
        }))
        .filter((o) => o.value),
    [sites],
  );

  const scopeTargetOptions =
    activeDraft.scopeType === "HEAD_OFFICE"
      ? headOfficeOptions
      : activeDraft.scopeType === "PROJECT"
        ? projectOptions
        : activeDraft.scopeType === "SITE"
          ? siteOptions
          : [];

  const scopeTargetLabel =
    activeDraft.scopeType === "HEAD_OFFICE"
      ? "Head Office"
      : activeDraft.scopeType === "PROJECT"
        ? "Project"
        : "Site";

  const needsScopeId =
    Boolean(activeDraft.roleKey) && activeDraft.scopeType !== "COMPANY";

  const invitationUrl = inviteResult?.claimCode
    ? `${window.location.origin}${ROUTES.EMPLOYEES.VERIFY}?token=${encodeURIComponent(
        inviteResult.claimCode,
      )}`
    : "";

  const handleCopyInviteLink = async () => {
    if (!invitationUrl) return;
    try {
      await navigator.clipboard.writeText(invitationUrl);
      toast.success("Invitation link copied successfully!");
    } catch {
      toast.error("Unable to copy invitation link");
    }
  };

  const handleSubmit = () => {
    if (needsScopeId && !activeDraft.scopeId) {
      setScopeError(`Please select a ${scopeTargetLabel.toLowerCase()}`);
      return;
    }
    setScopeError("");
    onSubmit({
      id: employee.id,
      values: {
        loginId: loginId.trim(),
        loginIdType: "EMAIL",
      },
      department: activeDraft.departmentId
        ? {
            departmentId: activeDraft.departmentId,
            isPrimary: activeDraft.isPrimary,
          }
        : null,
      role: activeDraft.roleKey
        ? {
            roleKey: activeDraft.roleKey,
            scopeType: activeDraft.scopeType,
            scopeId:
              activeDraft.scopeType === "COMPANY" ? null : activeDraft.scopeId,
          }
        : null,
    });
  };

  return (
    <ModalBasic
      id="send-invite-modal"
      title={inviteResult ? "Invitation Created" : "Send Employee Invitation"}
      description={
        inviteResult
          ? "The invitation link is ready to share."
          : "Enter login email and optionally assign department and role in one step."
      }
      isOpen={isOpen}
      onClose={onClose}
    >
      <div className="space-y-5 p-5">
        {/* Employee Information */}
        <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 p-3">
          <Avatar name={employee?.displayName} size={42} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">
              {employee?.displayName}
            </p>
            <p className="text-xs text-muted-foreground">
              {employee?.employeeCode}
            </p>
          </div>
        </div>

        {!inviteResult ? (
          <>
            {/* Login Email */}
            <div>
              <label htmlFor="invite-login-email" className="form-label">
                Login Email <span className="text-red-500">*</span>
              </label>
              <input
                id="invite-login-email"
                type="email"
                className="form-input w-full"
                placeholder="Enter employee email"
                value={loginId}
                onChange={(event) =>
                  updateDraft({ loginId: event.target.value })
                }
                disabled={loading}
              />
              <p className="form-hint">
                The invitation will be generated for this email address.
              </p>
            </div>

            {/* Optional Department */}
            <div className="space-y-2.5 border-t border-border pt-4">
              <SelectField
                label="Department (Optional)"
                name="inviteDepartmentId"
                id="inviteDepartmentId"
                placeholder="Select department"
                options={departmentOptions}
                value={activeDraft.departmentId}
                onChange={(e) => updateDraft({ departmentId: e.target.value })}
                disabled={loading}
              />
              {activeDraft.departmentId && (
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={activeDraft.isPrimary}
                    onChange={(e) =>
                      updateDraft({ isPrimary: e.target.checked })
                    }
                    className="form-checkbox"
                    disabled={loading}
                  />
                  <span className="text-xs font-medium text-foreground">
                    Set as primary department
                  </span>
                </label>
              )}
            </div>

            {/* Optional Role & Scope */}
            <div className="space-y-3 border-t border-border pt-4">
              <SelectField
                label="Assign Role (Optional)"
                name="inviteRoleKey"
                id="inviteRoleKey"
                placeholder="Select role"
                options={roles}
                value={activeDraft.roleKey}
                onChange={(e) => {
                  setScopeError("");
                  updateDraft({ roleKey: e.target.value });
                }}
                disabled={loading}
              />

              {activeDraft.roleKey && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <SelectField
                    label="Scope"
                    name="inviteScopeType"
                    id="inviteScopeType"
                    options={SCOPE_OPTIONS}
                    value={activeDraft.scopeType}
                    onChange={(e) => {
                      setScopeError("");
                      updateDraft({ scopeType: e.target.value, scopeId: "" });
                    }}
                    disabled={loading}
                  />

                  {activeDraft.scopeType !== "COMPANY" && (
                    <SelectField
                      label={scopeTargetLabel}
                      name="inviteScopeId"
                      id="inviteScopeId"
                      required
                      placeholder={`Select ${scopeTargetLabel.toLowerCase()}`}
                      options={scopeTargetOptions}
                      value={activeDraft.scopeId}
                      onChange={(e) => {
                        setScopeError("");
                        updateDraft({ scopeId: e.target.value });
                      }}
                      error={scopeError}
                      disabled={loading}
                    />
                  )}
                </div>
              )}
            </div>

            <Alert
              title="Invitation Link Generated"
              description="Once confirmed, an invitation link will be generated and any selected department/role will be applied automatically."
              size="sm"
              type="warning"
            />
          </>
        ) : (
          <>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-500/20 dark:bg-emerald-500/10">
              <div className="flex items-center gap-2">
                <Check
                  size={17}
                  className="text-emerald-600 dark:text-emerald-400"
                />
                <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
                  Invitation successfully generated
                </p>
              </div>
              <p className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">
                Share this link with {employee?.displayName}.
              </p>
            </div>

            {inviteResult?.warnings?.length > 0 && (
              <Alert
                type="warning"
                size="sm"
                title="Follow-up action needed"
                description={inviteResult.warnings.join(" • ")}
              />
            )}

            <div>
              <label className="form-label">Invitation Link</label>
              <div className="flex gap-2">
                <input
                  readOnly
                  value={invitationUrl}
                  className="form-input min-w-0 flex-1 text-xs"
                  onFocus={(event) => event.target.select()}
                />
                <button
                  type="button"
                  onClick={handleCopyInviteLink}
                  className="btn btn-outline shrink-0"
                >
                  <Copy size={16} />
                  Copy
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-muted-foreground">Invitation expires</span>
              <span className="font-medium text-foreground">
                {formatDate(inviteResult.expiresAt)}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Modal Footer */}
      <div className="flex flex-col-reverse gap-2 border-t border-border px-5 py-4 sm:flex-row sm:justify-end">
        {!inviteResult ? (
          <>
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="btn btn-outline"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading || !loginId.trim() || !isValidEmail}
              className="btn btn-primary"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Sending Invite...
                </>
              ) : (
                <>
                  <MailPlus size={17} />
                  Confirm & Send Invite
                </>
              )}
            </button>
          </>
        ) : (
          <button type="button" onClick={onClose} className="btn btn-primary">
            Done
          </button>
        )}
      </div>
    </ModalBasic>
  );
};

export default SendInviteModal;
