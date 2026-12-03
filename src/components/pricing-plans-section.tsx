'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Tag } from 'lucide-react';
import {
  BILLING_CYCLE_LIST,
  BILLING_CYCLES,
  BILLING_PLANS,
  DEFAULT_BILLING_CYCLE,
  getPlanCyclePricing,
  type BillingCycleId,
} from '@/lib/billing/plans';

interface PricingPlansSectionProps {
  isAuthenticated: boolean;
}

export function PricingPlansSection({
  isAuthenticated,
}: PricingPlansSectionProps) {
  const [selectedCycle, setSelectedCycle] = useState<BillingCycleId>(
    DEFAULT_BILLING_CYCLE,
  );
  const cycleSpec = BILLING_CYCLES[selectedCycle];
  const growthPricing = getPlanCyclePricing('growth', selectedCycle);
  const businessPricing = getPlanCyclePricing('business', selectedCycle);

  const cards = [
    {
      id: 'starter' as const,
      name: BILLING_PLANS.starter.name,
      price: '₹0',
      period: '/ always free',
      monthlyHint: 'Connect your own Meta Cloud API',
      badge: BILLING_PLANS.starter.badge,
      description: BILLING_PLANS.starter.description,
      highlighted: false,
      ctaLabel: 'Get Started Free',
      ctaHref: '/signup',
      features: [
        '1 Official WhatsApp Business Number',
        'Shared Team Inbox & Contact Profiles',
        'Sales Pipelines (Kanban) & Tags',
        'Meta Template Sync & Bulk Broadcasts',
        'AES-256-GCM Encrypted Token Storage',
      ],
    },
    {
      id: 'growth' as const,
      name: BILLING_PLANS.growth.name,
      price: `₹${growthPricing.baseInr.toLocaleString('en-IN')}`,
      period: cycleSpec.periodLabel,
      monthlyHint: `~₹${growthPricing.effectiveMonthlyInr.toLocaleString('en-IN')}/mo · ${cycleSpec.days} days`,
      badge: cycleSpec.badge ? `${cycleSpec.badge} · Most Popular` : 'Most Popular',
      description: BILLING_PLANS.growth.description,
      highlighted: true,
      ctaLabel: 'Start Free Now',
      ctaHref: '/signup',
      features: [
        'Everything in Starter Workspace',
        'Visual No-Code Chatbot & Flow Builder',
        'Keyword Triggers, Wait Steps & Cron Flows',
        'Multi-Agent Team Roles (Owner/Admin/Agent/Viewer)',
        'AI Reply Assistant + Knowledge Base (BYOK)',
      ],
    },
    {
      id: 'business' as const,
      name: BILLING_PLANS.business.name,
      price: `₹${businessPricing.baseInr.toLocaleString('en-IN')}`,
      period: cycleSpec.periodLabel,
      monthlyHint: `~₹${businessPricing.effectiveMonthlyInr.toLocaleString('en-IN')}/mo · ${cycleSpec.days} days`,
      badge: cycleSpec.badge ?? BILLING_PLANS.business.badge,
      description: BILLING_PLANS.business.description,
      highlighted: false,
      ctaLabel: 'Start Business Plan',
      ctaHref: '/signup',
      features: [
        'Everything in Growth & Automation',
        'Public REST API (/api/v1) & Scoped Keys',
        'HMAC-Signed Outbound Webhooks',
        'Inbound Media Mirroring & Audit Logs',
        'Priority Onboarding & Setup Assistance',
      ],
    },
  ];

  return (
    <section className="bg-white py-10 text-slate-900 sm:py-14">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Billing Duration Selector */}
        <div className="mb-8 flex flex-col items-center justify-between gap-3 sm:flex-row">
          <div className="inline-flex flex-wrap justify-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 p-1.5">
            {BILLING_CYCLE_LIST.map((cycleId) => {
              const spec = BILLING_CYCLES[cycleId];
              const isSelected = selectedCycle === cycleId;
              return (
                <button
                  key={cycleId}
                  type="button"
                  onClick={() => setSelectedCycle(cycleId)}
                  className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all sm:text-sm ${
                    isSelected
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  <span>{spec.label}</span>
                  {spec.badge && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {spec.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-medium text-emerald-800">
            <Tag className="h-3.5 w-3.5 text-emerald-600" />
            <span>Have a coupon code? Apply it at checkout for extra discount</span>
          </div>
        </div>

        <div className="grid gap-5 sm:gap-6 lg:grid-cols-3">
          {cards.map((plan) => (
            <div
              key={plan.id}
              className={
                plan.highlighted
                  ? 'relative flex min-w-0 flex-col justify-between rounded-2xl border-2 border-emerald-500 bg-emerald-50/60 p-5 shadow-xl shadow-emerald-500/10 sm:p-7'
                  : 'flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7'
              }
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-slate-900">
                    {plan.name}
                  </h2>
                  <span
                    className={
                      plan.highlighted
                        ? 'rounded-full bg-emerald-600 px-3 py-0.5 text-[11px] font-semibold text-white'
                        : 'rounded-full bg-slate-100 px-3 py-0.5 text-[11px] font-semibold text-slate-700'
                    }
                  >
                    {plan.badge}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap items-baseline gap-1.5">
                  <span className="text-3xl font-extrabold text-slate-900">
                    {plan.price}
                  </span>
                  <span className="text-sm text-slate-500">{plan.period}</span>
                </div>
                <p className="mt-1 text-xs font-medium text-emerald-700">
                  {plan.monthlyHint}
                </p>

                <p className="mt-2.5 text-sm text-slate-600">
                  {plan.description}
                </p>

                <ul className="mt-6 space-y-2.5 text-sm text-slate-700">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href={isAuthenticated ? '/settings?tab=billing' : plan.ctaHref}
                className={
                  plan.highlighted
                    ? 'mt-8 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-emerald-600 text-sm font-bold text-white shadow-md shadow-emerald-500/20 hover:bg-emerald-500'
                    : 'mt-8 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-slate-300 bg-white text-sm font-semibold text-slate-900 hover:bg-slate-50'
                }
              >
                {isAuthenticated
                  ? plan.price === '₹0'
                    ? 'Open Billing & Plans'
                    : `Upgrade (${cycleSpec.label})`
                  : plan.ctaLabel}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-col items-start justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-slate-700 sm:flex-row sm:items-center sm:px-5">
          <span>
            <strong className="text-slate-900">No-Refund Policy:</strong> All
            paid subscriptions, AI credits, setup fees, and Meta API charges
            are non-refundable once processed.
          </span>
          <Link
            href="/refund-policy"
            className="whitespace-nowrap font-semibold text-emerald-700 hover:underline"
          >
            Read Refund Policy →
          </Link>
        </div>
      </div>
    </section>
  );
}
