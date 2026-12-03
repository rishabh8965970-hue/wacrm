'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  CheckCircle2,
  CreditCard,
  Crown,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MetaUsageCard } from '@/components/dashboard/meta-usage-card';
import { SettingsPanelHead } from './settings-panel-head';
import {
  BILLING_CYCLE_LIST,
  BILLING_CYCLES,
  BILLING_PLANS,
  DEFAULT_BILLING_CYCLE,
  getPlanCyclePricing,
  type BillingCycleId,
  type BillingPlanId,
  type EffectiveSubscription,
  type PaidPlanId,
} from '@/lib/billing/plans';
import type { AppliedCouponSummary } from '@/lib/billing/coupons';

interface PaymentRecord {
  id: string;
  plan_id: BillingPlanId;
  billing_cycle?: string | null;
  duration_days?: number | null;
  base_amount_paise?: number | null;
  discount_amount_paise?: number | null;
  coupon_code?: string | null;
  amount_paise: number;
  currency: string;
  status: string;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  created_at: string;
}

interface AdminWorkspaceRow {
  accountId: string;
  accountName: string;
  ownerEmail: string;
  ownerName: string;
  memberCount?: number;
  whatsappStatus?: string;
  whatsappConnected?: boolean;
  createdAt: string;
  effective: EffectiveSubscription;
}

interface AdminUserRow {
  userId: string;
  fullName: string;
  email: string;
  role: string;
  accountId: string | null;
  workspaceName: string;
  planId: string;
  subscriptionStatus: string;
  whatsappConnected: boolean;
  isSuperAdmin: boolean;
  createdAt: string;
}

interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayWindow {
  Razorpay?: new (options: Record<string, unknown>) => {
    open: () => void;
    on: (event: string, cb: (res: { error?: { description?: string } }) => void) => void;
  };
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if ((window as unknown as RazorpayWindow).Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function BillingSettings() {
  const [loading, setLoading] = useState(true);
  const [payingPlan, setPayingPlan] = useState<'growth' | 'business' | null>(null);
  const [selectedCycle, setSelectedCycle] = useState<BillingCycleId>(
    DEFAULT_BILLING_CYCLE,
  );
  const [couponInput, setCouponInput] = useState('');
  const [couponApplying, setCouponApplying] = useState(false);
  const [appliedCouponCode, setAppliedCouponCode] = useState<string | null>(null);
  const [appliedCouponsByPlan, setAppliedCouponsByPlan] = useState<
    Partial<Record<PaidPlanId, AppliedCouponSummary>>
  >({});
  const [couponError, setCouponError] = useState<string | null>(null);
  const [effective, setEffective] = useState<EffectiveSubscription | null>(null);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [razorpayConfigured, setRazorpayConfigured] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  const [adminLoading, setAdminLoading] = useState(false);
  const [workspaces, setWorkspaces] = useState<AdminWorkspaceRow[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUserRow[]>([]);
  const [connectedWorkspaces, setConnectedWorkspaces] = useState(0);
  const [adminTab, setAdminTab] = useState<'workspaces' | 'users'>('workspaces');
  const [adminQuery, setAdminQuery] = useState('');
  const [revenueInr, setRevenueInr] = useState(0);
  const [updatingAccountId, setUpdatingAccountId] = useState<string | null>(null);

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/billing/status', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to load billing');
      setEffective(data.effective);
      setPayments(data.payments ?? []);
      setRazorpayConfigured(Boolean(data.razorpayConfigured));
      setIsSuperAdmin(Boolean(data.isSuperAdmin));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load billing');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchAdminWorkspaces = useCallback(async () => {
    setAdminLoading(true);
    try {
      const res = await fetch('/api/billing/admin', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setWorkspaces(data.workspaces ?? []);
      setAdminUsers(data.users ?? []);
      setConnectedWorkspaces(data.connectedWorkspaces ?? 0);
      setRevenueInr(data.totalRevenueInr ?? 0);
    } finally {
      setAdminLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    if (isSuperAdmin) {
      fetchAdminWorkspaces();
    }
  }, [isSuperAdmin, fetchAdminWorkspaces]);

  const validateCouponForCycle = useCallback(
    async (rawCode: string, cycle: BillingCycleId, showToast = true) => {
      const cleaned = rawCode.trim().toUpperCase();
      if (!cleaned) {
        setCouponError('Please enter a coupon code.');
        return;
      }

      setCouponApplying(true);
      setCouponError(null);
      try {
        const plans: PaidPlanId[] = ['growth', 'business'];
        const results = await Promise.all(
          plans.map(async (planId) => {
            const res = await fetch('/api/billing/validate-coupon', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ code: cleaned, planId, cycle }),
            });
            const data = (await res.json()) as {
              valid?: boolean;
              coupon?: AppliedCouponSummary;
              error?: string;
            };
            return { planId, ok: res.ok && Boolean(data.coupon), coupon: data.coupon, error: data.error };
          }),
        );

        const nextMap: Partial<Record<PaidPlanId, AppliedCouponSummary>> = {};
        let firstError: string | null = null;
        for (const item of results) {
          if (item.ok && item.coupon) {
            nextMap[item.planId] = item.coupon;
          } else if (!firstError && item.error) {
            firstError = item.error;
          }
        }

        const matchedPlans = Object.keys(nextMap) as PaidPlanId[];
        if (matchedPlans.length === 0) {
          setAppliedCouponCode(null);
          setAppliedCouponsByPlan({});
          const msg = firstError ?? 'Coupon is not valid for the selected plan or billing cycle.';
          setCouponError(msg);
          if (showToast) toast.error(msg);
          return;
        }

        const resolvedCode = nextMap[matchedPlans[0]]?.code ?? cleaned;
        setAppliedCouponCode(resolvedCode);
        setCouponInput(resolvedCode);
        setAppliedCouponsByPlan(nextMap);
        setCouponError(null);
        if (showToast) {
          toast.success(`Coupon ${resolvedCode} applied!`);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to validate coupon';
        setCouponError(msg);
        if (showToast) toast.error(msg);
      } finally {
        setCouponApplying(false);
      }
    },
    [],
  );

  const handleCycleSelect = (cycle: BillingCycleId) => {
    setSelectedCycle(cycle);
    if (appliedCouponCode) {
      void validateCouponForCycle(appliedCouponCode, cycle, false);
    }
  };

  const handleClearCoupon = () => {
    setAppliedCouponCode(null);
    setAppliedCouponsByPlan({});
    setCouponInput('');
    setCouponError(null);
  };

  const handleUpgrade = async (planId: 'growth' | 'business') => {
    setPayingPlan(planId);
    try {
      const activeCouponForPlan = appliedCouponsByPlan[planId]?.code;

      const orderRes = await fetch('/api/billing/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId,
          cycle: selectedCycle,
          couponCode: activeCouponForPlan,
        }),
      });
      const order = await orderRes.json();
      if (!orderRes.ok) {
        throw new Error(order.error ?? 'Failed to create Razorpay order');
      }

      if (order.freeActivated) {
        toast.success(
          `${order.planName} (${order.cycleLabel}) activated free with coupon!`,
        );
        handleClearCoupon();
        await fetchStatus();
        if (isSuperAdmin) await fetchAdminWorkspaces();
        setPayingPlan(null);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded) {
        throw new Error('Could not load Razorpay Checkout script.');
      }

      const RazorpayCtor = (window as unknown as RazorpayWindow).Razorpay;
      if (!RazorpayCtor) {
        throw new Error('Razorpay SDK unavailable');
      }

      const rzp = new RazorpayCtor({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'ChatStack WhatsApp CRM',
        description: `${order.planName} — ${order.cycleLabel}`,
        order_id: order.orderId,
        prefill: {
          name: order.accountName,
          email: order.email,
        },
        theme: { color: '#10b981' },
        handler: async (response: RazorpaySuccessResponse) => {
          try {
            const verifyRes = await fetch('/api/billing/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(response),
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok) {
              throw new Error(verifyData.error ?? 'Payment verification failed');
            }
            toast.success(`${order.planName} (${order.cycleLabel}) activated!`);
            handleClearCoupon();
            await fetchStatus();
            if (isSuperAdmin) await fetchAdminWorkspaces();
          } catch (err) {
            toast.error(
              err instanceof Error ? err.message : 'Verification failed',
            );
          } finally {
            setPayingPlan(null);
          }
        },
        modal: {
          ondismiss: () => setPayingPlan(null),
        },
      });

      rzp.on('payment.failed', (res) => {
        toast.error(res.error?.description ?? 'Payment failed');
        setPayingPlan(null);
      });

      rzp.open();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not start checkout');
      setPayingPlan(null);
    }
  };

  const handleAdminPlanChange = async (
    accountId: string,
    planId: BillingPlanId,
    days = 30,
  ) => {
    setUpdatingAccountId(accountId);
    try {
      const res = await fetch('/api/billing/admin', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountId, planId, days }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Failed to update plan');
      toast.success('Customer plan updated');
      await fetchAdminWorkspaces();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setUpdatingAccountId(null);
    }
  };

  return (
    <div className="space-y-6">
      <SettingsPanelHead
        title="Billing & plans"
        description="Manage your ChatStack WhatsApp CRM subscription. Meta per-message fees are billed separately by Meta to your own Business Manager card."
      />

      {loading ? (
        <Card className="border-border bg-card">
          <CardContent className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading billing status...
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Current Plan Card */}
          <Card className="border-border bg-card">
            <CardHeader className="flex flex-row items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-lg">
                    {effective?.planName ?? '7-Day Free Trial'}
                  </CardTitle>
                  <span
                    className={
                      effective?.isActive
                        ? 'rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-400'
                        : 'rounded-full bg-red-500/15 px-2.5 py-0.5 text-xs font-semibold text-red-400'
                    }
                  >
                    {effective?.status.toUpperCase()}
                  </span>
                </div>
                <CardDescription className="mt-1">
                  {effective?.isSuperAdmin
                    ? 'Platform Owner account — unrestricted access enabled.'
                    : effective?.planId === 'starter'
                      ? 'Free Starter plan — upgrade to unlock Bulk Broadcasts, Flows, Automations, and API.'
                      : effective?.isActive
                        ? `${effective.daysRemaining} day(s) remaining${
                            effective.expiresAt
                              ? ` (valid until ${new Date(effective.expiresAt).toLocaleDateString()})`
                              : ''
                          }.`
                        : 'Your trial or billing period has ended. Upgrade below to re-enable broadcasts & automations.'}
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={fetchStatus}
                className="shrink-0"
              >
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                Refresh
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs text-emerald-300">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Meta WhatsApp Cloud API per-message charges (Marketing ₹0.8631,
                  Utility/Auth ₹0.1150, first 1,000 Service replies free) are
                  billed directly by Meta to your own connected Meta Business
                  Manager card—0% markup from ChatStack.
                </span>
              </div>

              {!razorpayConfigured && (
                <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-300">
                  Razorpay Checkout is waiting for <code>RAZORPAY_KEY_ID</code> and{' '}
                  <code>RAZORPAY_KEY_SECRET</code> in Hostinger Environment
                  Variables.
                </div>
              )}
            </CardContent>
          </Card>

          {/* Billing Cycle Selector + Coupon Bar */}
          <Card className="border-border bg-card">
            <CardContent className="flex flex-col gap-4 pt-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Select Billing Duration
                </p>
                <div className="inline-flex flex-wrap gap-1.5 rounded-lg border border-border bg-muted/40 p-1">
                  {BILLING_CYCLE_LIST.map((cycleId) => {
                    const spec = BILLING_CYCLES[cycleId];
                    const isSelected = selectedCycle === cycleId;
                    return (
                      <button
                        key={cycleId}
                        type="button"
                        onClick={() => handleCycleSelect(cycleId)}
                        className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                          isSelected
                            ? 'bg-primary text-primary-foreground shadow-xs'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        <span>{spec.label}</span>
                        {spec.badge && (
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                              isSelected
                                ? 'bg-primary-foreground/20 text-primary-foreground'
                                : 'bg-emerald-500/15 text-emerald-500'
                            }`}
                          >
                            {spec.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5 lg:min-w-[330px]">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <Tag className="h-3.5 w-3.5 text-primary" />
                  Promo / Coupon Code
                </p>
                {appliedCouponCode ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5">
                    <div className="flex items-center gap-2 text-xs">
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                      <span className="font-mono font-bold text-emerald-500">
                        {appliedCouponCode}
                      </span>
                      <span className="text-muted-foreground">applied</span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
                      onClick={handleClearCoupon}
                    >
                      <X className="mr-1 h-3 w-3" />
                      Remove
                    </Button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Input
                      value={couponInput}
                      onChange={(e) => {
                        setCouponInput(
                          e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''),
                        );
                        if (couponError) setCouponError(null);
                      }}
                      placeholder="Enter coupon code (e.g. SAVE20)"
                      className="h-9 font-mono text-xs uppercase"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      className="h-9 shrink-0"
                      disabled={couponApplying || !couponInput.trim()}
                      onClick={() =>
                        void validateCouponForCycle(couponInput, selectedCycle, true)
                      }
                    >
                      {couponApplying ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        'Apply'
                      )}
                    </Button>
                  </div>
                )}
                {couponError && (
                  <p className="text-[11px] text-rose-500">{couponError}</p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Upgrade Plan Cards */}
          <div className="grid gap-4 md:grid-cols-2">
            {(['growth', 'business'] as const).map((planId) => {
              const plan = BILLING_PLANS[planId];
              const pricing = getPlanCyclePricing(planId, selectedCycle);
              const couponMatch = appliedCouponsByPlan[planId];
              const finalInr = couponMatch ? couponMatch.finalInr : pricing.baseInr;
              const isCurrent =
                effective?.planId === planId && effective?.isActive && !effective?.isSuperAdmin;
              const isLoading = payingPlan === planId;

              return (
                <Card
                  key={plan.id}
                  className={
                    planId === 'growth'
                      ? 'border-emerald-500/40 bg-card'
                      : 'border-border bg-card'
                  }
                >
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="flex items-center gap-2 text-base">
                        {planId === 'growth' ? (
                          <Sparkles className="h-4 w-4 text-emerald-400" />
                        ) : (
                          <Crown className="h-4 w-4 text-amber-400" />
                        )}
                        {plan.name}
                      </CardTitle>
                      <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-foreground">
                        {pricing.cycle.badge ?? plan.badge}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-baseline gap-2">
                      {couponMatch && couponMatch.discountInr > 0 && (
                        <span className="text-sm text-muted-foreground line-through">
                          ₹{pricing.baseInr.toLocaleString('en-IN')}
                        </span>
                      )}
                      <span className="text-2xl font-bold text-foreground">
                        ₹{finalInr.toLocaleString('en-IN')}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {pricing.cycle.periodLabel} (~₹
                        {Math.round(finalInr / pricing.months).toLocaleString('en-IN')}/mo)
                      </span>
                    </div>
                    {couponMatch && (
                      <p className="text-xs font-medium text-emerald-500">
                        {couponMatch.code}: You save ₹
                        {couponMatch.discountInr.toLocaleString('en-IN')}!
                      </p>
                    )}
                    {appliedCouponCode && !couponMatch && (
                      <p className="text-[11px] text-amber-500">
                        Coupon {appliedCouponCode} does not apply to {plan.name}.
                      </p>
                    )}
                    <CardDescription>{plan.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <ul className="space-y-2 text-xs text-muted-foreground">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>

                    <Button
                      className="w-full"
                      disabled={isLoading || isCurrent}
                      onClick={() => handleUpgrade(planId)}
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          {finalInr === 0 ? 'Activating...' : 'Opening Razorpay...'}
                        </>
                      ) : isCurrent ? (
                        'Current Active Plan'
                      ) : finalInr === 0 ? (
                        <>
                          <Sparkles className="mr-2 h-4 w-4" />
                          Activate {pricing.cycle.label} Free with Coupon
                        </>
                      ) : (
                        <>
                          <CreditCard className="mr-2 h-4 w-4" />
                          Pay ₹{finalInr.toLocaleString('en-IN')} ({pricing.cycle.label})
                        </>
                      )}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="flex flex-col items-start justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs text-muted-foreground sm:flex-row sm:items-center">
            <span>
              <strong className="font-semibold text-foreground">No-Refund Policy:</strong>{' '}
              All subscription upgrades, AI credits, setup fees, and wallet charges are non-refundable once processed.
            </span>
            <Link
              href="/refund-policy"
              target="_blank"
              className="whitespace-nowrap font-semibold text-primary hover:underline"
            >
              Read Refund Policy →
            </Link>
          </div>

          {/* Payment History */}
          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="text-base">Payment History</CardTitle>
              <CardDescription>
                Recent Razorpay transactions for this workspace.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {payments.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No payments recorded yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border text-muted-foreground">
                      <tr>
                        <th className="py-2 pr-4">Date</th>
                        <th className="py-2 pr-4">Plan &amp; Cycle</th>
                        <th className="py-2 pr-4">Coupon</th>
                        <th className="py-2 pr-4">Amount</th>
                        <th className="py-2 pr-4">Status</th>
                        <th className="py-2">Payment ID</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {payments.map((p) => (
                        <tr key={p.id}>
                          <td className="py-2 pr-4 text-muted-foreground">
                            {new Date(p.created_at).toLocaleDateString()}
                          </td>
                          <td className="py-2 pr-4 font-medium capitalize">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>{p.plan_id}</span>
                              {p.billing_cycle && (
                                <Badge variant="outline" className="text-[10px] uppercase">
                                  {p.billing_cycle}
                                </Badge>
                              )}
                            </div>
                          </td>
                          <td className="py-2 pr-4">
                            {p.coupon_code ? (
                              <Badge variant="secondary" className="font-mono text-[10px]">
                                {p.coupon_code}
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="py-2 pr-4">
                            <span>₹{(p.amount_paise / 100).toLocaleString('en-IN')}</span>
                            {p.base_amount_paise &&
                              p.base_amount_paise > p.amount_paise && (
                                <span className="ml-1.5 text-[10px] text-muted-foreground line-through">
                                  ₹{(p.base_amount_paise / 100).toLocaleString('en-IN')}
                                </span>
                              )}
                          </td>
                          <td className="py-2 pr-4 capitalize">{p.status}</td>
                          <td className="py-2 font-mono text-[11px] text-muted-foreground">
                            {p.razorpay_payment_id ?? p.razorpay_order_id ?? '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <MetaUsageCard range={30} />

          {/* Platform Super Admin Section */}
          {isSuperAdmin && (() => {
            const q = adminQuery.trim().toLowerCase();
            const filteredWorkspaces = q
              ? workspaces.filter(
                  (ws) =>
                    ws.accountName.toLowerCase().includes(q) ||
                    ws.ownerEmail.toLowerCase().includes(q) ||
                    ws.ownerName.toLowerCase().includes(q),
                )
              : workspaces;
            const filteredUsers = q
              ? adminUsers.filter(
                  (u) =>
                    u.fullName.toLowerCase().includes(q) ||
                    u.email.toLowerCase().includes(q) ||
                    u.workspaceName.toLowerCase().includes(q),
                )
              : adminUsers;

            return (
              <Card className="border-amber-500/30 bg-card">
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Crown className="h-4 w-4 text-amber-400" />
                      Platform Admin — Users &amp; Customer Subscriptions
                    </CardTitle>
                    <CardDescription>
                      Total users: {adminUsers.length} · Workspaces: {workspaces.length} ·
                      WhatsApp connected: {connectedWorkspaces} · Verified Razorpay revenue: ₹
                      {revenueInr.toLocaleString('en-IN')}
                    </CardDescription>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={fetchAdminWorkspaces}
                    disabled={adminLoading}
                  >
                    {adminLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      'Reload'
                    )}
                  </Button>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-lg border border-border bg-muted/30 p-2.5">
                      <div className="text-[11px] text-muted-foreground">Total Users</div>
                      <div className="mt-0.5 text-lg font-semibold tabular-nums">
                        {adminUsers.length}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border bg-muted/30 p-2.5">
                      <div className="text-[11px] text-muted-foreground">Workspaces</div>
                      <div className="mt-0.5 text-lg font-semibold tabular-nums">
                        {workspaces.length}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border bg-muted/30 p-2.5">
                      <div className="text-[11px] text-muted-foreground">WhatsApp Connected</div>
                      <div className="mt-0.5 text-lg font-semibold tabular-nums">
                        {connectedWorkspaces}
                      </div>
                    </div>
                    <div className="rounded-lg border border-border bg-muted/30 p-2.5">
                      <div className="text-[11px] text-muted-foreground">Razorpay Revenue</div>
                      <div className="mt-0.5 text-lg font-semibold tabular-nums">
                        ₹{revenueInr.toLocaleString('en-IN')}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant={adminTab === 'workspaces' ? 'default' : 'outline'}
                        className="h-8 text-xs"
                        onClick={() => setAdminTab('workspaces')}
                      >
                        Workspaces ({workspaces.length})
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={adminTab === 'users' ? 'default' : 'outline'}
                        className="h-8 text-xs"
                        onClick={() => setAdminTab('users')}
                      >
                        <Users className="mr-1 h-3.5 w-3.5" />
                        All Users ({adminUsers.length})
                      </Button>
                    </div>
                    <div className="relative w-full sm:w-64">
                      <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-muted-foreground" />
                      <Input
                        type="search"
                        placeholder="Search name, email, workspace..."
                        value={adminQuery}
                        onChange={(e) => setAdminQuery(e.target.value)}
                        className="h-8 pl-8 text-xs"
                      />
                    </div>
                  </div>

                  {adminTab === 'workspaces' ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-border text-muted-foreground">
                          <tr>
                            <th className="py-2 pr-3">Workspace</th>
                            <th className="py-2 pr-3">Owner</th>
                            <th className="py-2 pr-3">WhatsApp</th>
                            <th className="py-2 pr-3">Plan / Status</th>
                            <th className="py-2 pr-3">Days Left</th>
                            <th className="py-2 pr-3">Joined</th>
                            <th className="py-2">Quick Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60">
                          {filteredWorkspaces.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="py-4 text-center text-muted-foreground">
                                No matching workspaces found.
                              </td>
                            </tr>
                          ) : (
                            filteredWorkspaces.map((ws) => (
                              <tr key={ws.accountId}>
                                <td className="py-2.5 pr-3">
                                  <div className="font-medium">{ws.accountName}</div>
                                  <div className="text-[11px] text-muted-foreground">
                                    {ws.memberCount ?? 1} member(s)
                                  </div>
                                </td>
                                <td className="py-2.5 pr-3">
                                  <div className="font-medium">{ws.ownerName || '—'}</div>
                                  <div className="text-[11px] text-muted-foreground">
                                    {ws.ownerEmail}
                                  </div>
                                </td>
                                <td className="py-2.5 pr-3">
                                  <span
                                    className={
                                      ws.whatsappConnected
                                        ? 'rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-400'
                                        : 'rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground'
                                    }
                                  >
                                    {ws.whatsappConnected ? 'Connected' : 'Not connected'}
                                  </span>
                                </td>
                                <td className="py-2.5 pr-3 capitalize">
                                  {ws.effective.planId} ({ws.effective.status})
                                </td>
                                <td className="py-2.5 pr-3">
                                  {ws.effective.isSuperAdmin
                                    ? 'Unlimited'
                                    : ws.effective.daysRemaining}
                                </td>
                                <td className="py-2.5 pr-3 text-muted-foreground">
                                  {new Date(ws.createdAt).toLocaleDateString()}
                                </td>
                                <td className="py-2.5">
                                  <div className="flex flex-wrap gap-1.5">
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="h-7 px-2 text-[11px]"
                                      disabled={updatingAccountId === ws.accountId}
                                      onClick={() =>
                                        handleAdminPlanChange(ws.accountId, 'growth', 90)
                                      }
                                    >
                                      Growth 3m
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="h-7 px-2 text-[11px]"
                                      disabled={updatingAccountId === ws.accountId}
                                      onClick={() =>
                                        handleAdminPlanChange(ws.accountId, 'growth', 365)
                                      }
                                    >
                                      Growth 12m
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="h-7 px-2 text-[11px]"
                                      disabled={updatingAccountId === ws.accountId}
                                      onClick={() =>
                                        handleAdminPlanChange(ws.accountId, 'business', 365)
                                      }
                                    >
                                      Business 12m
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="h-7 px-2 text-[11px]"
                                      disabled={updatingAccountId === ws.accountId}
                                      onClick={() =>
                                        handleAdminPlanChange(ws.accountId, 'trial', 7)
                                      }
                                    >
                                      Trial 7d
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-border text-muted-foreground">
                          <tr>
                            <th className="py-2 pr-3">User</th>
                            <th className="py-2 pr-3">Email</th>
                            <th className="py-2 pr-3">Role</th>
                            <th className="py-2 pr-3">Workspace &amp; Plan</th>
                            <th className="py-2 pr-3">WhatsApp</th>
                            <th className="py-2">Joined</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60">
                          {filteredUsers.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="py-4 text-center text-muted-foreground">
                                No matching users found.
                              </td>
                            </tr>
                          ) : (
                            filteredUsers.map((u) => (
                              <tr key={u.userId}>
                                <td className="py-2.5 pr-3">
                                  <div className="flex items-center gap-1.5 font-medium">
                                    <span>{u.fullName || '—'}</span>
                                    {u.isSuperAdmin && (
                                      <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-400">
                                        Super Admin
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-2.5 pr-3 text-muted-foreground">{u.email}</td>
                                <td className="py-2.5 pr-3 capitalize">{u.role}</td>
                                <td className="py-2.5 pr-3">
                                  <span className="font-medium">{u.workspaceName}</span>
                                  <span className="ml-1.5 text-[11px] text-muted-foreground capitalize">
                                    ({u.planId})
                                  </span>
                                </td>
                                <td className="py-2.5 pr-3">
                                  <span
                                    className={
                                      u.whatsappConnected
                                        ? 'rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-400'
                                        : 'rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground'
                                    }
                                  >
                                    {u.whatsappConnected ? 'Connected' : 'Not connected'}
                                  </span>
                                </td>
                                <td className="py-2.5 text-muted-foreground">
                                  {new Date(u.createdAt).toLocaleDateString()}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })()}
        </>
      )}
    </div>
  );
                                                                }
