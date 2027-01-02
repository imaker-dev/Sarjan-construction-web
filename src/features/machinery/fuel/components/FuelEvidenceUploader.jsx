import { useState } from "react";
import { IconTrash, IconUpload } from "@tabler/icons-react";
import { toast } from "sonner";
import MediaPreview from "@components/ui/MediaPreview";
import machineryFuelApi from "@store/api/machineryFuel.api";
import { extractApiError } from "@utils/error.handlers";

const ACCEPT_ATTR = "image/jpeg,image/png,image/webp,image/gif,application/pdf";

export default function FuelEvidenceUploader({
  label = "Evidence / Photos (Optional)",
  siteId,
  value = [],
  onChange,
  multiple = true,
  disabled = false,
}) {
  const [uploading, setUploading] = useState(false);

  const handleFiles = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length || disabled) return;

    setUploading(true);
    try {
      const uploaded = [];
      for (const file of files) {
        const res = await machineryFuelApi.uploadFuelMediaApi({ file, siteId });
        const data = res?.data?.data ?? res?.data;
        if (data?.documentId) {
          uploaded.push({
            documentId: data.documentId,
            fileName: data.fileName || file.name,
            url: data.url || null,
            contentType: data.contentType || file.type,
          });
        }
      }
      if (uploaded.length > 0) {
        const next = multiple ? [...value, ...uploaded] : [uploaded[uploaded.length - 1]];
        onChange?.(next);
        toast.success(
          uploaded.length === 1 ? "File uploaded" : `${uploaded.length} files uploaded`
        );
      }
    } catch (err) {
      toast.error(extractApiError(err, "Failed to upload evidence file"));
    } finally {
      setUploading(false);
    }
  };

  const removeItem = (docId) => {
    onChange?.(value.filter((item) => item.documentId !== docId));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
          {label}
        </span>
        <label
          className={`btn btn-outline btn-xs inline-flex cursor-pointer items-center gap-1.5 ${
            uploading || disabled ? "pointer-events-none opacity-50" : ""
          }`}
        >
          <IconUpload size={13} />
          <span>{uploading ? "Uploading..." : "Attach File"}</span>
          <input
            type="file"
            accept={ACCEPT_ATTR}
            multiple={multiple}
            disabled={uploading || disabled}
            onChange={handleFiles}
            className="hidden"
          />
        </label>
      </div>

      {value.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {value.map((doc) => (
            <div key={doc.documentId} className="relative">
              <MediaPreview
                url={doc.url}
                fileName={doc.fileName}
                contentType={doc.contentType}
                size="sm"
              />
              {!disabled && (
                <button
                  type="button"
                  onClick={() => removeItem(doc.documentId)}
                  aria-label="Remove attachment"
                  className="absolute right-1.5 top-1.5 rounded-md bg-slate-900/75 p-1 text-white shadow hover:bg-rose-600"
                >
                  <IconTrash size={12} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
