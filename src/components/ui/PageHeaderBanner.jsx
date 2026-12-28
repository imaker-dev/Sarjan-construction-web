import { formatText } from "@utils/text.utils";
import { House } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import Breadcrumbs from "./Breadcrumbs";

const DEFAULT_BANNER = "/Images/breadcrumb.webp";

/**
 * Longest-prefix route map for per-page header illustrations.
 * Any page can still override via the `image` prop (or pass `image={null}` to hide).
 */
const BANNER_BY_ROUTE = [
  // Machinery — specific hubs first (longest match wins)
  { prefix: "/machinery/fuel", image: "/Images/banner-machine-fuel.webp" },
  { prefix: "/machinery/availability", image: "/Images/banner-machine-booking.webp" },
  { prefix: "/machinery/schedule-week", image: "/Images/banner-machine-booking.webp" },
  { prefix: "/machinery/requests", image: "/Images/banner-machine-booking.webp" },
  { prefix: "/machinery/allocations", image: "/Images/banner-machine-booking.webp" },
  { prefix: "/machinery/oversight", image: "/Images/banner-machine-booking.webp" },
  { prefix: "/machinery/inspections", image: "/Images/banner-machine-health.webp" },
  { prefix: "/machinery/competency-clearance", image: "/Images/banner-machine-health.webp" },
  { prefix: "/machinery/setup/categories", image: "/Images/banner-machine-health.webp" },
  { prefix: "/machinery-health", image: "/Images/banner-machine-health.webp" },
  { prefix: "/machinery-categories", image: "/Images/banner-machine-health.webp" },
  { prefix: "/machinery-providers", image: "/Images/banner-machinery.webp" },
  { prefix: "/machinery", image: "/Images/banner-machinery.webp" },

  // Core ERP Modules
  { prefix: "/projects", image: "/Images/banner-projects.webp" },
  { prefix: "/sites", image: "/Images/banner-sites.webp" },
  { prefix: "/departments", image: "/Images/banner-departments.webp" },
  { prefix: "/schedules", image: "/Images/banner-schedules.webp" },
  { prefix: "/employees", image: "/Images/banner-employees.webp" },
  { prefix: "/labour", image: "/Images/banner-labour.webp" },
  { prefix: "/contractors", image: "/Images/banner-labour.webp" },
  { prefix: "/attendance", image: "/Images/banner-attendance.webp" },
  { prefix: "/policies", image: "/Images/banner-attendance.webp" },
  { prefix: "/daily-reports", image: "/Images/banner-daily-reports.webp" },
  { prefix: "/leave", image: "/Images/banner-leave.webp" },
  { prefix: "/safety", image: "/Images/banner-safety.webp" },
  { prefix: "/tvt", image: "/Images/banner-tvt.webp" },
  { prefix: "/site-wallet", image: "/Images/banner-wallet.webp" },
  { prefix: "/finance/wallets", image: "/Images/banner-wallet.webp" },
  { prefix: "/themes", image: "/Images/banner-themes.webp" },
];

function resolveBannerImage(pathname) {
  let best = null;
  for (const entry of BANNER_BY_ROUTE) {
    if (pathname === entry.prefix || pathname.startsWith(`${entry.prefix}/`)) {
      if (!best || entry.prefix.length > best.prefix.length) {
        best = entry;
      }
    }
  }
  return best?.image ?? DEFAULT_BANNER;
}

export default function PageHeaderBanner({
  title,
  description = "",
  breadcrumbs,
  image,
  imageAlt = "",
  className = "",
}) {
  const { pathname } = useLocation();
  const segments = pathname.split("/").filter(Boolean);
  const showHomeIcon = segments.length >= 2;
  const resolvedImage = image === undefined ? resolveBannerImage(pathname) : image;

  return (
    <section
      data-page-banner="true"
      className={`
        relative h-[70px] overflow-hidden rounded-md
        bg-gradient-to-r
        from-primary-100 via-primary-50 to-secondary-100
        dark:from-primary-950 dark:via-primary-950 dark:to-secondary-950
        sm:h-[76px]
        md:h-[80px] md:rounded-xl
        lg:h-[82px]
        ${className}
      `}
    >
      {/* Content */}
      <div
        className="
          relative z-10 flex h-full max-w-[72%] flex-col justify-center
          px-4
          sm:max-w-[68%] sm:px-5
          md:px-6
          lg:px-7
        "
      >
        {/* Title */}
        <h1
          className="
            truncate text-base font-semibold tracking-tight
            text-slate-800
            dark:text-white
            sm:text-lg
            md:text-xl
          "
        >
          {title}
        </h1>

        {/* Description / Breadcrumb */}
        {Array.isArray(breadcrumbs) && breadcrumbs.length > 0 ? (
          <Breadcrumbs items={breadcrumbs} className="mt-1" />
        ) : description ? (
          <p
            className="
              mt-0.5 truncate
              text-[11px] leading-4
              text-slate-600
              dark:text-slate-300
              sm:text-xs
              md:text-sm
            "
          >
            {description}
          </p>
        ) : (
          <nav aria-label="Breadcrumb" className="mt-0.5">
            <ol
              className="
                flex flex-wrap items-center gap-x-1.5
                text-[11px]
                sm:text-xs
                md:text-sm
              "
            >
              {/* Dashboard */}
              <li>
                <NavLink
                  to="/dashboard"
                  className="
                    text-slate-600
                    transition-colors
                    hover:text-primary-600
                    dark:text-slate-400
                    dark:hover:text-primary-300
                  "
                >
                  {showHomeIcon ? (
                    <House size={15} strokeWidth={2} />
                  ) : (
                    "Dashboard"
                  )}
                </NavLink>
              </li>

              {/* Current Route */}
              {segments.map((segment, index) => {
                const path = `/${segments.slice(0, index + 1).join("/")}`;
                const isLast = index === segments.length - 1;

                return (
                  <li key={path} className="flex min-w-0 items-center gap-1.5">
                    {/* Separator */}
                    <span
                      className="
                        text-slate-400
                        dark:text-slate-600
                      "
                      aria-hidden="true"
                    >
                      •
                    </span>

                    {isLast ? (
                      <span
                        className="
                          max-w-[120px]
                          truncate
                          text-slate-700
                          dark:text-slate-200
                          sm:max-w-[180px]
                        "
                        aria-current="page"
                      >
                        {formatText(segment)}
                      </span>
                    ) : (
                      <NavLink
                        to={path}
                        className="
                          text-slate-600
                          transition-colors
                          hover:text-primary-600
                          dark:text-slate-400
                          dark:hover:text-primary-300
                        "
                      >
                        {formatText(segment)}
                      </NavLink>
                    )}
                  </li>
                );
              })}
            </ol>
          </nav>
        )}
      </div>

      {/* Illustration */}
      {resolvedImage && (
        <div
          className="
            pointer-events-none
            absolute bottom-0 right-2
            h-[58px] w-[85px]
            sm:right-3
            sm:h-[65px] sm:w-[105px]
            md:right-5
            md:h-[72px] md:w-[125px]
            lg:right-6
            lg:h-[76px] lg:w-[140px]
          "
          aria-hidden={!imageAlt}
        >
          <img
            src={resolvedImage}
            alt={imageAlt}
            className="
              h-full
              w-full
              object-contain
              object-right-bottom
            "
          />
        </div>
      )}
    </section>
  );
}
