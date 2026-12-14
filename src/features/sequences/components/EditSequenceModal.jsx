import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useFormik } from "formik";
import * as Yup from "yup";
import { Sparkles } from "lucide-react";
import ModalBasic from "@components/ui/ModalBasic";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import {
  clearSequencePreview,
  previewSequence,
} from "@store/slices/sequence.slice";

const RESET_POLICY_OPTIONS = [
  { label: "Never Reset", value: "NEVER" },
  { label: "Reset Yearly (YYYY)", value: "YEARLY" },
  { label: "Reset Monthly (YYYY-MM)", value: "MONTHLY" },
];

const TOKEN_CHIPS = ["{COMP}", "{PROJ}", "{SITE}", "{YYYY}", "{YY}", "{MM}"];

function computeLocalPreview({
  prefix = "",
  separator = "-",
  tokenPattern = "",
  padding = 4,
  nextNumber = 1,
}) {
  const now = new Date();
  const yyyy = String(now.getFullYear());
  const yy = yyyy.slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const numStr = String(Math.max(1, Number(nextNumber) || 1)).padStart(
    Math.min(10, Math.max(1, Number(padding) || 4)),
    "0",
  );

  const resolvedTokens = (tokenPattern || "")
    .replace(/\{COMP\}/g, "COMP")
    .replace(/\{PROJ\}/g, "PRJ001")
    .replace(/\{SITE\}/g, "SITE01")
    .replace(/\{YYYY\}/g, yyyy)
    .replace(/\{YY\}/g, yy)
    .replace(/\{MM\}/g, mm);

  const parts = [prefix?.trim(), resolvedTokens.trim(), numStr].filter(Boolean);
  return parts.join(separator ?? "-");
}

export default function EditSequenceModal({
  isOpen,
  onClose,
  sequence = null,
  loading = false,
  onSubmit,
}) {
  const dispatch = useDispatch();
  const { previewResult, isPreviewingSequence } = useSelector(
    (state) => state.sequence,
  );

  useEffect(() => {
    if (!isOpen) dispatch(clearSequencePreview());
  }, [dispatch, isOpen]);

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      prefix: sequence?.prefix ?? "",
      separator: sequence?.separator ?? "-",
      tokenPattern: sequence?.tokenPattern ?? "",
      padding: sequence?.padding ?? 4,
      nextNumber: sequence?.nextNumber ?? 1,
      resetPolicy: sequence?.resetPolicy ?? "NEVER",
      allowManualOverride: Boolean(sequence?.allowManualOverride),
      isActive: sequence?.isActive ?? true,
    },
    validationSchema: Yup.object({
      prefix: Yup.string()
        .trim()
        .max(16, "Max 16 characters")
        .required("Prefix is required"),
      separator: Yup.string().max(4, "Max 4 characters"),
      tokenPattern: Yup.string().max(60, "Max 60 characters"),
      padding: Yup.number()
        .typeError("Must be a number")
        .integer()
        .min(1, "Min 1")
        .max(10, "Max 10")
        .required("Padding is required"),
      nextNumber: Yup.number()
        .typeError("Must be a number")
        .integer()
        .min(1, "Must be at least 1")
        .required("Next number is required"),
    }),
    onSubmit: async (vals) => {
      await onSubmit?.({
        prefix: vals.prefix.trim(),
        separator: vals.separator,
        tokenPattern: vals.tokenPattern.trim() || null,
        padding: Number(vals.padding),
        nextNumber: Number(vals.nextNumber),
        resetPolicy: vals.resetPolicy,
        allowManualOverride: Boolean(vals.allowManualOverride),
        isActive: Boolean(vals.isActive),
        expectedVersion: sequence?.version ?? 0,
      });
    },
  });

  const appendToken = (token) => {
    const cur = formik.values.tokenPattern || "";
    const sep = formik.values.separator ?? "-";
    const next = cur ? `${cur}${sep}${token}` : token;
    formik.setFieldValue("tokenPattern", next);
  };

  const handleServerPreview = () => {
    if (!sequence?.entityKey) return;
    dispatch(
      previewSequence({
        entityKey: sequence.entityKey,
        values: {
          prefix: formik.values.prefix.trim(),
          separator: formik.values.separator,
          tokenPattern: formik.values.tokenPattern.trim() || null,
          padding: Number(formik.values.padding),
          nextNumber: Number(formik.values.nextNumber),
          resetPolicy: formik.values.resetPolicy,
        },
      }),
    );
  };

  const localPreview = computeLocalPreview(formik.values);
  const serverPreviewCode =
    previewResult?.preview || previewResult?.code || null;

  return (
    <ModalBasic
      isOpen={isOpen}
      onClose={onClose}
      title={
        sequence?.label
          ? `Edit ${sequence.label} Sequence`
          : `Edit ${sequence?.entityKey || ""} Sequence`
      }
      description="Customize prefix, padding, token pattern, reset schedule, and manual override rules."
      size="2xl"
    >
      <form onSubmit={formik.handleSubmit} className="space-y-5 p-6">
        {/* Live Preview Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200/70 bg-indigo-50/70 px-4 py-3 dark:border-indigo-500/20 dark:bg-indigo-500/10">
          <div>
            <p className="text-[11px] font-medium text-indigo-600 dark:text-indigo-300">
              Next Generated Code Preview
            </p>
            <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
              {serverPreviewCode || localPreview}
            </p>
          </div>
          <button
            type="button"
            onClick={handleServerPreview}
            disabled={isPreviewingSequence || !sequence?.entityKey}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 disabled:opacity-50 dark:border-indigo-500/30 dark:bg-[#1C2536] dark:text-indigo-300 dark:hover:bg-slate-800"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {isPreviewingSequence ? "Checking..." : "Verify on Server"}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <InputField
            id="seqPrefix"
            name="prefix"
            label="Prefix"
            required
            placeholder="e.g. PRJ"
            value={formik.values.prefix}
            onChange={formik.handleChange}
            error={formik.touched.prefix && formik.errors.prefix}
          />
          <InputField
            id="seqSeparator"
            name="separator"
            label="Separator"
            placeholder="-"
            value={formik.values.separator}
            onChange={formik.handleChange}
            error={formik.touched.separator && formik.errors.separator}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <InputField
            id="seqPadding"
            name="padding"
            type="number"
            label="Zero Padding (1-10)"
            required
            value={formik.values.padding}
            onChange={formik.handleChange}
            error={formik.touched.padding && formik.errors.padding}
          />
          <InputField
            id="seqNextNumber"
            name="nextNumber"
            type="number"
            label="Next Number"
            required
            value={formik.values.nextNumber}
            onChange={formik.handleChange}
            error={formik.touched.nextNumber && formik.errors.nextNumber}
          />
          <SelectField
            id="seqResetPolicy"
            name="resetPolicy"
            label="Reset Policy"
            options={RESET_POLICY_OPTIONS}
            value={formik.values.resetPolicy}
            onChange={formik.handleChange}
          />
        </div>

        <div className="space-y-2">
          <InputField
            id="seqTokenPattern"
            name="tokenPattern"
            label="Token Pattern (Optional)"
            placeholder="e.g. {YYYY} or {PROJ}"
            value={formik.values.tokenPattern}
            onChange={formik.handleChange}
            error={formik.touched.tokenPattern && formik.errors.tokenPattern}
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-400 dark:text-slate-500">
              Insert token:
            </span>
            {TOKEN_CHIPS.map((token) => (
              <button
                key={token}
                type="button"
                onClick={() => appendToken(token)}
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                {token}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200/80 p-3.5 sm:grid-cols-2 dark:border-slate-700/60">
          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              name="allowManualOverride"
              checked={Boolean(formik.values.allowManualOverride)}
              onChange={formik.handleChange}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Allow manual code override on create</span>
          </label>

          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              name="isActive"
              checked={Boolean(formik.values.isActive)}
              onChange={formik.handleChange}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Sequence Active</span>
          </label>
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
            {loading ? "Saving..." : "Save Sequence"}
          </button>
        </div>
      </form>
    </ModalBasic>
  );
}
