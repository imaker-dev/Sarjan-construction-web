import { Link, useLocation } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { ROUTES } from "@constants/routes";
import { LEGAL_INFO } from "../legal.constants";

const NAV_LINKS = [
  { label: "Privacy Policy", to: ROUTES.LEGAL.PRIVACY_POLICY },
  { label: "Terms & Conditions", to: ROUTES.LEGAL.TERMS },
  { label: "Account Deletion", to: ROUTES.LEGAL.ACCOUNT_DELETION },
];

export default function LegalDocumentLayout({ title, subtitle, children }) {
  const { pathname } = useLocation();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
        {/* Minimal Brand Header (no sidebar / no app navbar) */}
        <header className="mb-8 border-b border-slate-200 pb-6 dark:border-slate-800">
          <div className="mb-4 flex items-center gap-2.5 text-sm font-semibold text-violet-600 dark:text-violet-400">
            <ShieldCheck className="h-5 w-5 shrink-0" />
            <span>{LEGAL_INFO.appName}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {subtitle}
            </p>
          )}
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Last updated: {LEGAL_INFO.lastUpdated} &middot; Effective for Android,
            iOS, and Web
          </p>
        </header>

        {/* Document Content */}
        <main className="space-y-7 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
          {children}
        </main>

        {/* Minimal Cross-Links Footer */}
        <footer className="mt-12 border-t border-slate-200 pt-6 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <nav
            aria-label="Legal documents"
            className="flex flex-wrap items-center gap-x-5 gap-y-2"
          >
            {NAV_LINKS.map((item) => {
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={
                    active
                      ? "font-semibold text-violet-600 dark:text-violet-400"
                      : "hover:text-slate-900 dark:hover:text-white"
                  }
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <p className="mt-4">
            &copy; {new Date().getFullYear()} {LEGAL_INFO.companyName}. All rights
            reserved.
          </p>
        </footer>
      </div>
    </div>
  );
}

export function LegalSection({ title, children }) {
  return (
    <section className="space-y-2.5">
      <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
        {title}
      </h2>
      {children}
    </section>
  );
}
