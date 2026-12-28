import Avatar from "@components/ui/Avatar";
import { IconPower } from "@tabler/icons-react";
import { formatText } from "@utils/text.utils";
import { useSelector } from "react-redux";

function SidebarFooter({ collapsed, onLogout }) {
  const { meData } = useSelector((state) => state.auth);
  const { displayName, role } = meData || {};
  const formattedRole = role ? formatText(role) : "Member";

  return (
    <div className="shrink-0 border-t border-slate-200/80 px-3.5 py-2.5 dark:border-white/[0.08]">
      <div
        className={`flex items-center transition-all duration-200 ${
          collapsed ? "justify-center" : "gap-2.5"
        }`}
      >
        <Avatar name={displayName || "Guest"} size={32} />

        {!collapsed && (
          <>
            <div className="min-w-0 flex-1 overflow-hidden">
              <p className="truncate text-[13px] font-semibold leading-tight text-slate-800 dark:text-white">
                {displayName || "Guest"}
              </p>

              <p
                className="truncate text-[11px] leading-tight text-slate-500 dark:text-slate-400"
                title={formattedRole}
              >
                {formattedRole}
              </p>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="shrink-0 rounded-md p-1.5 text-slate-400 transition-colors duration-150 hover:bg-slate-100 hover:text-primary-600 dark:text-slate-400 dark:hover:bg-white/[0.08] dark:hover:text-white"
              aria-label="Logout"
              title="Logout"
            >
              <IconPower className="h-[16px] w-[16px]" strokeWidth={1.85} />
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default SidebarFooter;
