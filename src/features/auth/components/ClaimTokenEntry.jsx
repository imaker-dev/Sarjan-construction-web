import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, KeyRound } from "lucide-react";
import { ROUTES } from "@constants/routes";

/**
 * Extracts a raw token if the user pastes either a plain token string
 * or a full invite/claim URL containing `?token=...` (or `#token=...`).
 */
function parseClaimToken(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "";
  try {
    const url = new URL(trimmed);
    const fromQuery =
      url.searchParams.get("claimCode") || url.searchParams.get("token");
    if (fromQuery) return fromQuery.trim();
    const hashParams = new URLSearchParams(url.hash.replace(/^#/, ""));
    const fromHash = hashParams.get("claimCode") || hashParams.get("token");
    if (fromHash) return fromHash.trim();
  } catch {
    // Not a URL — treat as raw token string.
  }
  return trimmed;
}

export default function ClaimTokenEntry() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState("company"); // "company" | "employee"
  const [value, setValue] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    const token = parseClaimToken(value);
    if (!token) {
      setError("Please paste your invite or claim token.");
      return;
    }
    setError("");
    const target =
      mode === "company" ? ROUTES.COMPANIES.VERIFY : ROUTES.EMPLOYEES.VERIFY;
    const paramName = mode === "company" ? "claimCode" : "token";
    navigate(`${target}?${paramName}=${encodeURIComponent(token)}`);
  };

  if (!open) {
    return (
      <div className="mt-6 border-t border-slate-100 pt-5 text-center dark:border-slate-800">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-600 transition-colors hover:text-primary-700 hover:underline dark:text-primary-400 dark:hover:text-primary-300"
        >
          <KeyRound size={14} />
          <span>Have an invite / claim token?</span>
        </button>
      </div>
    );
  }

  return (
    <div className="motion-popover-enter mt-6 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-700/60 dark:bg-slate-800/40">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
          <KeyRound size={14} className="text-primary-500" />
          <span>Claim Account with Token</span>
        </span>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setError("");
          }}
          className="text-[11px] font-medium text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
        >
          Cancel
        </button>
      </div>

      <div className="mb-3 grid grid-cols-2 gap-1 rounded-lg bg-slate-200/60 p-0.5 dark:bg-slate-900/50">
        {[
          { id: "company", label: "Company Admin" },
          { id: "employee", label: "Employee" },
        ].map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => setMode(opt.id)}
            className={`rounded-md px-2 py-1.5 text-[11.5px] font-semibold transition-colors ${
              mode === opt.id
                ? "bg-white text-slate-900 shadow-xs dark:bg-[#1C2536] dark:text-white"
                : "text-slate-500 hover:text-slate-700 dark:text-slate-400"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-2.5">
        <input
          type="text"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError("");
          }}
          placeholder="Paste token or full invite link..."
          aria-label="Claim token or invite link"
          className="form-input form-sm w-full rounded-lg bg-white text-xs dark:bg-[#0B1120]"
        />
        {error && (
          <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
            {error}
          </p>
        )}
        <button
          type="submit"
          className="btn btn-primary btn-sm inline-flex w-full items-center justify-center gap-1.5"
        >
          <span>Continue to Verification</span>
          <ArrowRight size={14} />
        </button>
      </form>
    </div>
  );
}
