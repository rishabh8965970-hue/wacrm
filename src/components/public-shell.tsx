import Link from "next/link";
import type { ReactNode } from "react";
import { BrandLogo } from "@/components/brand-logo";
import { PublicHeader } from "@/components/public-header";
import { PUBLIC_FOOTER_LINKS } from "@/components/public-nav";
import { BUSINESS_INFO } from "@/lib/business-info";

interface PublicShellProps {
  children: ReactNode;
  isAuthenticated?: boolean;
}

export function PublicShell({
  children,
  isAuthenticated = false,
}: PublicShellProps) {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-[#071426] text-white">
      <PublicHeader isAuthenticated={isAuthenticated} />

      <main className="min-w-0 flex-1 bg-white text-slate-900">{children}</main>

      <footer className="border-t border-white/10 bg-[#050f1d] text-slate-300">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <div className="flex flex-col justify-between gap-8 md:flex-row md:items-center">
            <div className="max-w-sm">
              <Link href="/" className="flex items-center gap-2.5">
                <BrandLogo className="h-7 w-7" />
                <span className="text-sm font-bold tracking-wide text-white">
                  ChatStack WhatsApp CRM
                </span>
              </Link>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-400">
                Official Meta WhatsApp Business Cloud API workspace for shared
                team inbox, bulk template broadcasts, sales pipelines, and
                AI-assisted automations.
              </p>
            </div>

            <div className="flex flex-wrap gap-x-5 gap-y-2.5 text-sm text-slate-300">
              {PUBLIC_FOOTER_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="hover:text-white"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </div>

          <div className="mt-8 flex flex-col justify-between gap-2 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
            <p>
              © {new Date().getFullYear()} {BUSINESS_INFO.brandName} — Operated by{" "}
              <span className="text-slate-200 font-medium">
                {BUSINESS_INFO.legalName}
              </span>{" "}
              ({BUSINESS_INFO.entityType}). All rights reserved.
            </p>
            <p>
              {BUSINESS_INFO.address} · Phone:{" "}
              <a
                href={BUSINESS_INFO.supportPhoneHref}
                className="text-slate-200 hover:underline"
              >
                {BUSINESS_INFO.supportPhoneDisplay}
              </a>{" "}
              · Email: {BUSINESS_INFO.supportEmail}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
