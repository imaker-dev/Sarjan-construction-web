import {
  IconCheck,
  IconFileText,
  IconPlus,
  IconStar,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import StatusBadge from "@components/ui/StatusBadge";
import machineryApi from "@store/api/machinery.api";
import { formatDate } from "@utils/date.utils";
import { formatText } from "@utils/text.utils";

export default function MachineEvidenceTab({
  machine,
  canManage,
  canReview,
  isDraftOrReturned,
  onRunAction,
  onOpenPhotoModal,
  onOpenDocModal,
  onSelectPhotoDelete,
  onOpenActionModal,
}) {
  return (
    <div className="space-y-6">
      {/* Photos */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536]">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
            Machine Photos
          </h3>
          {canManage && isDraftOrReturned && (
            <button
              type="button"
              onClick={onOpenPhotoModal}
              className="btn btn-primary btn-xs inline-flex items-center gap-1"
            >
              <IconPlus size={14} />
              <span>Upload Photo</span>
            </button>
          )}
        </div>
        {!machine.photos?.length ? (
          <p className="text-xs text-slate-400">No photos attached yet.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {machine.photos.map((p) => (
              <div
                key={p.id}
                className="overflow-hidden rounded-xl bg-slate-50/70 text-xs dark:bg-slate-800/35"
              >
                {p.url && (
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group relative block"
                  >
                    <img
                      src={p.url}
                      alt={p.caption || "Machine Photo"}
                      className="h-44 w-full object-cover transition-transform group-hover:scale-[1.02]"
                    />
                    {p.isPrimary && (
                      <span className="absolute left-2 top-2 rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white shadow">
                        Primary
                      </span>
                    )}
                  </a>
                )}
                <div className="flex items-center justify-between gap-2 p-3">
                  <div className="min-w-0">
                    <span className="block truncate font-semibold">
                      {p.caption || "Machine Photo"}
                    </span>
                    <span className="block text-[11px] text-slate-400 tabular-nums">
                      {p.attachedAt ? formatDate(p.attachedAt) : "—"}
                    </span>
                  </div>
                  {canManage && isDraftOrReturned && (
                    <div className="flex shrink-0 items-center gap-1">
                      {!p.isPrimary && (
                        <button
                          type="button"
                          title="Set as primary photo"
                          aria-label="Set as primary photo"
                          onClick={() =>
                            onRunAction(
                              machineryApi.setPrimaryPhotoApi,
                              { id: machine.id, photoId: p.id },
                              "Primary photo updated",
                            )
                          }
                          className="rounded p-1.5 text-amber-500 hover:bg-amber-50"
                        >
                          <IconStar size={14} />
                        </button>
                      )}
                      <button
                        type="button"
                        title="Remove photo"
                        aria-label="Remove photo"
                        onClick={() => onSelectPhotoDelete(p)}
                        className="rounded p-1.5 text-rose-500 hover:bg-rose-50"
                      >
                        <IconTrash size={14} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Documents */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700/60 dark:bg-[#1C2536]">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-[15px] font-semibold text-slate-800 dark:text-white">
            Compliance &amp; Ownership Documents
          </h3>
          {canManage && isDraftOrReturned && (
            <button
              type="button"
              onClick={onOpenDocModal}
              className="btn btn-primary btn-xs inline-flex items-center gap-1"
            >
              <IconPlus size={14} />
              <span>Upload Document</span>
            </button>
          )}
        </div>
        {!machine.documents?.length ? (
          <p className="text-xs text-slate-400">No documents attached yet.</p>
        ) : (
          <div className="space-y-2.5">
            {machine.documents.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50/70 p-3 text-xs dark:bg-slate-800/35"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <IconFileText size={18} className="shrink-0 text-primary-500" />
                  <div className="min-w-0">
                    <span className="block font-semibold wrap-anywhere">
                      {doc.documentType?.name ||
                        (doc.documentTypeKey
                          ? formatText(doc.documentTypeKey)
                          : "Compliance Document")}
                    </span>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      {doc.documentNumber && (
                        <span className="font-mono">No: {doc.documentNumber}</span>
                      )}
                      {doc.issueDate && (
                        <span className="tabular-nums">
                          Issued: {formatDate(doc.issueDate)}
                        </span>
                      )}
                      {doc.expiryDate && (
                        <span className="tabular-nums">
                          Expires: {formatDate(doc.expiryDate)}
                        </span>
                      )}
                      {doc.remarks && (
                        <span className="wrap-anywhere">• {doc.remarks}</span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {doc.url && (
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-outline btn-xs"
                    >
                      View
                    </a>
                  )}
                  <StatusBadge
                    label={formatText(doc.verificationStatus || "PENDING")}
                    tone={
                      doc.verificationStatus === "VERIFIED"
                        ? "emerald"
                        : doc.verificationStatus === "REJECTED"
                          ? "rose"
                          : "amber"
                    }
                    size="xs"
                  />
                  {canReview && doc.verificationStatus !== "VERIFIED" && (
                    <>
                      <button
                        type="button"
                        title="Verify document"
                        aria-label="Verify document"
                        onClick={() =>
                          onRunAction(
                            machineryApi.verifyDocumentApi,
                            {
                              id: machine.id,
                              docId: doc.id,
                              expectedVersion: doc.version ?? 0,
                            },
                            "Document verified",
                          )
                        }
                        className="btn btn-outline btn-xs text-emerald-600"
                      >
                        <IconCheck size={13} />
                      </button>
                      <button
                        type="button"
                        title="Reject document"
                        aria-label="Reject document"
                        onClick={() =>
                          onOpenActionModal({
                            type: "rejectDoc",
                            targetId: doc.id,
                            docVersion: doc.version ?? 0,
                            text: "",
                          })
                        }
                        className="btn btn-outline btn-xs text-rose-500"
                      >
                        <IconX size={13} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
