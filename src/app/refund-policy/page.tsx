import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/public-shell";
import { BUSINESS_INFO } from "@/lib/business-info";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy",
  description:
    "Strict No-Refund and Cancellation Policy for ChatStack WhatsApp CRM subscriptions, AI credits, setup fees, and WhatsApp Business API services.",
};

export default async function RefundPolicyPage() {
  let isAuthenticated = false;
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    isAuthenticated = Boolean(user);
  } catch {
    isAuthenticated = false;
  }

  return (
    <PublicShell isAuthenticated={isAuthenticated}>
      <section className="bg-gradient-to-br from-[#071426] via-[#091c2f] to-[#072627] py-10 text-white sm:py-12">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
            Billing &amp; Compliance
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Refund &amp; Cancellation Policy
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            Effective date: December 3, 2026 · Platform: https://chatstack.cloud
          </p>
        </div>
      </section>

      <section className="bg-slate-50 py-10 text-slate-900 sm:py-12">
        <div className="mx-auto max-w-4xl space-y-5 px-4 sm:space-y-6 sm:px-6">
          <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/90 p-5 shadow-sm sm:p-7">
            <h2 className="text-lg font-extrabold text-slate-900">
              1. Strict No-Refund Policy (All Sales Are Final)
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              {BUSINESS_INFO.brandName} (operated by{" "}
              <strong className="text-slate-900">{BUSINESS_INFO.legalName}</strong>
              , {BUSINESS_INFO.entityType}, {BUSINESS_INFO.address}) follows a{" "}
              <strong className="text-slate-900">
                100% strict No-Refund Policy
              </strong>
              . Once a payment is completed for any subscription plan, wallet
              recharge, AI credits, onboarding service, custom chatbot/automation
              setup, or add-on,{" "}
              <strong className="text-slate-900">
                no full or partial refund will be issued under any circumstances
              </strong>
              .
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
            <h2 className="text-lg font-bold text-slate-900">
              2. What Is Non-Refundable
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-600">
              <li>
                <strong className="text-slate-900">Subscription Plans:</strong>{" "}
                Monthly or annual Starter, Growth, Business, Pro, or custom
                Enterprise plan fees, including mid-cycle upgrades or unused
                remaining days.
              </li>
              <li>
                <strong className="text-slate-900">
                  Wallet &amp; AI Credits:
                </strong>{" "}
                Prepaid AI usage balances, wallet recharges, and messaging
                credits—even if unused before account closure or expiration.
              </li>
              <li>
                <strong className="text-slate-900">
                  Setup &amp; Professional Services:
                </strong>{" "}
                WhatsApp Business API onboarding fees, template setup, chatbot
                development, webhook integrations, and custom consulting fees.
              </li>
              <li>
                <strong className="text-slate-900">
                  Accidental Purchases &amp; Change of Mind:
                </strong>{" "}
                Charges arising from duplicate renewals, uncancelled recurring
                plans, incorrect plan selection, or lack of usage.
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
            <h2 className="text-lg font-bold text-slate-900">
              3. Evaluate Before Purchasing
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              We encourage all businesses to review our{" "}
              <Link
                href="/pricing"
                className="font-semibold text-emerald-700 hover:underline"
              >
                Pricing &amp; Plans
              </Link>{" "}
              and start with free workspace access / trial evaluation before
              upgrading to any paid plan. By completing a purchase on{" "}
              <span className="font-medium text-slate-900">
                https://chatstack.cloud
              </span>
              , you expressly acknowledge and agree that all payments are final
              and non-refundable.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
            <h2 className="text-lg font-bold text-slate-900">
              4. Subscription Cancellation
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              You may request cancellation of future billing cycles at any time
              before your next renewal date. Cancelling stops upcoming renewal
              charges only; your workspace remains active until the end of the
              already-paid billing period, with no prorated or retroactive
              refunds.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
            <h2 className="text-lg font-bold text-slate-900">
              5. Meta Cloud API Charges &amp; Policy Suspensions
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              WhatsApp Business Cloud API conversation/message fees and
              applicable government taxes (such as GST) are strictly
              non-refundable. Furthermore, accounts suspended or terminated due
              to violations of Meta&apos;s WhatsApp Business Policy, spam,
              unsolicited bulk messaging, or our{" "}
              <Link
                href="/terms"
                className="font-semibold text-emerald-700 hover:underline"
              >
                Terms of Service
              </Link>{" "}
              forfeit all active plan balances without any refund.
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 sm:p-8">
            <h2 className="text-lg font-bold text-slate-900">
              6. Billing Questions &amp; Support
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              For billing inquiries or cancellation requests prior to your next
              renewal cycle, contact{" "}
              <strong className="text-slate-900">{BUSINESS_INFO.legalName}</strong>{" "}
              at{" "}
              <a
                href={`mailto:${BUSINESS_INFO.supportEmail}`}
                className="font-semibold text-emerald-700 hover:underline"
              >
                {BUSINESS_INFO.supportEmail}
              </a>{" "}
              or{" "}
              <a
                href={BUSINESS_INFO.supportPhoneHref}
                className="font-semibold text-emerald-700 hover:underline"
              >
                {BUSINESS_INFO.supportPhoneDisplay}
              </a>
              , or visit our{" "}
              <Link
                href="/contact"
                className="font-semibold text-emerald-700 hover:underline"
              >
                Contact page
              </Link>
              .
            </p>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
