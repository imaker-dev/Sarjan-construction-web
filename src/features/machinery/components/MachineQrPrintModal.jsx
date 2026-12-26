import { QRCodeSVG } from "qrcode.react";
import { IconPrinter } from "@tabler/icons-react";
import ModalBasic from "@components/ui/ModalBasic";
import { formatDate } from "@utils/date.utils";

export default function MachineQrPrintModal({ isOpen, onClose, printData }) {
  if (!printData) return null;

  return (
    <ModalBasic isOpen={isOpen} onClose={onClose} title="Machine QR Identification Label" size="sm">
      <div className="p-6 space-y-5">
        <div
          id="machine-qr-label"
          className="mx-auto flex flex-col items-center rounded-xl border-2 border-dashed border-slate-300 bg-white p-6 text-center text-slate-900 dark:border-slate-600"
        >
          <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
            Equipment Asset Tag
          </span>
          <h3 className="mt-1 text-lg font-bold text-slate-900">{printData.name}</h3>
          <p className="font-mono text-sm font-semibold text-indigo-600">{printData.code}</p>
          {(printData.manufacturer || printData.model || printData.serialNumber) && (
            <p className="mt-0.5 text-xs text-slate-600">
              {[printData.manufacturer, printData.model].filter(Boolean).join(" ")}
              {printData.serialNumber ? ` • S/N: ${printData.serialNumber}` : ""}
            </p>
          )}
          {(printData.category?.name || printData.site?.name) && (
            <p className="mt-0.5 text-[11px] text-slate-500">
              {[printData.category?.name, printData.site?.name].filter(Boolean).join(" • ")}
            </p>
          )}

          <div className="my-4 rounded-lg bg-white p-3 shadow-sm border border-slate-100">
            <QRCodeSVG value={printData.qrValue || ""} size={176} level="M" />
          </div>

          <p className="font-mono text-[10px] text-slate-400 break-all max-w-[240px]">
            {printData.qrValue}
          </p>
          {printData.issuedAt && (
            <p className="mt-1 text-[11px] text-slate-500">
              Issued: {formatDate(printData.issuedAt)}
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 print:hidden">
          <button type="button" onClick={onClose} className="btn btn-outline btn-sm">
            Close
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="btn btn-primary btn-sm inline-flex items-center gap-1.5"
          >
            <IconPrinter size={15} />
            <span>Print Label</span>
          </button>
        </div>
      </div>
    </ModalBasic>
  );
}
