import { useState } from "react";
import { useFormik } from "formik";
import * as Yup from "yup";
import { toast } from "sonner";
import ModalBasic from "@components/ui/ModalBasic";
import DragDropUploader from "@components/fields/DragDropUploader";
import { InputField } from "@components/fields/InputField";
import { SelectField } from "@components/fields/SelectField";
import { TextareaField } from "@components/fields/TextareaField";
import walletApi from "@store/api/wallet.api";
import {
  formatInr,
  formikFieldProps,
  newIdempotencyKey,
} from "@utils/wallet.utils";

/* -------------------------------------------------------------------------- */
/*  Create Site Wallet Modal                                                  */
/* -------------------------------------------------------------------------- */
export function CreateSiteWalletModal({
  isOpen,
  onClose,
  sitesList = [],
  onSubmit,
  isSubmitting,
}) {
  const formik = useFormik({
    initialValues: {
      siteId: "",
      initialAmount: "",
      paymentMode: "CASH",
      referenceNo: "",
      remarks: "",
    },
    validationSchema: Yup.object({
      siteId: Yup.string().required("Please select a site"),
      initialAmount: Yup.string()
        .trim()
        .test(
          "valid-opening-amount",
          "Enter a non-negative amount with at most 2 decimals",
          (val) => {
            if (!val) return true;
            return /^\d{1,16}(\.\d{1,2})?$/.test(val);
          },
        ),
      paymentMode: Yup.string().max(40),
      referenceNo: Yup.string().max(120, "Max 120 characters"),
      remarks: Yup.string().max(500, "Max 500 characters"),
    }),
    onSubmit: async (values, { resetForm }) => {
      const amountStr = values.initialAmount.trim();
      const hasOpening = amountStr !== "" && Number(amountStr) > 0;
      const payload = hasOpening
        ? {
            initialAmount: amountStr,
            paymentMode: values.paymentMode || "CASH",
            ...(values.referenceNo.trim() ? { referenceNo: values.referenceNo.trim() } : {}),
            ...(values.remarks.trim() ? { remarks: values.remarks.trim() } : {}),
            idempotencyKey: newIdempotencyKey("wallet-open"),
          }
        : {};
      await onSubmit(values.siteId, payload);
      resetForm();
    },
  });

  const amountNum = Number(formik.values.initialAmount || 0);
  const hasOpeningAmount =
    formik.values.initialAmount.trim() !== "" &&
    Number.isFinite(amountNum) &&
    amountNum > 0;

  return (
    <ModalBasic
      id="create-site-wallet-modal"
      isOpen={isOpen}
      onClose={onClose}
      title="Create Site Wallet"
      size="lg"
    >
      <form onSubmit={formik.handleSubmit} className="p-6 space-y-4">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Provisions a new INR petty-cash wallet for the selected site. You can
          optionally post an opening cash balance directly into the wallet ledger.
        </p>

        <SelectField
          label="Site"
          {...formikFieldProps(formik, "siteId")}
          required
          placeholder="Select site"
          options={sitesList.map((s) => ({
            value: s.id,
            label: s.code ? `${s.name} (${s.code})` : s.name,
          }))}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InputField
            label="Initial Cash Amount (₹)"
            type="number"
            min="0"
            step="0.01"
            placeholder="0.00 (optional)"
            {...formikFieldProps(formik, "initialAmount")}
            helperText="Leave empty or 0 to start with ₹ 0.00"
          />

          <SelectField
            label="Payment Mode"
            {...formikFieldProps(formik, "paymentMode")}
            options={[
              { value: "CASH", label: "Cash (Default)" },
              { value: "BANK_TRANSFER", label: "Bank Transfer" },
              { value: "CHEQUE", label: "Cheque" },
              { value: "UPI", label: "UPI" },
            ]}
          />
        </div>

        {hasOpeningAmount && (
          <div className="space-y-4 rounded-xl bg-slate-50/70 p-4 dark:bg-slate-800/35">
            <InputField
              label="Reference No. (Optional)"
              placeholder="Voucher / receipt / UTR number"
              maxLength={120}
              {...formikFieldProps(formik, "referenceNo")}
            />

            <TextareaField
              label="Remarks / Notes (Optional)"
              rows={2}
              placeholder="e.g. Initial site petty cash handed over"
              maxLength={500}
              {...formikFieldProps(formik, "remarks")}
            />
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/60">
          <button
            type="button"
            onClick={onClose}
            className="btn btn-secondary btn-sm"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="btn btn-primary btn-sm"
          >
            {isSubmitting
              ? "Creating..."
              : hasOpeningAmount
              ? `Create & Credit ${formatInr(amountNum)}`
              : "Create Wallet"}
          </button>
        </div>
      </form>
    </ModalBasic>
  );
}

/* -------------------------------------------------------------------------- */
/*  Account Head Create / Edit Modal                                          */
/* -------------------------------------------------------------------------- */
export function AccountHeadModal({
  isOpen,
  onClose,
  editingHead,
  onSubmit,
  isSubmitting,
}) {
  const isEdit = Boolean(editingHead);

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      code: editingHead?.code || "",
      name: editingHead?.name || "",
      status: editingHead?.status || "ACTIVE",
    },
    validationSchema: Yup.object({
      code: isEdit
        ? Yup.string()
        : Yup.string().trim().required("Code is required"),
      name: Yup.string().trim().required("Name is required"),
      status: Yup.string().oneOf(["ACTIVE", "INACTIVE"]),
    }),
    onSubmit: async (values) => {
      if (isEdit) {
        await onSubmit({
          accountHeadId: editingHead.id,
          values: {
            name: values.name.trim(),
            status: values.status,
            expectedVersion: editingHead.version ?? 0,
          },
        });
      } else {
        await onSubmit({
          code: values.code.trim(),
          name: values.name.trim(),
        });
      }
    },
  });

  return (
    <ModalBasic
      id="account-head-modal"
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? "Update Account Head" : "New Account Head"}
      size="md"
    >
      <form onSubmit={formik.handleSubmit} className="p-6 space-y-4">
        <InputField
          label="Account Code"
          {...formikFieldProps(formik, "code")}
          disabled={isEdit}
          required={!isEdit}
          placeholder="e.g. 5010"
        />

        <InputField
          label="Account Head Name"
          {...formikFieldProps(formik, "name")}
          required
          placeholder="e.g. Materials"
        />

        {isEdit && (
          <SelectField
            label="Status"
            {...formikFieldProps(formik, "status")}
            options={[
              { value: "ACTIVE", label: "Active" },
              { value: "INACTIVE", label: "Inactive" },
            ]}
          />
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/60">
          <button
            type="button"
            onClick={onClose}
            className="btn btn-secondary btn-sm"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="btn btn-primary btn-sm"
          >
            {isSubmitting ? "Saving..." : isEdit ? "Save Changes" : "Create"}
          </button>
        </div>
      </form>
    </ModalBasic>
  );
}

/* -------------------------------------------------------------------------- */
/*  Decide Funding Request Modal (APPROVE / REJECT / RETURN)                  */
/* -------------------------------------------------------------------------- */
export function DecideFundingModal({
  isOpen,
  onClose,
  requestDetail,
  initialAction = "APPROVE",
  onSubmit,
  isSubmitting,
}) {
  const req = requestDetail?.request || requestDetail || {};
  const attempts = Array.isArray(requestDetail?.attempts)
    ? requestDetail.attempts
    : [];
  const currentAttempt =
    attempts.find((a) => a.id === req.currentAttemptId) ||
    attempts[attempts.length - 1] ||
    null;

  const taskId = currentAttempt?.approvalTaskId || req.approvalTaskId;
  const maxAmount = Number(currentAttempt?.amount || req.draftAmount || 0);

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      action: initialAction,
      approvedAmount: maxAmount ? maxAmount.toFixed(2) : "",
      reason: "",
    },
    validationSchema: Yup.object({
      action: Yup.string().oneOf(["APPROVE", "REJECT", "RETURN"]).required(),
      approvedAmount: Yup.number().when("action", {
        is: "APPROVE",
        then: (s) =>
          s
            .typeError("Enter a valid INR amount")
            .positive("Amount must be greater than 0")
            .max(maxAmount || Infinity, `Cannot exceed ${formatInr(maxAmount)}`)
            .required("Approved amount is required"),
        otherwise: (s) => s.notRequired(),
      }),
      reason: Yup.string().when("action", {
        is: (v) => v === "REJECT" || v === "RETURN",
        then: (s) => s.trim().required("Reason is required"),
        otherwise: (s) => s.notRequired(),
      }),
    }),
    onSubmit: async (values) => {
      if (!taskId) {
        toast.error("No pending approval task found for this request.");
        return;
      }
      const payload =
        values.action === "APPROVE"
          ? {
              action: "APPROVE",
              idempotencyKey: newIdempotencyKey("fm-dec"),
              decisionPayload: {
                approvedAmount: Number(values.approvedAmount).toFixed(2),
              },
              ...(values.reason.trim() ? { reason: values.reason.trim() } : {}),
            }
          : {
              action: values.action,
              idempotencyKey: newIdempotencyKey("fm-dec"),
              reason: values.reason.trim(),
            };
      await onSubmit({ taskId, values: payload });
    },
  });

  const actionMeta = {
    APPROVE: { title: "Approve Funding Request", submit: "Approve", btnClass: "btn-primary" },
    REJECT: { title: "Reject Funding Request", submit: "Reject", btnClass: "btn-danger" },
    RETURN: { title: "Return Funding Request", submit: "Return", btnClass: "btn-primary" },
  }[initialAction] || {
    title: "Review Funding Request",
    submit: "Submit",
    btnClass: "btn-primary",
  };

  return (
    <ModalBasic
      id="decide-funding-modal"
      isOpen={isOpen}
      onClose={onClose}
      title={actionMeta.title}
      size="md"
    >
      <form onSubmit={formik.handleSubmit} className="p-6 space-y-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-slate-50/70 dark:bg-slate-800/30 p-3 text-xs space-y-1">
          <div className="flex justify-between">
            <span className="text-slate-400">Requested Amount</span>
            <span className="font-bold text-slate-800 dark:text-white tabular-nums">
              {formatInr(maxAmount)}
            </span>
          </div>
          <div className="text-slate-500 dark:text-slate-400">
            {req.draftPurpose || currentAttempt?.purpose || "—"}
          </div>
        </div>

        {formik.values.action === "APPROVE" ? (
          <>
            <InputField
              label="Approved Amount (INR)"
              {...formikFieldProps(formik, "approvedAmount")}
              type="number"
              required
            />
            <TextareaField
              label="Notes (Optional)"
              {...formikFieldProps(formik, "reason")}
              rows={3}
              placeholder="Add approval notes or remarks..."
              maxLength={500}
            />
          </>
        ) : (
          <TextareaField
            label="Reason"
            {...formikFieldProps(formik, "reason")}
            required
            rows={3}
            placeholder={
              formik.values.action === "REJECT"
                ? "Explain why this request is rejected..."
                : "Explain why this request is returned for changes..."
            }
          />
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/60">
          <button
            type="button"
            onClick={onClose}
            className="btn btn-secondary btn-sm"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || !taskId}
            className={`btn ${actionMeta.btnClass} btn-sm`}
          >
            {isSubmitting ? "Submitting..." : actionMeta.submit}
          </button>
        </div>
      </form>
    </ModalBasic>
  );
}

/* -------------------------------------------------------------------------- */
/*  Record Transfer Modal                                                     */
/* -------------------------------------------------------------------------- */
export function RecordTransferModal({
  isOpen,
  onClose,
  request,
  onSubmit,
  isSubmitting,
}) {
  const [evidenceFile, setEvidenceFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const remaining = Math.max(
    0,
    Number(request?.approvedAmount || 0) - Number(request?.confirmedAmount || 0)
  );

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      paymentMode: "CASH",
      amount: remaining ? remaining.toFixed(2) : "",
      reference: "",
      transferredAt: new Date().toISOString().slice(0, 16),
    },
    validationSchema: Yup.object({
      paymentMode: Yup.string()
        .oneOf(["CASH", "BANK_TRANSFER", "UPI", "CHEQUE"])
        .required(),
      amount: Yup.number()
        .typeError("Enter a valid amount")
        .positive("Amount must be greater than 0")
        .required("Transfer amount is required"),
      reference: Yup.string().trim().required("Reference number is required"),
      transferredAt: Yup.string().required("Transfer date/time is required"),
    }),
    onSubmit: async (values) => {
      const mode = values.paymentMode || "CASH";
      const isCash = mode === "CASH";
      let evidenceDocumentId = undefined;

      if (evidenceFile) {
        const siteId = request?.siteId || request?.wallet?.siteId;
        if (!siteId) {
          toast.error("Cannot upload proof: missing site ID on this request.");
          return;
        }
        setUploading(true);
        try {
          const formData = new FormData();
          formData.append("file", evidenceFile);
          formData.append("documentType", "OTHER");
          formData.append(
            "title",
            isCash
              ? `Cash Transfer Voucher (${values.reference.trim()})`
              : `Payment Screenshot (${mode} - ${values.reference.trim()})`
          );
          const upRes = await walletApi.uploadSiteDocumentApi({ siteId, formData });
          evidenceDocumentId = upRes?.data?.documentId || upRes?.data?.id;
          if (!evidenceDocumentId) {
            toast.error("File upload did not return a documentId.");
            return;
          }
        } catch (err) {
          toast.error(err?.message || "Failed to upload attachment.");
          return;
        } finally {
          setUploading(false);
        }
      }

      await onSubmit({
        requestId: request.id,
        values: {
          amount: Number(values.amount).toFixed(2),
          reference: values.reference.trim(),
          paymentMode: mode,
          ...(evidenceDocumentId ? { evidenceDocumentId } : {}),
          transferredAt: new Date(values.transferredAt).toISOString(),
          idempotencyKey: newIdempotencyKey("fm-tr"),
        },
      });
      setEvidenceFile(null);
    },
  });

  const mode = formik.values.paymentMode || "CASH";
  const isCash = mode === "CASH";
  const refMeta =
    mode === "CASH"
      ? { label: "Voucher / Receipt Reference", placeholder: "e.g. CV-2026-001" }
      : mode === "UPI"
      ? { label: "UPI Transaction ID", placeholder: "e.g. 436512345678" }
      : mode === "CHEQUE"
      ? { label: "Cheque Number", placeholder: "e.g. CHQ-001234" }
      : { label: "UTR / Bank Reference", placeholder: "e.g. UTR-NEFT-88214" };

  return (
    <ModalBasic
      id="record-transfer-modal"
      isOpen={isOpen}
      onClose={() => {
        setEvidenceFile(null);
        onClose();
      }}
      title={isCash ? "Record Cash Transfer" : `Record ${mode === "UPI" ? "UPI" : mode === "CHEQUE" ? "Cheque" : "Bank"} Transfer`}
      size="md"
    >
      <form onSubmit={formik.handleSubmit} className="p-6 space-y-4">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Recording a transfer does not credit the site wallet yet. The wallet
          is credited only when the requesting PI confirms physical receipt.
        </p>

        <SelectField
          label="Payment Mode"
          {...formikFieldProps(formik, "paymentMode")}
          required
          options={[
            { value: "CASH", label: "Cash (Default)" },
            { value: "BANK_TRANSFER", label: "Bank Transfer" },
            { value: "UPI", label: "UPI" },
            { value: "CHEQUE", label: "Cheque" },
          ]}
        />

        <InputField
          label="Transfer Amount (INR)"
          {...formikFieldProps(formik, "amount")}
          type="number"
          required
        />

        <InputField
          label={refMeta.label}
          {...formikFieldProps(formik, "reference")}
          required
          placeholder={refMeta.placeholder}
        />

        <InputField
          label="Transferred At"
          {...formikFieldProps(formik, "transferredAt")}
          type="datetime-local"
          required
        />

        {/* Conditional Proof Upload: Voucher for Cash, Screenshot for Bank/UPI/Cheque */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
            {isCash ? "Upload Cash Voucher" : "Upload Payment Screenshot"}
            <span className="ml-1 font-normal text-slate-400">(PDF / JPG / PNG)</span>
          </label>
          <DragDropUploader
            value={evidenceFile ? [evidenceFile] : []}
            onChange={(files) => setEvidenceFile(files[0] || null)}
            accept="application/pdf,image/jpeg,image/png,image/webp"
            size="sm"
            title={isCash ? "Drop cash voucher or click to browse" : "Drop payment screenshot or click to browse"}
            description={
              isCash
                ? "Attach signed cash voucher copy"
                : "Attach bank/UPI payment confirmation screenshot"
            }
            disabled={uploading || isSubmitting}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/60">
          <button
            type="button"
            onClick={() => {
              setEvidenceFile(null);
              onClose();
            }}
            className="btn btn-secondary btn-sm"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || uploading}
            className="btn btn-primary btn-sm"
          >
            {uploading
              ? "Uploading..."
              : isSubmitting
              ? "Recording..."
              : "Record Transfer"}
          </button>
        </div>
      </form>
    </ModalBasic>
  );
}

/* -------------------------------------------------------------------------- */
/*  Resolve Dispute / Close Short / Execute Reversal Modals                   */
/* -------------------------------------------------------------------------- */
export function ResolveDisputeModal({
  isOpen,
  onClose,
  transfer,
  onSubmit,
  isSubmitting,
}) {
  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      resolution: "ACKNOWLEDGED",
      note: "",
    },
    validationSchema: Yup.object({
      resolution: Yup.string()
        .oneOf(["ACKNOWLEDGED", "SUPPLEMENTARY_PENDING"])
        .required(),
      note: Yup.string().trim().required("Resolution note is required"),
    }),
    onSubmit: async (values) => {
      await onSubmit({
        transferId: transfer.id,
        values: {
          resolution: values.resolution,
          note: values.note.trim(),
          idempotencyKey: newIdempotencyKey("fm-disp"),
        },
      });
    },
  });

  return (
    <ModalBasic
      id="resolve-dispute-modal"
      isOpen={isOpen}
      onClose={onClose}
      title="Resolve Transfer Dispute"
      size="md"
    >
      <form onSubmit={formik.handleSubmit} className="p-6 space-y-4">
        <SelectField
          label="Resolution"
          {...formikFieldProps(formik, "resolution")}
          required
          options={[
            { value: "ACKNOWLEDGED", label: "Acknowledged (no further transfer)" },
            { value: "SUPPLEMENTARY_PENDING", label: "Supplementary transfer pending" },
          ]}
        />
        <TextareaField
          label="Note"
          {...formikFieldProps(formik, "note")}
          required
          rows={3}
          placeholder="Document bank fee or discrepancy resolution..."
        />
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/60">
          <button type="button" onClick={onClose} className="btn btn-secondary btn-sm">
            Cancel
          </button>
          <button type="submit" disabled={isSubmitting} className="btn btn-primary btn-sm">
            {isSubmitting ? "Resolving..." : "Resolve Dispute"}
          </button>
        </div>
      </form>
    </ModalBasic>
  );
}

export function CloseShortModal({
  isOpen,
  onClose,
  request,
  onSubmit,
  isSubmitting,
}) {
  const formik = useFormik({
    enableReinitialize: true,
    initialValues: { reason: "" },
    validationSchema: Yup.object({
      reason: Yup.string().trim().required("Close-short reason is required"),
    }),
    onSubmit: async (values) => {
      await onSubmit({
        requestId: request.id,
        values: {
          reason: values.reason.trim(),
          idempotencyKey: newIdempotencyKey("fm-close"),
        },
      });
    },
  });

  return (
    <ModalBasic
      id="close-short-modal"
      isOpen={isOpen}
      onClose={onClose}
      title="Close Request Short"
      size="md"
    >
      <form onSubmit={formik.handleSubmit} className="p-6 space-y-4">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Writes off the remaining approved amount (
          {formatInr(
            Math.max(
              0,
              Number(request?.approvedAmount || 0) -
                Number(request?.confirmedAmount || 0)
            )
          )}
          ). This action is terminal.
        </p>
        <TextareaField
          label="Reason"
          {...formikFieldProps(formik, "reason")}
          required
          rows={3}
          placeholder="e.g. Remaining amount will not be transferred"
        />
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/60">
          <button type="button" onClick={onClose} className="btn btn-secondary btn-sm">
            Cancel
          </button>
          <button type="submit" disabled={isSubmitting} className="btn btn-primary btn-sm">
            {isSubmitting ? "Closing..." : "Close Short"}
          </button>
        </div>
      </form>
    </ModalBasic>
  );
}

export function ExecuteReversalModal({
  isOpen,
  onClose,
  reversalRequest,
  onSubmit,
  isSubmitting,
}) {
  const formik = useFormik({
    enableReinitialize: true,
    initialValues: { reason: "" },
    validationSchema: Yup.object({
      reason: Yup.string().trim().required("Confirmation reason is required"),
    }),
    onSubmit: async (values) => {
      await onSubmit({
        entryId: reversalRequest.ledgerEntryId,
        values: {
          reason: values.reason.trim(),
          reversalRequestId: reversalRequest.id,
          idempotencyKey: newIdempotencyKey("fm-rev"),
        },
      });
    },
  });

  return (
    <ModalBasic
      id="execute-reversal-modal"
      isOpen={isOpen}
      onClose={onClose}
      title="Execute Ledger Reversal"
      size="md"
    >
      <form onSubmit={formik.handleSubmit} className="p-6 space-y-4">
        <div className="rounded-xl border border-amber-200/80 dark:border-amber-500/30 bg-amber-50/40 dark:bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
          PI Reason: {reversalRequest?.reason || "—"}
        </div>
        <TextareaField
          label="Finance Confirmation Reason"
          {...formikFieldProps(formik, "reason")}
          required
          rows={3}
          placeholder="e.g. Duplicate expense confirmed"
        />
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/60">
          <button type="button" onClick={onClose} className="btn btn-secondary btn-sm">
            Cancel
          </button>
          <button type="submit" disabled={isSubmitting} className="btn btn-primary btn-sm">
            {isSubmitting ? "Executing..." : "Execute Reversal"}
          </button>
        </div>
      </form>
    </ModalBasic>
  );
}

/* -------------------------------------------------------------------------- */
/*  Reduce Approved Amount Modal                                              */
/* -------------------------------------------------------------------------- */
export function ReduceAmountModal({
  isOpen,
  onClose,
  request,
  onSubmit,
  isSubmitting,
}) {
  const currentApproved = Number(request?.approvedAmount || 0);
  const confirmed = Number(request?.confirmedAmount || 0);

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      approvedAmount: currentApproved ? currentApproved.toFixed(2) : "",
      reason: "",
    },
    validationSchema: Yup.object({
      approvedAmount: Yup.number()
        .typeError("Enter a valid INR amount")
        .min(confirmed, `Cannot be less than confirmed ${formatInr(confirmed)}`)
        .max(currentApproved || Infinity, `Must not exceed ${formatInr(currentApproved)}`)
        .required("New approved amount is required"),
      reason: Yup.string().trim().required("Reason is required"),
    }),
    onSubmit: async (values) => {
      await onSubmit({
        requestId: request.id,
        values: {
          approvedAmount: Number(values.approvedAmount).toFixed(2),
          reason: values.reason.trim(),
          expectedVersion: request.version ?? 0,
        },
      });
    },
  });

  return (
    <ModalBasic
      id="reduce-approved-amount-modal"
      isOpen={isOpen}
      onClose={onClose}
      title="Reduce Approved Amount"
      size="md"
    >
      <form onSubmit={formik.handleSubmit} className="p-6 space-y-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-700/60 bg-slate-50/70 dark:bg-slate-800/30 p-3 text-xs space-y-1">
          <div className="flex justify-between">
            <span className="text-slate-400">Current Approved</span>
            <span className="font-bold text-slate-800 dark:text-white tabular-nums">
              {formatInr(currentApproved)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Already Confirmed</span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {formatInr(confirmed)}
            </span>
          </div>
        </div>

        <InputField
          label="New Approved Amount (INR)"
          {...formikFieldProps(formik, "approvedAmount")}
          type="number"
          required
        />

        <TextareaField
          label="Reason for Reduction"
          {...formikFieldProps(formik, "reason")}
          required
          rows={3}
          placeholder="e.g. Budget revised after partial payment"
        />

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/60">
          <button type="button" onClick={onClose} className="btn btn-secondary btn-sm">
            Cancel
          </button>
          <button type="submit" disabled={isSubmitting} className="btn btn-primary btn-sm">
            {isSubmitting ? "Updating..." : "Reduce Amount"}
          </button>
        </div>
      </form>
    </ModalBasic>
  );
}

/* -------------------------------------------------------------------------- */
/*  Cancel Unconfirmed Transfer Modal                                         */
/* -------------------------------------------------------------------------- */
export function CancelTransferModal({
  isOpen,
  onClose,
  transfer,
  onSubmit,
  isSubmitting,
}) {
  const formik = useFormik({
    enableReinitialize: true,
    initialValues: { reason: "" },
    validationSchema: Yup.object({
      reason: Yup.string().trim().required("Cancellation reason is required"),
    }),
    onSubmit: async (values) => {
      await onSubmit({
        transferId: transfer.id,
        values: {
          reason: values.reason.trim(),
          expectedVersion: transfer?.version ?? 0,
        },
      });
    },
  });

  return (
    <ModalBasic
      id="cancel-transfer-modal"
      isOpen={isOpen}
      onClose={onClose}
      title="Cancel Unconfirmed Transfer"
      size="md"
    >
      <form onSubmit={formik.handleSubmit} className="p-6 space-y-4">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Cancels recorded transfer{" "}
          <span className="font-mono font-semibold">{transfer?.reference}</span>{" "}
          ({formatInr(transfer?.amount)}) before PI confirmation.
        </p>

        <TextareaField
          label="Cancellation Reason"
          {...formikFieldProps(formik, "reason")}
          required
          rows={3}
          placeholder="e.g. Wrong UTR entered / transfer bounced"
        />

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/60">
          <button type="button" onClick={onClose} className="btn btn-secondary btn-sm">
            Back
          </button>
          <button type="submit" disabled={isSubmitting} className="btn btn-primary btn-sm">
            {isSubmitting ? "Cancelling..." : "Cancel Transfer"}
          </button>
        </div>
      </form>
    </ModalBasic>
  );
}
