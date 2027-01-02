import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  IconCopy,
  IconLoader2,
  IconPrinter,
  IconQrcode,
  IconRotateClockwise,
} from "@tabler/icons-react";
import { toast } from "sonner";
import StatusBadge from "@components/ui/StatusBadge";
import machineryApi from "@store/api/machinery.api";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";

export default function MachineQrTab({
  machine,
  canManage,
  onRunAction,
  onOpenQrPrint,
  onOpenActionModal,
}) {
  const [refreshTick, setRefreshTick] = useState(0);
  const [qrState, setQrState] = useState({ key: "", data: null });

  const machineId = machine?.id;
  const machineStatus = machine?.status;
  const isRegistered = Boolean(machineId) && machineStatus === "REGISTERED";
  const requestKey = `${machineId || ""}:${machineStatus || ""}:${machine?.qrCodeValue || ""}:${machine?.qrStatus || ""}:${machine?.version ?? ""}:${refreshTick}`;

  useEffect(() => {
    if (!isRegistered) return undefined;
    let cancelled = false;
    machineryApi
      .getQrPrintApi(machineId)
      .then((res) => {
        if (cancelled) return;
        const payload = res?.data?.data ?? res?.data;
        setQrState({ key: requestKey, data: payload?.qrValue ? payload : null });
      })
      .catch(() => {
        if (!cancelled) setQrState({ key: requestKey, data: null });
      });
    return () => {
      cancelled = true;
    };
  }, [isRegistered, machineId, requestKey]);

  const loadingQr = isRegistered && qrState.key !== requestKey;
  const qrData = isRegistered && qrState.key === requestKey ? qrState.data : null;

  const handleIssue = async () => {
    await onRunAction(machineryApi.issueQrApi, machineId, "QR code issued");
    setRefreshTick((t) => t + 1);
  };

  const handleCopy = async (value) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("QR value copied");
    } catch {
      toast.error("Failed to copy QR value");
    }
  };

  const activeQrValue = qrData?.qrValue || machine.qrCodeValue || "";
  const activeStatus = qrData?.qrValue
    ? "ACTIVE"
    : machine.qrStatus || (activeQrValue ? "ACTIVE" : null);
  const issuedAt = qrData?.issuedAt || machine.qrIssuedAt || null;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
            Machine QR Card
          </h3>
          <p className="text-xs text-slate-400">
            QR labels can only be issued once this machine is approved and registered.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {machine.status === "REGISTERED" && canManage && !activeQrValue && (
            <button
              type="button"
              onClick={handleIssue}
              className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
            >
              <IconQrcode size={15} />
              <span>Issue QR</span>
            </button>
          )}
          {machine.status === "REGISTERED" && activeQrValue && (
            <button
              type="button"
              onClick={onOpenQrPrint}
              className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
            >
              <IconPrinter size={15} />
              <span>Print QR Label</span>
            </button>
          )}
          {machine.status === "REGISTERED" && canManage && activeQrValue && (
            <>
              <button
                type="button"
                onClick={() => onOpenActionModal({ type: "reissueQr", text: "" })}
                className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
              >
                <IconRotateClockwise size={15} />
                <span>Reissue</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenActionModal({ type: "revokeQr", text: "" })}
                className="btn btn-outline btn-sm text-rose-500"
              >
                Revoke
              </button>
            </>
          )}
        </div>
      </div>

      {loadingQr && !activeQrValue ? (
        <div className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50/50 py-10 text-xs text-slate-400 dark:border-slate-700/60 dark:bg-slate-800/30">
          <IconLoader2 size={16} className="animate-spin" />
          <span>Loading QR card...</span>
        </div>
      ) : activeQrValue ? (
        <div className="flex flex-col gap-5 rounded-xl border border-slate-200 bg-slate-50/70 p-5 sm:flex-row sm:items-center dark:border-slate-700/60 dark:bg-slate-800/40">
          {/* Scannable QR Preview */}
          <div className="mx-auto flex shrink-0 flex-col items-center rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:mx-0">
            <QRCodeSVG value={activeQrValue} size={152} level="M" />
            <span className="mt-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Scan to Identify
            </span>
          </div>

          {/* QR Metadata */}
          <dl className="grid flex-1 grid-cols-1 gap-4 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Equipment</dt>
              <dd className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                {qrData?.name || machine.name}
              </dd>
              <dd className="font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                {qrData?.code || machine.code}
              </dd>
            </div>

            {activeStatus && (
              <div>
                <dt className="text-slate-500 dark:text-slate-400">QR Status</dt>
                <dd className="mt-1">
                  <StatusBadge
                    label={formatText(activeStatus)}
                    tone={
                      activeStatus === "ACTIVE"
                        ? "emerald"
                        : activeStatus === "REVOKED"
                          ? "rose"
                          : "slate"
                    }
                    size="xs"
                  />
                </dd>
              </div>
            )}

            {(qrData?.category?.name || qrData?.site?.name) && (
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Category &amp; Site</dt>
                <dd className="mt-0.5 font-medium text-slate-800 dark:text-slate-100">
                  {[qrData?.category?.name, qrData?.site?.name].filter(Boolean).join(" • ")}
                </dd>
              </div>
            )}

            {issuedAt && (
              <div>
                <dt className="text-slate-500 dark:text-slate-400">Issued On</dt>
                <dd className="mt-0.5 font-medium tabular-nums text-slate-800 dark:text-slate-100">
                  {formatDate(issuedAt, "shortTime")}
                </dd>
              </div>
            )}

            <div className="sm:col-span-2">
              <dt className="text-slate-500 dark:text-slate-400">QR Identifier</dt>
              <dd className="mt-1 flex flex-wrap items-center gap-2">
                <code className="break-all rounded-md bg-white px-2.5 py-1 font-mono text-[11px] text-slate-700 border border-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                  {activeQrValue}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopy(activeQrValue)}
                  className="btn btn-outline btn-xs inline-flex items-center gap-1"
                >
                  <IconCopy size={12} />
                  <span>Copy</span>
                </button>
              </dd>
            </div>

            {machine.qrRevokedAt && (
              <div className="sm:col-span-2">
                <dt className="text-slate-500 dark:text-slate-400">Revoked On</dt>
                <dd className="mt-0.5 font-medium text-rose-600 tabular-nums">
                  {formatDate(machine.qrRevokedAt, "shortTime")}
                  {machine.qrRevokeReason ? ` (${machine.qrRevokeReason})` : ""}
                </dd>
              </div>
            )}
          </dl>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/40 py-10 text-center text-xs text-slate-400 dark:border-slate-700 dark:bg-slate-800/20">
          <IconQrcode size={28} className="text-slate-400/70" />
          <p>
            {machine.status === "REGISTERED"
              ? "No active QR card issued yet. Click Issue QR above to generate one."
              : "Approve and register this machine before issuing a QR card."}
          </p>
        </div>
      )}
    </section>
  );
}
