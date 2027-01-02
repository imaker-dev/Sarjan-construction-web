import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { IconDroplet, IconExternalLink, IconLock } from "@tabler/icons-react";
import DataTable from "@components/ui/DataTable";
import StatusBadge from "@components/ui/StatusBadge";
import { MediaPreviewGallery } from "@components/ui/MediaPreview";
import machineryFuelApi from "@store/api/machineryFuel.api";
import useAccess from "@hooks/useAccess";
import { PERMISSIONS } from "@constants/permissions";
import { ROUTES } from "@constants/routes";
import { extractList } from "@utils/api.utils";
import { extractApiError } from "@utils/error.handlers";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";
import { FUEL_ACK_TONES, formatLitres } from "../fuel.constants";

export default function MachineFuelTab({ machineId }) {
  const { can } = useAccess();
  const canReadFuel = can({
    permissions: [PERMISSIONS.MACHINERY.FUEL_READ, PERMISSIONS.MACHINERY.FUEL_MANAGE],
  });
  const [fills, setFills] = useState([]);
  const [loading, setLoading] = useState(canReadFuel);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!machineId || !canReadFuel) return undefined;
    let cancelled = false;
    machineryFuelApi
      .listMachineFillsApi({ machineId, params: { limit: 50 } })
      .then((res) => {
        if (!cancelled) {
          setFills(extractList(res.data, "items"));
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(extractApiError(err, "Failed to load fuel fill history"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [machineId, canReadFuel]);

  const columns = [
    {
      key: "sourceType",
      header: "Source",
      render: (f) => (
        <StatusBadge
          label={formatText(f.sourceType || "SITE_STORAGE")}
          tone={f.sourceType === "EXTERNAL_VENDOR" ? "amber" : "indigo"}
          size="xs"
        />
      ),
    },
    {
      key: "qty",
      header: "Quantity",
      align: "right",
      render: (f) => (
        <span className="text-xs font-semibold tabular-nums">
          {formatLitres(f.quantityLitres)}
        </span>
      ),
    },
    {
      key: "dispensedAt",
      header: "Filled At",
      render: (f) => (
        <span className="text-xs tabular-nums">
          {f.dispensedAt ? formatDate(f.dispensedAt) : "—"}
        </span>
      ),
    },
    {
      key: "meter",
      header: "Hour Meter",
      align: "right",
      render: (f) => (
        <span className="text-xs tabular-nums">
          {f.hourMeterReading != null ? `${Number(f.hourMeterReading).toLocaleString()} hrs` : "—"}
        </span>
      ),
    },
    {
      key: "ack",
      header: "Ack",
      render: (f) =>
        f.acknowledgement ? (
          <StatusBadge
            label={formatText(f.acknowledgement)}
            tone={FUEL_ACK_TONES[f.acknowledgement] || "slate"}
            size="xs"
          />
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: "evidence",
      header: "Media",
      render: (f) => {
        const items = [
          f.hourMeterPhotoDocument && { ...f.hourMeterPhotoDocument, label: "Hour Meter" },
          f.odometerPhotoDocument && { ...f.odometerPhotoDocument, label: "Odometer" },
          f.fullTankEvidenceDocument && { ...f.fullTankEvidenceDocument, label: "Full Tank" },
          f.preFillLevelPhotoDocument && { ...f.preFillLevelPhotoDocument, label: "Pre-Fill" },
          f.postFillLevelPhotoDocument && { ...f.postFillLevelPhotoDocument, label: "Post-Fill" },
          ...(Array.isArray(f.photoDocuments) ? f.photoDocuments : []),
          ...(Array.isArray(f.dispenserPhotoDocuments) ? f.dispenserPhotoDocuments : []),
        ].filter((d) => Boolean(d?.url));
        if (!items.length) return <span className="text-xs text-slate-400">—</span>;
        return (
          <div className="min-w-[140px]">
            <MediaPreviewGallery items={items} size="sm" columnsClass="grid-cols-2" />
          </div>
        );
      },
    },
  ];

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <IconDroplet size={17} className="text-indigo-500" />
          <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
            Fuel & Diesel Fill History
          </h3>
        </div>
        {canReadFuel && (
          <Link
            to={ROUTES.MACHINERY.FUEL_REQUESTS_DISPENSE}
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            <span>Open Requests &amp; Dispense</span>
            <IconExternalLink size={13} />
          </Link>
        )}
      </div>

      {!canReadFuel ? (
        <div className="flex items-center gap-3 rounded-lg bg-slate-50/70 p-4 text-xs text-slate-600 dark:bg-slate-800/35 dark:text-slate-300">
          <IconLock size={16} className="shrink-0 text-slate-400" />
          <span>
            You do not have <code className="font-mono">MACHINERY_FUEL_READ</code> permission for this machine&apos;s fuel history.
          </span>
        </div>
      ) : (
        <>
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              {error}
            </div>
          )}

          <DataTable
            columns={columns}
            data={fills}
            loading={loading}
            empty={{
              icon: IconDroplet,
              title: "No Fuel Fills Recorded",
              description: "Site storage dispenses and external vendor fills will appear here.",
            }}
          />
        </>
      )}
    </section>
  );
}
