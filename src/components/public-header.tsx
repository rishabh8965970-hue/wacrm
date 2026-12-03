"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { PUBLIC_NAV_LINKS, type PublicNavLink } from "@/components/public-nav";

interface PublicHeaderProps {
  isAuthenticated?: boolean;
  navLinks?: readonly PublicNavLink[];
}

export function PublicHeader({
  isAuthenticated = false,
  navLinks = PUBLIC_NAV_LINKS,
}: PublicHeaderProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#071426]/95 text-white backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-1.5 px-3 sm:h-16 sm:gap-4 sm:px-6">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-1.5 sm:gap-2.5"
          onClick={() => setMobileOpen(false)}
        >
          <BrandLogo className="h-6 w-6 sm:h-8 sm:w-8" />
          <div className="flex flex-col leading-none">
            <span className="text-xs font-extrabold tracking-wide text-white sm:text-base">
              CHATSTACK
            </span>
            <span className="text-[8px] font-medium tracking-wider text-emerald-400 sm:text-[10px]">
              WHATSAPP CRM
            </span>
          </div>
        </Link>

        {/* Desktop inline links */}
        <nav
          aria-label="Public navigation"
          className="hidden items-center gap-4 text-xs font-medium text-slate-300 lg:flex xl:gap-5 xl:text-sm"
        >
          {navLinks.map((item) => {
            const isActive = item.href === pathname;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={
                  isActive
                    ? "whitespace-nowrap font-bold text-emerald-400"
                    : "whitespace-nowrap transition-colors hover:text-white"
                }
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          {isAuthenticated ? (
            <Link
              href="/dashboard"
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#22c55e] px-3 text-[11px] font-semibold text-[#04180c] shadow-lg shadow-emerald-500/20 transition-colors hover:bg-[#16a34a] hover:text-white sm:h-9 sm:px-5 sm:text-sm"
            >
              <span>Open Dashboard</span>
              <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex h-8 items-center whitespace-nowrap rounded-full border border-white/25 bg-white/5 px-2.5 text-[11px] font-medium text-white transition-colors hover:border-white/40 hover:bg-white/10 sm:h-9 sm:px-5 sm:text-sm"
              >
                Login
              </Link>
              <Link
                href="/signup"
                className="inline-flex h-8 items-center whitespace-nowrap rounded-full bg-[#22c55e] px-2.5 text-[11px] font-bold text-[#04180c] shadow-lg shadow-emerald-500/20 transition-colors hover:bg-[#16a34a] hover:text-white sm:h-9 sm:px-5 sm:text-sm"
              >
                Get Started Free
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-200 transition-colors hover:bg-white/10 hover:text-white sm:h-9 sm:w-9 lg:hidden"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile & tablet tri-line dropdown menu */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-white/10 bg-[#05101f]/98 px-3.5 py-3 lg:hidden"
        >
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-2">
            {navLinks.map((item) => {
              const isActive = item.href === pathname;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={
                    isActive
                      ? "rounded-xl border border-emerald-400/60 bg-emerald-500/20 px-3 py-2 text-xs font-semibold text-emerald-300"
                      : "rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
                  }
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
