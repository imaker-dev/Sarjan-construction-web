import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  IconCertificate,
  IconCheck,
  IconPlus,
  IconShieldCheck,
  IconUserCheck,
  IconX,
} from "@tabler/icons-react";
import { toast } from "sonner";
import PageHeaderBanner from "@components/ui/PageHeaderBanner";
import DataTable from "@components/ui/DataTable";
import ModalBasic from "@components/ui/ModalBasic";
import RefreshButton from "@components/ui/RefreshButton";
import StatusBadge from "@components/ui/StatusBadge";
import EntityLink from "@components/ui/EntityLink";
import PermissionLock from "@components/ui/PermissionLock";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import MachineryActionConfirmModal from "../components/MachineryActionConfirmModal";
import {
  listCompetencies,
  listExamRequirements,
} from "@store/slices/machineryCompliance.slice";
import { listMachines, listMachineryCategories } from "@store/slices/machinery.slice";
import { listEmployees } from "@store/slices/employee.slice";
import { fetchProjectTeam } from "@store/slices/project.slice";
import { fetchSiteTeam } from "@store/slices/site.slice";
import machineryComplianceApi from "@store/api/machineryCompliance.api";
import employeeApi from "@store/api/employee.api";
import useAccess from "@hooks/useAccess";
import { PERMISSIONS } from "@constants/permissions";
import { extractApiError } from "@utils/error.handlers";
import { extractList } from "@utils/api.utils";
import { formatText } from "@utils/text.utils";

const COMPETENCY_OPTIONS = [
  { value: "OPERATOR", label: "Operator" },
  { value: "TRAINED_INSPECTOR", label: "Trained Inspector" },
  { value: "COMPETENT_PERSON", label: "Competent Person" },
  { value: "MANUFACTURER_TECHNICIAN", label: "Manufacturer Technician" },
  { value: "MACHINE_SUPERVISOR", label: "Machine Supervisor" },
  { value: "COMPETENT_PERSON_EXTERNAL", label: "External Competent Person" },
];

const makeIdempotencyKey = (prefix) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export default function CompetencyClearancePage() {
  const dispatch = useDispatch();
  const { can, user, assignments } = useAccess();
  const isCompanyAdmin = Boolean(user?.isCompanyScoped);
  const firstProjectId = assignments.find((a) => a.projectId)?.projectId;
  const firstSiteId = assignments.find((a) => a.siteId)?.siteId;
  const canConfigure = can({ permissions: [PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE] });

  const {
    competencies,
    isLoadingCompetencies,
    examRequirements,
    isLoadingExamRequirements,
  } = useSelector((state) => state.machineryCompliance);
  const { categories, machines } = useSelector((state) => state.machinery);
  const { employeesData } = useSelector((state) => state.employee);
  const { projectTeam } = useSelector((state) => state.project);
  const { siteTeam } = useSelector((state) => state.site);
  const employees = useMemo(() => {
    if (isCompanyAdmin) return extractList(employeesData);
    const team = firstProjectId ? projectTeam : siteTeam;
    return extractList(team).map((m) => m.employee || m);
  }, [isCompanyAdmin, employeesData, firstProjectId, projectTeam, siteTeam]);

  const [tab, setTab] = useState("competency");
  const [compModal, setCompModal] = useState(false);
  const [compAction, setCompAction] = useState(null); // { type: "APPROVE" | "REJECT" | "REVOKE", row }
  const [deactivateExamTarget, setDeactivateExamTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [empDocs, setEmpDocs] = useState([]);
  const [loadingEmpDocs, setLoadingEmpDocs] = useState(false);
  const [compForm, setCompForm] = useState({
    employeeId: "",
    employeeDocumentId: "",
    validFrom: new Date().toISOString().slice(0, 10),
    categoryId: "",
    competency: "TRAINED_INSPECTOR",
    submissionNotes: "",
  });

  const handleEmployeeChange = async (employeeId) => {
    setCompForm((p) => ({ ...p, employeeId, employeeDocumentId: "" }));
    setEmpDocs([]);
    if (!employeeId) return;
    setLoadingEmpDocs(true);
    try {
      const res = await employeeApi.getEmployeeDocumentsApi(employeeId);
      setEmpDocs(extractList(res.data, "documents"));
    } catch (err) {
      toast.error(extractApiError(err, "Failed to load employee documents"));
    } finally {
      setLoadingEmpDocs(false);
    }
  };

  const [evalModal, setEvalModal] = useState(false);
  const [evalForm, setEvalForm] = useState({
    employeeId: "",
    machineId: "",
    competency: "TRAINED_INSPECTOR",
  });
  const [evalResult, setEvalResult] = useState(null);

  const [examModal, setExamModal] = useState(false);
  const [examForm, setExamForm] = useState({
    categoryId: "",
    examinationType: "",
    defaultValidityMonths: 12,
    blockingForReadiness: true,
  });

  const loadAll = useCallback(() => {
    dispatch(listCompetencies({ limit: 50 }));
    dispatch(listExamRequirements({ limit: 50 }));
    dispatch(listMachineryCategories());
    if (!machines.length) dispatch(listMachines({ limit: 100 }));
    if (!employees.length) {
      if (isCompanyAdmin) {
        dispatch(listEmployees({ limit: 100 }));
      } else if (firstProjectId) {
        dispatch(fetchProjectTeam({ projectId: firstProjectId }));
      } else if (firstSiteId) {
        dispatch(fetchSiteTeam({ siteId: firstSiteId }));
      }
    }
  }, [dispatch, machines.length, employees.length, isCompanyAdmin, firstProjectId, firstSiteId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateCompetency = async (e) => {
    e.preventDefault();
    try {
      await machineryComplianceApi.createCompetencyApi({
        employeeId: compForm.employeeId,
        employeeDocumentId: compForm.employeeDocumentId.trim(),
        validFrom: compForm.validFrom,
        ...(compForm.categoryId ? { categoryId: compForm.categoryId } : {}),
        competency: compForm.competency,
        ...(compForm.submissionNotes.trim()
          ? { submissionNotes: compForm.submissionNotes.trim() }
          : {}),
      });
      toast.success("Competency applicability submitted");
      setCompModal(false);
      setCompForm({
        employeeId: "",
        employeeDocumentId: "",
        validFrom: new Date().toISOString().slice(0, 10),
        categoryId: "",
        competency: "TRAINED_INSPECTOR",
        submissionNotes: "",
      });
      dispatch(listCompetencies({ limit: 50 }));
    } catch (err) {
      toast.error(extractApiError(err, "Failed to create competency rule"));
    }
  };

  const executeCompAction = useCallback(
    async (reason) => {
      if (!compAction) return;
      setActionLoading(true);
      try {
        const { type, row } = compAction;
        if (type === "REVOKE") {
          await machineryComplianceApi.revokeCompetencyApi({
            id: row.id,
            values: { expectedVersion: row.version ?? 0, reason },
          });
          toast.success("Competency rule revoked");
        } else {
          const decision = type === "APPROVE" ? "APPROVED" : "REJECTED";
          await machineryComplianceApi.reviewCompetencyApi({
            id: row.id,
            values: { decision, expectedVersion: row.version ?? 0, reason },
          });
          toast.success(`Competency ${decision.toLowerCase()}`);
        }
        setCompAction(null);
        dispatch(listCompetencies({ limit: 50 }));
      } catch (err) {
        toast.error(extractApiError(err, "Failed to update competency rule"));
      } finally {
        setActionLoading(false);
      }
    },
    [compAction, dispatch]
  );

  const handleEvaluate = async (e) => {
    e.preventDefault();
    try {
      const res = await machineryComplianceApi.evaluateCompetencyApi({
        employeeId: evalForm.employeeId,
        machineId: evalForm.machineId,
        competency: evalForm.competency,
      });
      setEvalResult(res.data?.evaluation || res.data);
    } catch (err) {
      toast.error(extractApiError(err, "Evaluation failed"));
    }
  };

  const handleCreateExamReq = async (e) => {
    e.preventDefault();
    try {
      await machineryComplianceApi.createExamRequirementApi({
        idempotencyKey: makeIdempotencyKey("exam-req"),
        ...(examForm.categoryId ? { categoryId: examForm.categoryId } : {}),
        examinationType: examForm.examinationType.trim(),
        ...(examForm.defaultValidityMonths
          ? { defaultValidityMonths: Number(examForm.defaultValidityMonths) }
          : {}),
        blockingForReadiness: Boolean(examForm.blockingForReadiness),
      });
      toast.success("Examination requirement created");
      setExamModal(false);
      setExamForm({
        categoryId: "",
        examinationType: "",
        defaultValidityMonths: 12,
        blockingForReadiness: true,
      });
      dispatch(listExamRequirements({ limit: 50 }));
    } catch (err) {
      toast.error(extractApiError(err, "Failed to create examination requirement"));
    }
  };

  const confirmDeactivateExamReq = useCallback(async () => {
    if (!deactivateExamTarget) return;
    setActionLoading(true);
    try {
      await machineryComplianceApi.deactivateExamRequirementApi({
        requirementId: deactivateExamTarget.id,
        values: {},
      });
      toast.success("Requirement deactivated");
      setDeactivateExamTarget(null);
      dispatch(listExamRequirements({ limit: 50 }));
    } catch (err) {
      toast.error(extractApiError(err, "Failed to deactivate requirement"));
    } finally {
      setActionLoading(false);
    }
  }, [deactivateExamTarget, dispatch]);

  const competencyColumns = useMemo(
    () => [
      {
        key: "competency",
        header: "Competency & Scope",
        render: (r) => (
          <div>
            <span className="font-semibold text-xs block">{formatText(r.competency)}</span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {r.employee?.id ? (
                <>
                  <EntityLink type="employee" id={r.employee.id} className="font-medium">
                    {r.employee.displayName}
                  </EntityLink>
                  {" • "}
                </>
              ) : r.employee?.displayName ? (
                `${r.employee.displayName} • `
              ) : null}
              {r.category?.id ? (
                <EntityLink type="machineryCategory" id={r.category.id} className="font-medium">
                  {r.category.name}
                </EntityLink>
              ) : (
                r.category?.name || (r.categoryId ? "Category-scoped" : "Company-wide")
              )}
            </span>
          </div>
        ),
      },
      {
        key: "notes",
        header: "Notes",
        render: (r) => (
          <span className="text-xs text-slate-500">
            {r.submissionNotes || r.evaluationReason || r.revokeReason || "—"}
          </span>
        ),
      },
      {
        key: "status",
        header: "Status",
        render: (r) => (
          <StatusBadge
            label={formatText(r.status || "PENDING")}
            tone={
              r.status === "APPROVED" || r.status === "ACTIVE"
                ? "emerald"
                : r.status === "REVOKED" || r.status === "REJECTED"
                ? "rose"
                : "amber"
            }
            size="xs"
          />
        ),
      },
    ],
    []
  );

  return (
    <div className="space-y-6 pb-12">
      <PageHeaderBanner
        title="Competency Rules & Statutory Clearance"
        breadcrumbs={[
          { label: "Machinery", to: "/machinery" },
          { label: "Competency & Clearance" },
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Competency and clearance sections"
          className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 dark:bg-slate-800/60"
        >
          {[
            { key: "competency", label: `Competency Rules (${competencies.length})`, icon: IconUserCheck },
            { key: "exams", label: `Statutory Exam Requirements (${examRequirements.length})`, icon: IconCertificate },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.key)}
                className={`motion-underline inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all ${
                  active
                    ? "bg-white text-slate-800 shadow-sm dark:bg-[#1C2536] dark:text-white"
                    : "text-slate-500 hover:text-slate-700 dark:text-slate-400"
                }`}
              >
                <Icon size={15} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {tab === "competency" && (
            <>
              <button
                type="button"
                onClick={() => {
                  setEvalResult(null);
                  setEvalModal(true);
                }}
                className="btn btn-outline btn-sm h-9 inline-flex items-center gap-1.5"
              >
                <IconShieldCheck size={15} />
                <span>Evaluate Employee</span>
              </button>
              <PermissionLock
                allowed={canConfigure}
                permission={PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE}
                reason="Requires permission to manage competency rules."
              >
                <button
                  type="button"
                  onClick={() => setCompModal(true)}
                  className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
                >
                  <IconPlus size={15} />
                  <span>New Competency Rule</span>
                </button>
              </PermissionLock>
            </>
          )}
          {tab === "exams" && (
            <PermissionLock
              allowed={canConfigure}
              permission={PERMISSIONS.MACHINERY.CATEGORY_CONFIGURE}
              reason="Requires permission to manage statutory exam requirements."
            >
              <button
                type="button"
                onClick={() => setExamModal(true)}
                className="btn btn-primary btn-sm h-9 inline-flex items-center gap-1.5"
              >
                <IconPlus size={15} />
                <span>New Exam Requirement</span>
              </button>
            </PermissionLock>
          )}
          <RefreshButton
            onClick={loadAll}
            loading={isLoadingCompetencies || isLoadingExamRequirements}
            className="h-9 w-9 inline-flex items-center justify-center border border-slate-200 dark:border-slate-700/60"
          />
        </div>
      </div>

      {tab === "competency" && (
        <DataTable
          columns={competencyColumns}
          data={competencies}
          actions={[
            {
              label: "Approve",
              icon: IconCheck,
              hidden: (r) => r.status === "APPROVED" || r.status === "ACTIVE" || r.status === "REVOKED",
              locked: () => !canConfigure,
              lockReason: "Requires permission to approve competency rules.",
              onClick: (r) => setCompAction({ type: "APPROVE", row: r }),
            },
            {
              label: "Reject",
              icon: IconX,
              hidden: (r) => r.status === "APPROVED" || r.status === "ACTIVE" || r.status === "REJECTED" || r.status === "REVOKED",
              locked: () => !canConfigure,
              lockReason: "Requires permission to reject competency rules.",
              onClick: (r) => setCompAction({ type: "REJECT", row: r }),
            },
            {
              label: "Revoke",
              icon: IconX,
              danger: true,
              hidden: (r) => r.status === "REVOKED" || r.status === "REJECTED",
              locked: () => !canConfigure,
              lockReason: "Requires permission to revoke competency rules.",
              onClick: (r) => setCompAction({ type: "REVOKE", row: r }),
            },
          ]}
          loading={isLoadingCompetencies}
          empty={{
            icon: IconUserCheck,
            title: "No Competency Rules",
            description: "Define operator and inspector competency requirements.",
          }}
        />
      )}

      {tab === "exams" && (
        <DataTable
          columns={[
            {
              key: "examinationType",
              header: "Requirement",
              render: (r) => (
                <div>
                  <span className="font-semibold text-xs block">
                    {formatText(r.examinationType || r.title || "EXAM")}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {r.defaultValidityMonths
                      ? `Validity: ${r.defaultValidityMonths} month(s)`
                      : "No default validity"}
                  </span>
                </div>
              ),
            },
            {
              key: "category",
              header: "Category",
              render: (r) =>
                r.category?.id ? (
                  <EntityLink type="machineryCategory" id={r.category.id} className="text-xs font-medium">
                    {r.category.name}
                  </EntityLink>
                ) : (
                  <span className="text-xs text-slate-400">All Categories</span>
                ),
            },
            {
              key: "blockingForReadiness",
              header: "Enforcement",
              render: (r) => (
                <StatusBadge
                  label={r.blockingForReadiness ? "Blocking" : "Advisory"}
                  tone={r.blockingForReadiness ? "rose" : "amber"}
                  size="xs"
                />
              ),
            },
            {
              key: "status",
              header: "Status",
              render: (r) => (
                <StatusBadge
                  label={formatText(r.status || "ACTIVE")}
                  tone={r.status === "ACTIVE" ? "emerald" : "slate"}
                  size="xs"
                />
              ),
            },
          ]}
          data={examRequirements}
          actions={[
            {
              label: "Deactivate",
              icon: IconX,
              danger: true,
              hidden: (r) => r.status !== "ACTIVE",
              locked: () => !canConfigure,
              lockReason: "Requires permission to deactivate exam requirements.",
              onClick: (r) => setDeactivateExamTarget(r),
            },
          ]}
          loading={isLoadingExamRequirements}
          empty={{
            icon: IconCertificate,
            title: "No Examination Requirements",
            description: "Configure third-party statutory examination intervals.",
          }}
        />
      )}

      {/* Create Competency Modal */}
      <ModalBasic
        isOpen={compModal}
        onClose={() => setCompModal(false)}
        title="New Competency Applicability"
        size="md"
      >
        <form onSubmit={handleCreateCompetency} className="p-6 space-y-4">
          <SelectField
            label="Employee"
            required
            options={employees.map((e) => ({
              value: e.id,
              label: `${e.displayName} (${e.employeeCode})`,
            }))}
            value={compForm.employeeId}
            onChange={(e) => handleEmployeeChange(e.target.value)}
          />
          <div>
            <SelectField
              label="Employee Document (License / Certificate)"
              required
              disabled={!compForm.employeeId || loadingEmpDocs}
              placeholder={
                !compForm.employeeId
                  ? "Select an employee first"
                  : loadingEmpDocs
                  ? "Loading documents..."
                  : empDocs.length
                  ? "Select a document"
                  : "No documents uploaded for this employee"
              }
              options={empDocs.map((d) => ({
                value: d.id,
                label: `${d.title || formatText(d.documentType || "DOCUMENT")}${
                  d.documentNumber ? ` — ${d.documentNumber}` : ""
                }${d.verificationStatus ? ` (${formatText(d.verificationStatus)})` : ""}`,
              }))}
              value={compForm.employeeDocumentId}
              onChange={(e) =>
                setCompForm((p) => ({ ...p, employeeDocumentId: e.target.value }))
              }
            />
            {compForm.employeeId && !loadingEmpDocs && empDocs.length === 0 && (
              <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
                Upload a license/certificate in this employee&apos;s profile first to select it here.{" "}
                <a
                  href={`/employees/documents?employeeId=${compForm.employeeId}`}
                  className="font-semibold underline hover:text-amber-700 dark:hover:text-amber-300"
                >
                  Open Employee Documents →
                </a>
              </p>
            )}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InputField
              type="date"
              label="Valid From"
              required
              value={compForm.validFrom}
              onChange={(e) => setCompForm((p) => ({ ...p, validFrom: e.target.value }))}
            />
            <SelectField
              label="Competency Level"
              options={COMPETENCY_OPTIONS}
              value={compForm.competency}
              onChange={(e) => setCompForm((p) => ({ ...p, competency: e.target.value }))}
            />
          </div>
          <SelectField
            label="Equipment Category (Optional)"
            placeholder="All categories"
            options={categories.map((c) => ({ value: c.id, label: c.name }))}
            value={compForm.categoryId}
            onChange={(e) => setCompForm((p) => ({ ...p, categoryId: e.target.value }))}
          />
          <InputField
            label="Submission Notes"
            placeholder="e.g. Valid HMV license + safety induction"
            value={compForm.submissionNotes}
            onChange={(e) => setCompForm((p) => ({ ...p, submissionNotes: e.target.value }))}
          />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCompModal(false)} className="btn btn-outline btn-sm">
              Cancel
            </button>
            <button
              type="submit"
              disabled={!compForm.employeeId || !compForm.employeeDocumentId.trim() || !compForm.validFrom}
              className="btn btn-primary btn-sm"
            >
              Create Rule
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Evaluate Employee Modal */}
      <ModalBasic
        isOpen={evalModal}
        onClose={() => setEvalModal(false)}
        title="Evaluate Employee Competency"
        size="md"
      >
        <form onSubmit={handleEvaluate} className="p-6 space-y-4">
          <SelectField
            label="Employee"
            required
            options={employees.map((e) => ({
              value: e.id,
              label: `${e.displayName} (${e.employeeCode})`,
            }))}
            value={evalForm.employeeId}
            onChange={(e) => setEvalForm((p) => ({ ...p, employeeId: e.target.value }))}
          />
          <SelectField
            label="Competency"
            options={COMPETENCY_OPTIONS}
            value={evalForm.competency}
            onChange={(e) => setEvalForm((p) => ({ ...p, competency: e.target.value }))}
          />
          <SelectField
            label="Machine"
            required
            options={machines.map((m) => ({ value: m.id, label: `${m.name} (${m.code})` }))}
            value={evalForm.machineId}
            onChange={(e) => setEvalForm((p) => ({ ...p, machineId: e.target.value }))}
          />
          {evalResult && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-700/60 p-3 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Eligibility Result:</span>
                <StatusBadge
                  label={formatText(evalResult.status || "UNKNOWN")}
                  tone={evalResult.status === "ELIGIBLE" ? "emerald" : "rose"}
                  size="xs"
                />
              </div>
              {evalResult.reason && <p className="text-slate-500">{evalResult.reason}</p>}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEvalModal(false)} className="btn btn-outline btn-sm">
              Close
            </button>
            <button
              type="submit"
              disabled={!evalForm.employeeId || !evalForm.machineId}
              className="btn btn-primary btn-sm"
            >
              Evaluate
            </button>
          </div>
        </form>
      </ModalBasic>

      {/* Create Exam Requirement Modal */}
      <ModalBasic
        isOpen={examModal}
        onClose={() => setExamModal(false)}
        title="New Statutory Examination Requirement"
        size="md"
      >
        <form onSubmit={handleCreateExamReq} className="p-6 space-y-4">
          <InputField
            label="Examination Type"
            required
            placeholder="e.g. Annual Load Test (Form 10)"
            value={examForm.examinationType}
            onChange={(e) => setExamForm((p) => ({ ...p, examinationType: e.target.value }))}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SelectField
              label="Category (Optional)"
              placeholder="All categories"
              options={categories.map((c) => ({ value: c.id, label: c.name }))}
              value={examForm.categoryId}
              onChange={(e) => setExamForm((p) => ({ ...p, categoryId: e.target.value }))}
            />
            <InputField
              type="number"
              label="Default Validity (Months)"
              min={1}
              max={240}
              value={examForm.defaultValidityMonths}
              onChange={(e) =>
                setExamForm((p) => ({ ...p, defaultValidityMonths: e.target.value }))
              }
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={examForm.blockingForReadiness}
              onChange={(e) =>
                setExamForm((p) => ({ ...p, blockingForReadiness: e.target.checked }))
              }
            />
            <span>Blocking (prevents operational readiness if expired/missing)</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setExamModal(false)} className="btn btn-outline btn-sm">
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm">
              Create Requirement
            </button>
          </div>
        </form>
      </ModalBasic>

      <MachineryActionConfirmModal
        isOpen={Boolean(compAction)}
        onClose={() => setCompAction(null)}
        onConfirm={executeCompAction}
        title={
          compAction?.type === "APPROVE"
            ? "Approve Competency Rule"
            : compAction?.type === "REJECT"
            ? "Reject Competency Rule"
            : "Revoke Competency Rule"
        }
        description={
          compAction?.type === "APPROVE"
            ? "Provide an audit note for approving this competency rule."
            : compAction?.type === "REJECT"
            ? "Explain why this competency rule is being rejected."
            : "Explain why this competency rule is being revoked."
        }
        confirmLabel={
          compAction?.type === "APPROVE"
            ? "Approve"
            : compAction?.type === "REJECT"
            ? "Reject"
            : "Revoke"
        }
        tone={compAction?.type === "APPROVE" ? "primary" : "danger"}
        requireReason
        reasonMinLength={10}
        loading={actionLoading}
      />

      <MachineryActionConfirmModal
        isOpen={Boolean(deactivateExamTarget)}
        onClose={() => setDeactivateExamTarget(null)}
        onConfirm={confirmDeactivateExamReq}
        title="Deactivate Exam Requirement"
        description={
          deactivateExamTarget
            ? `Deactivate "${formatText(deactivateExamTarget.examinationType || "this requirement")}"? It will no longer be enforced for future readiness checks.`
            : ""
        }
        confirmLabel="Deactivate"
        tone="danger"
        loading={actionLoading}
      />
    </div>
  );
}
