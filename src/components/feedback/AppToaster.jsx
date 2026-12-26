import { Toaster } from "sonner";
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconCircleX,
  IconInfoCircle,
} from "@tabler/icons-react";

/**
 * Centralized toast notification host following the ERP notification design:
 * - Distinct color-coded icons for Success, Info, Warning, Error
 * - Consistent bottom-right corner placement (never covers headers/breadcrumbs)
 * - Always-accessible top-right close button
 * - Crisp inline action/cancel button slots
 */
export default function AppToaster() {
  return (
    <Toaster
      position="bottom-right"
      closeButton
      visibleToasts={4}
      gap={10}
      expand={false}
      duration={4500}
      icons={{
        success: <IconCircleCheck size={18} stroke={2} className="text-emerald-400" />,
        info: <IconInfoCircle size={18} stroke={2} className="text-sky-400" />,
        warning: <IconAlertTriangle size={18} stroke={2} className="text-amber-400" />,
        error: <IconCircleX size={18} stroke={2} className="text-rose-400" />,
      }}
      toastOptions={{
        classNames: {
          toast: "sarjan-toast",
          title: "sarjan-toast-title",
          description: "sarjan-toast-description",
          icon: "sarjan-toast-icon",
          actionButton: "sarjan-toast-action",
          cancelButton: "sarjan-toast-cancel",
          closeButton: "sarjan-toast-close",
        },
      }}
    />
  );
}
