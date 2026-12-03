"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";

export interface PublicNavLink {
  href: string;
  label: string;
}

interface PublicHeaderProps {
  isAuthenticated?: boolean;
  navLinks: readonly PublicNavLink[];
}

export function PublicHeader({
  isAuthenticated = false,
  navLinks,
}: PublicHeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#071426]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3.5 sm:gap-4 sm:px-6">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 sm:gap-2.5"
          onClick={() => setMobileOpen(false)}
        >
          <BrandLogo className="h-7 w-7 sm:h-8 sm:w-8" />
          <div className="flex flex-col leading-none">
            <span className="text-sm font-extrabold tracking-wide text-white sm:text-base">
              CHATSTACK
            </span>
            <span className="text-[9px] font-medium tracking-wider text-emerald-400 sm:text-[10px]">
              WHATSAPP CRM
            </span>
          </div>
        </Link>

        <nav
          aria-label="Public navigation"
          className="hidden items-center gap-6 text-sm font-medium text-slate-300 md:flex"
        >
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap transition-colors hover:text-white"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          {isAuthenticated ? (
            <Link
              href="/dashboard"
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#22c55e] px-3.5 text-xs font-semibold text-[#04180c] shadow-lg shadow-emerald-500/20 transition-colors hover:bg-[#16a34a] hover:text-white sm:px-5 sm:text-sm"
            >
              <span className="sm:hidden">Dashboard</span>
              <span className="hidden sm:inline">Open Dashboard</span>
              <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex h-9 items-center whitespace-nowrap rounded-full border border-white/25 bg-white/5 px-3.5 text-xs font-medium text-white transition-colors hover:border-white/40 hover:bg-white/10 sm:px-5 sm:text-sm"
              >
                Login
              </Link>
              <Link
                href="/signup"
                className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#22c55e] px-3.5 text-xs font-semibold text-[#04180c] shadow-lg shadow-emerald-500/20 transition-colors hover:bg-[#16a34a] hover:text-white sm:px-5 sm:text-sm"
              >
                <span className="sm:hidden">Get Started</span>
                <span className="hidden sm:inline">Get Started Free</span>
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-200 transition-colors hover:bg-white/10 hover:text-white md:hidden"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-white/10 bg-[#071426] px-4 py-4 md:hidden">
          <nav
            aria-label="Mobile navigation"
            className="grid grid-cols-2 gap-2"
          >
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {!isAuthenticated && (
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/10 pt-3">
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-white/20 bg-white/5 text-sm font-semibold text-white hover:bg-white/10"
              >
                Login
              </Link>
              <Link
                href="/signup"
                onClick={() => setMobileOpen(false)}
                className="inline-flex h-10 items-center justify-center gap-1 rounded-xl bg-[#22c55e] text-sm font-bold text-[#04180c] hover:bg-[#16a34a] hover:text-white"
              >
                Start Free
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
