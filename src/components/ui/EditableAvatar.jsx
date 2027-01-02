import { useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";
import Avatar from "./Avatar";
import employeeApi from "@store/api/employee.api";
import { extractApiError } from "@utils/error.handlers";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

/**
 * Circular avatar with optional click-to-upload overlay.
 * Uploads a PHOTO document via employee documents API (auto-verified server-side).
 */
export default function EditableAvatar({
  employeeId,
  name = "User",
  src,
  size = 64,
  canEdit = false,
  onUploaded,
  className = "",
  style,
}) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !employeeId) return;

    if (!ALLOWED_TYPES.has(file.type)) {
      toast.error("Please select a JPEG, PNG, WEBP, or GIF image.");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("Profile picture must be 10 MB or less.");
      return;
    }

    const formData = new FormData();
    formData.append("documentType", "PHOTO");
    formData.append("title", "Profile Picture");
    formData.append("file", file);

    setUploading(true);
    try {
      await employeeApi.uploadEmployeeDocumentApi({ id: employeeId, formData });
      toast.success("Profile picture updated.");
      onUploaded?.();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to upload profile picture."));
    } finally {
      setUploading(false);
    }
  };

  if (!canEdit || !employeeId) {
    return (
      <Avatar
        name={name}
        src={src || undefined}
        size={size}
        className={className}
        style={style}
      />
    );
  }

  return (
    <div
      className={`group relative shrink-0 ${className}`}
      style={{
        width: size,
        height: size,
        minWidth: size,
        minHeight: size,
        ...style,
      }}
    >
      <Avatar
        name={name}
        src={src || undefined}
        size={size}
        style={{
          width: "100%",
          height: "100%",
          minWidth: 0,
          minHeight: 0,
        }}
      />

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        aria-label="Upload profile picture"
        title="Change profile picture"
        className="absolute inset-0 flex cursor-pointer items-center justify-center rounded-full bg-slate-950/0 text-white opacity-0 transition-all duration-150 hover:bg-slate-950/55 hover:opacity-100 focus:bg-slate-950/55 focus:opacity-100 disabled:opacity-100"
      >
        {uploading ? (
          <Loader2 size={Math.max(16, Math.round(size * 0.3))} className="animate-spin" />
        ) : (
          <Camera size={Math.max(16, Math.round(size * 0.3))} />
        )}
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleFileChange}
        className="hidden"
      />
    </div>
  );
}
