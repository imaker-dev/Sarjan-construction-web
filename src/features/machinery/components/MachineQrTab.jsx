import { IconQrcode, IconRotateClockwise } from "@tabler/icons-react";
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
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-4">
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
          {machine.status === "REGISTERED" && canManage && (
            <button
              type="button"
              onClick={() =>
                onRunAction(machineryApi.issueQrApi, machine.id, "QR code issued")
              }
              className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
            >
              <IconQrcode size={15} />
              <span>Issue QR</span>
            </button>
          )}
          {machine.status === "REGISTERED" && (
            <button
              type="button"
              onClick={onOpenQrPrint}
              className="btn btn-outline btn-sm inline-flex items-center gap-1.5"
            >
              <IconQrcode size={15} />
              <span>Print QR Label</span>
            </button>
          )}
          {machine.status === "REGISTERED" && canManage && (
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

      {(machine.qrStatus || machine.qrCodeValue || machine.qrIssuedAt) && (
        <dl className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-700/60 dark:bg-slate-800/40">
          {machine.qrStatus && (
            <div>
              <dt className="text-slate-500 dark:text-slate-400">QR Status</dt>
              <dd className="mt-0.5 font-semibold">
                <StatusBadge
                  label={formatText(machine.qrStatus)}
                  tone={
                    machine.qrStatus === "ACTIVE"
                      ? "emerald"
                      : machine.qrStatus === "REVOKED"
                        ? "rose"
                        : "slate"
                  }
                  size="xs"
                />
              </dd>
            </div>
          )}
          {machine.qrCodeValue && (
            <div>
              <dt className="text-slate-500 dark:text-slate-400">QR Value</dt>
              <dd className="mt-0.5 font-mono font-medium wrap-anywhere">
                {machine.qrCodeValue}
              </dd>
            </div>
          )}
          {machine.qrIssuedAt && (
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Issued On</dt>
              <dd className="mt-0.5 font-medium tabular-nums">
                {formatDate(machine.qrIssuedAt)}
              </dd>
            </div>
          )}
          {machine.qrRevokedAt && (
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Revoked On</dt>
              <dd className="mt-0.5 font-medium text-rose-600 tabular-nums">
                {formatDate(machine.qrRevokedAt)}
                {machine.qrRevokeReason ? ` (${machine.qrRevokeReason})` : ""}
              </dd>
            </div>
          )}
        </dl>
      )}
    </section>
  );
}
