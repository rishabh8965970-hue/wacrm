export type BillingPlanId = 'trial' | 'starter' | 'growth' | 'business';
export type PaidPlanId = 'growth' | 'business';
export type BillingStatus = 'trialing' | 'active' | 'expired' | 'cancelled';
export type BillingCycleId = '3m' | '6m' | '12m';

export interface BillingCycleSpec {
  id: BillingCycleId;
  months: number;
  days: number;
  label: string;
  shortLabel: string;
  periodLabel: string;
  badge: string | null;
  discountPercent: number;
}

export type CyclePricesInr = Record<BillingCycleId, number>;

export const BILLING_CYCLE_LIST: readonly BillingCycleId[] = ['12m', '6m', '3m'];
export const DEFAULT_BILLING_CYCLE: BillingCycleId = '12m';
export const PRIMARY_PAID_PLAN_ID: PaidPlanId = 'growth';

export const DEFAULT_CYCLE_PRICES_INR: CyclePricesInr = {
  '3m': 2999,
  '6m': 5399,
  '12m': 9599,
};

export const BILLING_CYCLES: Record<BillingCycleId, BillingCycleSpec> = {
  '12m': {
    id: '12m',
    months: 12,
    days: 365,
    label: '12 Months',
    shortLabel: '12m Annual',
    periodLabel: '/ 12 months',
    badge: 'Save 20%',
    discountPercent: 20,
  },
  '6m': {
    id: '6m',
    months: 6,
    days: 180,
    label: '6 Months',
    shortLabel: '6m Half-Yearly',
    periodLabel: '/ 6 months',
    badge: 'Save 10%',
    discountPercent: 10,
  },
  '3m': {
    id: '3m',
    months: 3,
    days: 90,
    label: '3 Months',
    shortLabel: '3m Quarterly',
    periodLabel: '/ 3 months',
    badge: null,
    discountPercent: 0,
  },
};

export const PLAN_CYCLE_PRICES_INR: Record<PaidPlanId, CyclePricesInr> = {
  growth: { ...DEFAULT_CYCLE_PRICES_INR },
  business: { ...DEFAULT_CYCLE_PRICES_INR },
};

export function isBillingCycleId(value: unknown): value is BillingCycleId {
  return value === '3m' || value === '6m' || value === '12m';
}

export function computeCycleSavingsBadge(
  cycleId: BillingCycleId,
  prices: Partial<CyclePricesInr> | undefined,
): string | null {
  const cycle = BILLING_CYCLES[cycleId];
  if (cycle.months <= 3) return null;
  const base3m = prices?.['3m'] ?? DEFAULT_CYCLE_PRICES_INR['3m'];
  const currentPrice = prices?.[cycleId] ?? DEFAULT_CYCLE_PRICES_INR[cycleId];
  if (base3m <= 0 || currentPrice <= 0) return null;
  const fullAt3mRate = (base3m / 3) * cycle.months;
  const pct = Math.round(((fullAt3mRate - currentPrice) / fullAt3mRate) * 100);
  return pct >= 3 ? `Save ${pct}%` : null;
}

export function getPlanCyclePricing(
  planId: PaidPlanId,
  cycleId: BillingCycleId,
  overridePrices?: Partial<CyclePricesInr>,
) {
  const plan = BILLING_PLANS[planId];
  const cycle = BILLING_CYCLES[cycleId];
  const rawPrice = overridePrices?.[cycleId] ?? PLAN_CYCLE_PRICES_INR[planId][cycleId];
  const baseInr = Math.max(1, Math.round(rawPrice));
  const basePaise = baseInr * 100;
  const effectiveMonthlyInr = Math.round(baseInr / cycle.months);
  const dynamicBadge = overridePrices
    ? computeCycleSavingsBadge(cycleId, overridePrices)
    : cycle.badge;
  return {
    plan,
    cycle,
    dynamicBadge,
    baseInr,
    basePaise,
    effectiveMonthlyInr,
    days: cycle.days,
    months: cycle.months,
  };
}

export interface BillingPlanSpec {
  id: BillingPlanId;
  name: string;
  priceInr: number;
  amountPaise: number;
  badge: string;
  description: string;
  features: readonly string[];
  allowsBroadcasts: boolean;
  allowsAutomations: boolean;
  allowsApi: boolean;
  maxMembers: number;
}

export const BILLING_PLANS: Record<BillingPlanId, BillingPlanSpec> = {
  trial: {
    id: 'trial',
    name: '7-Day Free Trial',
    priceInr: 0,
    amountPaise: 0,
    badge: 'Trial',
    description: 'Full Growth access for 7 days to test inbox, flows, and broadcasts.',
    features: [
      'Shared Inbox & Pipelines',
      'Bulk Template Broadcasts',
      'Automations, Flows & AI Assistant',
      'Up to 5 team members',
    ],
    allowsBroadcasts: true,
    allowsAutomations: true,
    allowsApi: true,
    maxMembers: 5,
  },
  starter: {
    id: 'starter',
    name: 'Starter Workspace',
    priceInr: 0,
    amountPaise: 0,
    badge: 'Free',
    description: 'Core WhatsApp inbox and CRM contacts with your own Meta Cloud API.',
    features: [
      '1 Official WhatsApp Business Number',
      'Shared Inbox, Contacts & Pipelines',
      'Meta Template Sync & Manual Replies',
    ],
    allowsBroadcasts: false,
    allowsAutomations: false,
    allowsApi: false,
    maxMembers: 1,
  },
  growth: {
    id: 'growth',
    name: 'ChatStack Pro (All-in-One)',
    priceInr: 2999,
    amountPaise: 299900,
    badge: 'All Features Included',
    description:
      'Complete WhatsApp Business CRM suite: automation flows, bulk broadcasts, AI replies, REST API, webhooks & unlimited team.',
    features: [
      'Everything in Starter Workspace',
      'Unlimited Bulk Template Broadcasts & Campaigns',
      'Visual No-Code Chatbot, Wait Steps & Flow Builder',
      'AI Reply Assistant & Knowledge Base (BYOK)',
      'Public REST API (/api/v1), Scoped Keys & Webhooks',
      'Unlimited Team Members, Roles & Audit Logs',
    ],
    allowsBroadcasts: true,
    allowsAutomations: true,
    allowsApi: true,
    maxMembers: 1000,
  },
  business: {
    id: 'business',
    name: 'ChatStack Pro (All-in-One)',
    priceInr: 2999,
    amountPaise: 299900,
    badge: 'All Features Included',
    description:
      'Complete WhatsApp Business CRM suite: automation flows, bulk broadcasts, AI replies, REST API, webhooks & unlimited team.',
    features: [
      'Everything in Starter Workspace',
      'Unlimited Bulk Template Broadcasts & Campaigns',
      'Visual No-Code Chatbot, Wait Steps & Flow Builder',
      'AI Reply Assistant & Knowledge Base (BYOK)',
      'Public REST API (/api/v1), Scoped Keys & Webhooks',
      'Unlimited Team Members, Roles & Audit Logs',
    ],
    allowsBroadcasts: true,
    allowsAutomations: true,
    allowsApi: true,
    maxMembers: 1000,
  },
};

export interface BillingSubscriptionRow {
  id: string;
  account_id: string;
  plan_id: BillingPlanId;
  status: BillingStatus;
  trial_ends_at: string;
  current_period_start: string | null;
  current_period_end: string | null;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface EffectiveSubscription {
  planId: BillingPlanId;
  planName: string;
  status: BillingStatus;
  isActive: boolean;
  daysRemaining: number;
  expiresAt: string | null;
  isSuperAdmin: boolean;
  allowsBroadcasts: boolean;
  allowsAutomations: boolean;
  allowsApi: boolean;
}

const MS_PER_DAY = 86_400_000;

export function isPaidPlanId(value: unknown): value is 'growth' | 'business' {
  return value === 'growth' || value === 'business';
}

export function isValidPlanId(value: unknown): value is BillingPlanId {
  return value === 'trial' || value === 'starter' || value === 'growth' || value === 'business';
}

/**
 * Compute live entitlement state from a persisted subscription row.
 * Platform super-admins always receive full Business-tier access.
 */
export function resolveEffectiveSubscription(
  row: BillingSubscriptionRow | null,
  options?: { isSuperAdmin?: boolean; now?: Date },
): EffectiveSubscription {
  const isSuperAdmin = Boolean(options?.isSuperAdmin);
  if (isSuperAdmin) {
    const spec = BILLING_PLANS.business;
    return {
      planId: 'business',
      planName: 'Platform Owner (Business)',
      status: 'active',
      isActive: true,
      daysRemaining: 365,
      expiresAt: row?.current_period_end ?? null,
      isSuperAdmin: true,
      allowsBroadcasts: spec.allowsBroadcasts,
      allowsAutomations: spec.allowsAutomations,
      allowsApi: spec.allowsApi,
    };
  }

  const nowMs = (options?.now ?? new Date()).getTime();
  if (!row) {
    const spec = BILLING_PLANS.trial;
    return {
      planId: 'trial',
      planName: spec.name,
      status: 'trialing',
      isActive: true,
      daysRemaining: 7,
      expiresAt: null,
      isSuperAdmin: false,
      allowsBroadcasts: spec.allowsBroadcasts,
      allowsAutomations: spec.allowsAutomations,
      allowsApi: spec.allowsApi,
    };
  }

  if (row.plan_id === 'starter') {
    const spec = BILLING_PLANS.starter;
    return {
      planId: 'starter',
      planName: spec.name,
      status: 'active',
      isActive: true,
      daysRemaining: 0,
      expiresAt: null,
      isSuperAdmin: false,
      allowsBroadcasts: spec.allowsBroadcasts,
      allowsAutomations: spec.allowsAutomations,
      allowsApi: spec.allowsApi,
    };
  }

  const expiryIso =
    row.plan_id === 'trial' ? row.trial_ends_at : row.current_period_end;
  const expiryMs = expiryIso ? new Date(expiryIso).getTime() : 0;
  const remainingMs = expiryMs - nowMs;
  const daysRemaining = expiryIso ? Math.max(0, Math.ceil(remainingMs / MS_PER_DAY)) : 0;
  const active =
    row.status !== 'cancelled' &&
    row.status !== 'expired' &&
    (expiryMs === 0 ? row.status === 'active' : remainingMs > 0);

  const effectivePlan = active ? BILLING_PLANS[row.plan_id] : BILLING_PLANS.starter;
  const effectiveStatus: BillingStatus = active
    ? row.plan_id === 'trial'
      ? 'trialing'
      : 'active'
    : 'expired';

  return {
    planId: row.plan_id,
    planName: BILLING_PLANS[row.plan_id].name,
    status: effectiveStatus,
    isActive: active,
    daysRemaining,
    expiresAt: expiryIso,
    isSuperAdmin: false,
    allowsBroadcasts: effectivePlan.allowsBroadcasts,
    allowsAutomations: effectivePlan.allowsAutomations,
    allowsApi: effectivePlan.allowsApi,
  };
}
