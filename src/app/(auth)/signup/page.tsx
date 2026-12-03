"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { PublicShell } from "@/components/public-shell";
import {
  CheckCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  User,
  UserPlus,
  UsersRound,
} from "lucide-react";

export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <SignupPageInner />
    </Suspense>
  );
}

function SignupPageInner() {
  const searchParams = useSearchParams();
  const inviteToken = searchParams.get("invite");
  const t = useTranslations("SignupPage");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const supabase = createClient();

  const buildRedirectUrl = () => {
    const next = inviteToken
      ? `/join/${encodeURIComponent(inviteToken)}`
      : "/dashboard";
    return `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!acceptedTerms) {
      setError("Please agree to the Terms & Conditions and Privacy Policy.");
      return;
    }

    if (password !== confirmPassword) {
      setError(t("passwordsMismatch"));
      return;
    }

    if (password.length < 6) {
      setError(t("passwordTooShort"));
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
        },
        emailRedirectTo: buildRedirectUrl(),
      },
    });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    setSuccess(true);
    setLoading(false);
  };

  const handleResendEmail = async () => {
    if (!email || resending) return;
    setResending(true);
    setResendMessage(null);
    setResendError(null);

    const { error: resendErr } = await supabase.auth.resend({
      type: "signup",
      email,
      options: {
        emailRedirectTo: buildRedirectUrl(),
      },
    });

    setResending(false);
    if (resendErr) {
      setResendError(resendErr.message);
      return;
    }
    setResendMessage(
      "Verification email re-sent. Please check Inbox, Spam, or Promotions."
    );
  };

  if (success) {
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
          <div className="relative z-10 w-full max-w-md rounded-3xl border border-white/15 bg-white p-6 text-center shadow-2xl shadow-black/40 sm:p-8">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle className="h-7 w-7" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              {t("checkEmailTitle")}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {t.rich("checkEmailDesc", {
                email,
                strong: (chunks) => (
                  <span className="font-semibold text-slate-900">{chunks}</span>
                ),
              })}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              Also check your Spam or Promotions folder if it doesn&apos;t arrive within a minute.
            </p>
            {resendMessage && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700">
                {resendMessage}
              </div>
            )}
            {resendError && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-600">
                {resendError}
              </div>
            )}
            <button
              type="button"
              onClick={handleResendEmail}
              disabled={resending}
              className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#16a34a] to-[#0d9488] text-sm font-bold text-white shadow-md shadow-emerald-500/20 hover:opacity-95 disabled:opacity-60"
            >
              {resending ? "Resending..." : "Resend verification email"}
            </button>
            <Link
              href={
                inviteToken
                  ? `/login?invite=${encodeURIComponent(inviteToken)}`
                  : "/login"
              }
              className="mt-3 inline-flex h-11 w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-800 hover:bg-slate-100"
            >
              {t("backToSignIn")}
            </Link>
          </div>
        </div>
      </PublicShell>
    );
  }

  return (
    <PublicShell>
      <div className="relative flex min-h-[calc(100dvh-4rem)] flex-col overflow-hidden bg-gradient-to-br from-[#071426] via-[#091c2f] to-[#072627] text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 top-0 h-[28rem] w-[28rem] rounded-full bg-emerald-500/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-teal-500/10 blur-3xl"
        />

        {/* Main Split Content */}
        <div className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 items-center gap-8 px-4 py-6 sm:gap-10 sm:px-6 sm:py-10 lg:grid-cols-12">
        {/* Left Value Prop + 3D Bot Mascot */}
        <div className="hidden lg:col-span-6 lg:block">
          <h1 className="text-4xl font-extrabold tracking-tight text-white xl:text-5xl">
            Create Your <span className="text-[#22c55e]">Account</span>
          </h1>
          <p className="mt-3 max-w-md text-base leading-relaxed text-slate-300">
            Join ChatStack WhatsApp CRM and start growing your business with
            WhatsApp.
          </p>

          <ul className="mt-6 space-y-3 text-sm font-medium text-slate-200">
            {[
              "Automate Messages & Save Time",
              "Use AI Chatbot & Auto Reply",
              "Manage Multiple Agents",
              "Get Better Customer Engagement",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#22c55e]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="mt-8 flex items-end gap-4">
            <img
              src="/images/bot-mascot.png"
              alt="ChatStack WhatsApp CRM robot mascot"
              className="h-60 w-auto drop-shadow-[0_18px_30px_rgba(34,197,94,0.28)]"
            />
            <div className="mb-16 rounded-2xl border border-emerald-400/35 bg-[#0b2733]/90 px-4 py-2 text-sm font-bold text-emerald-300 shadow-lg backdrop-blur">
              Let&apos;s Grow Together!
            </div>
          </div>
        </div>

        {/* Right Form Card */}
        <div className="mx-auto w-full max-w-md min-w-0 lg:col-span-6">
          <div className="rounded-3xl border border-white/15 bg-white p-5 text-slate-900 shadow-2xl shadow-black/40 sm:p-8">
            <div className="flex flex-col items-center text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                {inviteToken ? (
                  <UsersRound className="h-6 w-6" />
                ) : (
                  <UserPlus className="h-6 w-6" />
                )}
              </div>
              <h2 className="text-2xl font-extrabold text-slate-900">
                {inviteToken ? t("titleJoin") : t("title")}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {inviteToken
                  ? t("descJoin")
                  : "Fill in the details below to get started"}
              </p>
            </div>

            <form onSubmit={handleSignup} className="mt-6 flex flex-col gap-3.5">
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-600">
                  {error}
                </div>
              )}

              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="fullName"
                  type="text"
                  aria-label={t("fullNameLabel")}
                  placeholder={t("fullNamePlaceholder")}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 sm:text-sm"
                />
              </div>

              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="email"
                  type="email"
                  aria-label={t("emailLabel")}
                  placeholder={t("emailPlaceholder")}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 sm:text-sm"
                />
              </div>

              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  aria-label={t("passwordLabel")}
                  placeholder={t("passwordPlaceholder")}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-11 text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  aria-label={t("confirmPasswordLabel")}
                  placeholder={t("confirmPasswordPlaceholder")}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-11 text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={
                    showConfirmPassword ? "Hide password" : "Show password"
                  }
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:text-slate-600"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              <label className="mt-1 flex items-start gap-2.5 text-xs leading-relaxed text-slate-600">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-emerald-600"
                />
                <span>
                  I agree to the{" "}
                  <Link
                    href="/terms"
                    className="font-semibold text-emerald-600 hover:underline"
                  >
                    Terms &amp; Conditions
                  </Link>
                  ,{" "}
                  <Link
                    href="/privacy"
                    className="font-semibold text-emerald-600 hover:underline"
                  >
                    Privacy Policy
                  </Link>
                  , and{" "}
                  <Link
                    href="/refund-policy"
                    className="font-semibold text-emerald-600 hover:underline"
                  >
                    No-Refund Policy
                  </Link>
                  .
                </span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#16a34a] to-[#0d9488] text-sm font-bold text-white shadow-lg shadow-emerald-500/25 transition-opacity hover:opacity-95 disabled:opacity-60"
              >
                <UserPlus className="h-4 w-4" />
                {loading ? t("creating") : t("submit")}
              </button>
            </form>

            <p className="mt-5 text-center text-sm text-slate-600">
              {t("haveAccount")}{" "}
              <Link
                href={
                  inviteToken
                    ? `/login?invite=${encodeURIComponent(inviteToken)}`
                    : "/login"
                }
                className="font-bold text-emerald-600 hover:text-emerald-700"
              >
                {t("signIn")}
              </Link>
            </p>
          </div>
        </div>
        </div>
      </div>
    </PublicShell>
  );
}
