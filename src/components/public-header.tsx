"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";

export interface PublicNavLink {
  href: string;
  label: string;
}

export const PUBLIC_NAV_LINKS: readonly PublicNavLink[] = [
  { href: "/", label: "Home" },
  { href: "/#features", label: "Features" },
  { href: "/#solutions", label: "Solutions" },
  { href: "/pricing", label: "Pricing" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/refund-policy", label: "Refund Policy" },
  { href: "/contact", label: "Contact" },
];

export const PUBLIC_FOOTER_LINKS: readonly PublicNavLink[] = [
  { href: "/", label: "Home" },
  { href: "/pricing", label: "Pricing" },
  { href: "/login", label: "Login" },
  { href: "/signup", label: "Get Started Free" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
  { href: "/refund-policy", label: "Refund Policy" },
  { href: "/contact", label: "Contact" },
];

interface PublicHeaderProps {
  isAuthenticated?: boolean;
  variant?: "dark" | "light";
  navLinks?: readonly PublicNavLink[];
}

export function PublicHeader({
  isAuthenticated = false,
  variant = "dark",
  navLinks = PUBLIC_NAV_LINKS,
}: PublicHeaderProps) {
  const pathname = usePathname();
  const isLight = variant === "light";

  return (
    <header
      className={
        isLight
          ? "sticky top-0 z-30 border-b border-emerald-100 bg-white/95 text-slate-900 backdrop-blur-md"
          : "sticky top-0 z-30 border-b border-white/10 bg-[#071426]/95 text-white backdrop-blur-md"
      }
    >
      {/* Row 1: Brand Logo + Single-Line Auth/Dashboard Actions */}
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:h-16 sm:gap-4 sm:px-6">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-1.5 sm:gap-2.5"
        >
          <BrandLogo className="h-6 w-6 sm:h-8 sm:w-8" />
          <div className="flex flex-col leading-none">
            <span
              className={
                isLight
                  ? "text-xs font-extrabold tracking-wide text-slate-900 sm:text-base"
                  : "text-xs font-extrabold tracking-wide text-white sm:text-base"
              }
            >
              CHATSTACK
            </span>
            <span
              className={
                isLight
                  ? "text-[8px] font-semibold tracking-wider text-emerald-600 sm:text-[10px]"
                  : "text-[8px] font-medium tracking-wider text-emerald-400 sm:text-[10px]"
              }
            >
              WHATSAPP CRM
            </span>
          </div>
        </Link>

        {/* Desktop inline links */}
        <nav
          aria-label="Public navigation"
          className={
            isLight
              ? "hidden items-center gap-4 text-xs font-medium text-slate-600 lg:flex xl:gap-5 xl:text-sm"
              : "hidden items-center gap-4 text-xs font-medium text-slate-300 lg:flex xl:gap-5 xl:text-sm"
          }
        >
          {navLinks.map((item) => {
            const isActive = item.href === pathname;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={
                  isLight
                    ? isActive
                      ? "whitespace-nowrap font-bold text-emerald-700"
                      : "whitespace-nowrap transition-colors hover:text-emerald-700"
                    : isActive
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
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#22c55e] px-3.5 text-xs font-semibold text-[#04180c] shadow-lg shadow-emerald-500/20 transition-colors hover:bg-[#16a34a] hover:text-white sm:h-9 sm:px-5 sm:text-sm"
            >
              <span>Open Dashboard</span>
              <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className={
                  isLight
                    ? pathname === "/login"
                      ? "inline-flex h-8 items-center whitespace-nowrap rounded-full border border-emerald-500 bg-emerald-50 px-3 text-[11px] font-bold text-emerald-700 sm:h-9 sm:px-5 sm:text-sm"
                      : "inline-flex h-8 items-center whitespace-nowrap rounded-full border border-slate-300 bg-white px-3 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:h-9 sm:px-5 sm:text-sm"
                    : "inline-flex h-8 items-center whitespace-nowrap rounded-full border border-white/25 bg-white/5 px-3 text-[11px] font-medium text-white transition-colors hover:border-white/40 hover:bg-white/10 sm:h-9 sm:px-5 sm:text-sm"
                }
              >
                Login
              </Link>
              <Link
                href="/signup"
                className="inline-flex h-8 items-center whitespace-nowrap rounded-full bg-[#22c55e] px-3 text-[11px] font-bold text-[#04180c] shadow-lg shadow-emerald-500/20 transition-colors hover:bg-[#16a34a] hover:text-white sm:h-9 sm:px-5 sm:text-sm"
              >
                Get Started Free
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Row 2: Always-visible mobile & tablet nav buttons */}
      <nav
        aria-label="Mobile navigation"
        className={
          isLight
            ? "border-t border-emerald-100 bg-emerald-50/50 px-3 py-2 lg:hidden"
            : "border-t border-white/10 bg-[#05101f]/95 px-3 py-2 lg:hidden"
        }
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-1.5">
          {navLinks.map((item) => {
            const isActive = item.href === pathname;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={
                  isLight
                    ? isActive
                      ? "whitespace-nowrap rounded-full border border-emerald-500 bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                      : "whitespace-nowrap rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-emerald-300 hover:text-emerald-700"
                    : isActive
                      ? "whitespace-nowrap rounded-full border border-emerald-400/60 bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-300"
                      : "whitespace-nowrap rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
                }
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
