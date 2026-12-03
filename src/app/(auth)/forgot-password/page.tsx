"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { BrandLogo } from "@/components/brand-logo";
import { PublicShell } from "@/components/public-shell";
import { ArrowLeft, CheckCircle, Mail } from "lucide-react";

export default function ForgotPasswordPage() {
  const t = useTranslations("ForgotPasswordPage");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const supabase = createClient();

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const redirectTo = `${window.location.origin}/auth/callback?next=/reset-password`;
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo,
    });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    setSuccess(true);
    setLoading(false);
  };

  return (
    <PublicShell>
      <div className="relative flex min-h-[calc(100dvh-10rem)] items-center justify-center overflow-hidden bg-gradient-to-br from-[#071426] via-[#091c2f] to-[#072627] px-4 py-10 text-slate-900">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 top-0 h-[24rem] w-[24rem] rounded-full bg-emerald-500/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-teal-500/10 blur-3xl"
        />
        <div className="relative z-10 w-full max-w-md rounded-3xl border border-white/15 bg-white p-5 shadow-2xl shadow-black/40 sm:p-8">
        {success ? (
          <div className="text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle className="h-7 w-7" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              {t("checkEmailTitle")}
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {t.rich("checkEmailDesc", {
                email,
                strong: (chunks) => (
                  <span className="font-semibold text-slate-900">{chunks}</span>
                ),
              })}
            </p>
            <Link
              href="/login"
              className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-800 hover:bg-slate-100"
            >
              {t("backToSignIn")}
            </Link>
          </div>
        ) : (
          <>
            <div className="flex flex-col items-center text-center">
              <BrandLogo className="mb-3 h-12 w-12" />
              <h1 className="text-xl font-bold text-slate-900">{t("title")}</h1>
              <p className="mt-1 text-xs text-slate-500">{t("desc")}</p>
            </div>

            <form onSubmit={handleReset} className="mt-6 flex flex-col gap-4">
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-600">
                  {error}
                </div>
              )}

              <div>
                <label
                  htmlFor="email"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  {t("emailLabel")}
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="email"
                    type="email"
                    placeholder={t("emailPlaceholder")}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 sm:text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#16a34a] to-[#0d9488] text-sm font-bold text-white shadow-lg shadow-emerald-500/25 hover:opacity-95 disabled:opacity-60"
              >
                {loading ? t("sending") : t("sendLink")}
              </button>
            </form>

            <Link
              href="/login"
              className="mt-6 flex items-center justify-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" />
              {t("backToSignIn")}
            </Link>
          </>
        )}
        </div>
      </div>
    </PublicShell>
  );
}
