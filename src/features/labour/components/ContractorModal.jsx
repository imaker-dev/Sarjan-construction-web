import { useMemo } from "react";
import { useFormik } from "formik";
import * as Yup from "yup";
import ModalBasic from "@components/ui/ModalBasic";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";

const TYPE_OPTIONS = [
  { label: "Contractor", value: "CONTRACTOR" },
  { label: "Subcontractor", value: "SUBCONTRACTOR" },
];

const STATUS_OPTIONS = [
  { label: "Active", value: "ACTIVE" },
  { label: "Inactive", value: "INACTIVE" },
];

export default function ContractorModal({
  isOpen,
  onClose,
  contractor = null,
  contractors = [],
  loading = false,
  onSubmit,
}) {
  const isEdit = Boolean(contractor?.id);

  const parentOptions = useMemo(
    () =>
      (contractors || [])
        .filter(
          (c) =>
            c.type === "CONTRACTOR" &&
            c.status === "ACTIVE" &&
            c.id !== contractor?.id,
        )
        .map((c) => ({
          label: c.code ? `${c.name} (${c.code})` : c.name,
          value: c.id,
        })),
    [contractors, contractor?.id],
  );

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      code: contractor?.code || "",
      name: contractor?.name || "",
      type: contractor?.type || "CONTRACTOR",
      parentContractorId: contractor?.parentContractorId || "",
      workOrderRef: contractor?.workOrderRef || "",
      contactName: contractor?.contactName || "",
      contactPhone: contractor?.contactPhone || "",
      status: contractor?.status || "ACTIVE",
    },
    validationSchema: Yup.object({
      code: Yup.string().trim().required("Code is required"),
      name: Yup.string().trim().required("Name is required"),
      type: Yup.string()
        .oneOf(["CONTRACTOR", "SUBCONTRACTOR"])
        .required("Type is required"),
      parentContractorId: Yup.string().when("type", {
        is: "SUBCONTRACTOR",
        then: (schema) =>
          schema.required("Active parent contractor is required"),
        otherwise: (schema) => schema.notRequired(),
      }),
    }),
    onSubmit: async (values) => {
      if (isEdit) {
        const payload = {
          expectedVersion: contractor.version ?? 0,
          name: values.name.trim(),
          workOrderRef: values.workOrderRef.trim() || undefined,
          contactName: values.contactName.trim() || undefined,
          contactPhone: values.contactPhone.trim() || undefined,
          status: values.status,
        };
        await onSubmit?.(payload);
      } else {
        const payload = {
          code: values.code.trim(),
          name: values.name.trim(),
          type: values.type,
          ...(values.type === "SUBCONTRACTOR"
            ? { parentContractorId: values.parentContractorId }
            : {}),
          ...(values.workOrderRef.trim()
            ? { workOrderRef: values.workOrderRef.trim() }
            : {}),
          ...(values.contactName.trim()
            ? { contactName: values.contactName.trim() }
            : {}),
          ...(values.contactPhone.trim()
            ? { contactPhone: values.contactPhone.trim() }
            : {}),
        };
        await onSubmit?.(payload);
      }
    },
  });

  return (
    <ModalBasic
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? "Update Contractor" : "Add Contractor / Subcontractor"}
      description="Contractors are company-scoped. Subcontractors must link to an active parent contractor."
      size="md"
    >
      <form onSubmit={formik.handleSubmit} className="space-y-4 p-6">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <InputField
            id="contractorCode"
            name="code"
            label="Code"
            required
            disabled={isEdit}
            placeholder="e.g. CTR-01"
            value={formik.values.code}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={formik.touched.code && formik.errors.code}
          />
          <SelectField
            id="contractorType"
            name="type"
            label="Type"
            required
            disabled={isEdit}
            options={TYPE_OPTIONS}
            value={formik.values.type}
            onChange={formik.handleChange}
            error={formik.touched.type && formik.errors.type}
          />
        </div>

        <InputField
          id="contractorName"
          name="name"
          label="Company / Team Name"
          required
          placeholder="e.g. Doe Civil Works Ltd."
          value={formik.values.name}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          error={formik.touched.name && formik.errors.name}
        />

        {formik.values.type === "SUBCONTRACTOR" && !isEdit && (
          <SelectField
            id="parentContractorId"
            name="parentContractorId"
            label="Parent Contractor (Active)"
            required
            placeholder="Select parent contractor"
            options={parentOptions}
            value={formik.values.parentContractorId}
            onChange={formik.handleChange}
            error={
              formik.touched.parentContractorId &&
              formik.errors.parentContractorId
            }
          />
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <InputField
            id="workOrderRef"
            name="workOrderRef"
            label="Work Order Ref"
            placeholder="e.g. WO-2026-114"
            value={formik.values.workOrderRef}
            onChange={formik.handleChange}
          />
          {isEdit && (
            <SelectField
              id="contractorStatus"
              name="status"
              label="Status"
              options={STATUS_OPTIONS}
              value={formik.values.status}
              onChange={formik.handleChange}
            />
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <InputField
            id="contactName"
            name="contactName"
            label="Contact Person"
            placeholder="e.g. Suresh Doe"
            value={formik.values.contactName}
            onChange={formik.handleChange}
          />
          <InputField
            id="contactPhone"
            name="contactPhone"
            label="Contact Phone"
            placeholder="+91 98000 11111"
            value={formik.values.contactPhone}
            onChange={formik.handleChange}
          />
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-700/60">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="btn btn-outline btn-sm"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary btn-sm"
          >
            {loading
              ? isEdit
                ? "Saving..."
                : "Creating..."
              : isEdit
                ? "Save Changes"
                : "Create"}
          </button>
        </div>
      </form>
    </ModalBasic>
  );
}
