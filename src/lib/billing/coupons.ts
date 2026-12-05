import type { BillingCycleId, CyclePricesInr, PaidPlanId } from './plans';
import { getPlanCyclePricing } from './plans';
import { billingAdminClient } from './server';

export type CouponDiscountType = 'percent' | 'fixed_inr';

export interface BillingCouponRow {
  id: string;
  code: string;
  description: string | null;
  discount_type: CouponDiscountType;
  discount_value: number;
  applicable_plans: string[];
  applicable_cycles: string[];
  max_uses: number | null;
  used_count: number;
  expires_at: string | null;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AppliedCouponSummary {
  id: string;
  code: string;
  description: string | null;
  discountType: CouponDiscountType;
  discountValue: number;
  baseInr: number;
  basePaise: number;
  discountInr: number;
  discountPaise: number;
  finalInr: number;
  finalPaise: number;
  durationDays: number;
}

export function normalizeCouponCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
}

export function evaluateCouponForPlan(params: {
  coupon: BillingCouponRow;
  planId: PaidPlanId;
  cycle: BillingCycleId;
  overridePrices?: Partial<CyclePricesInr>;
  now?: Date;
}): { ok: true; summary: AppliedCouponSummary } | { ok: false; error: string } {
  const { coupon, planId, cycle } = params;
  const nowMs = (params.now ?? new Date()).getTime();

  if (!coupon.is_active) {
    return { ok: false, error: 'This coupon code is currently inactive.' };
  }

  if (coupon.expires_at) {
    const expMs = new Date(coupon.expires_at).getTime();
    if (Number.isFinite(expMs) && expMs <= nowMs) {
      return { ok: false, error: 'This coupon code has expired.' };
    }
  }

  if (
    typeof coupon.max_uses === 'number' &&
    coupon.used_count >= coupon.max_uses
  ) {
    return {
      ok: false,
      error: 'This coupon code has reached its maximum usage limit.',
    };
  }

  if (
    Array.isArray(coupon.applicable_plans) &&
    coupon.applicable_plans.length > 0 &&
    !coupon.applicable_plans.includes(planId)
  ) {
    return {
      ok: false,
      error: `Coupon ${coupon.code} is not valid for the ${planId} plan.`,
    };
  }

  if (
    Array.isArray(coupon.applicable_cycles) &&
    coupon.applicable_cycles.length > 0 &&
    !coupon.applicable_cycles.includes(cycle)
  ) {
    return {
      ok: false,
      error: `Coupon ${coupon.code} is only valid on: ${coupon.applicable_cycles.join(', ')}.`,
    };
  }

  const pricing = getPlanCyclePricing(planId, cycle, params.overridePrices);
  const rawDiscountInr =
    coupon.discount_type === 'percent'
      ? Math.round((pricing.baseInr * coupon.discount_value) / 100)
      : coupon.discount_value;

  const discountInr = Math.max(0, Math.min(pricing.baseInr, rawDiscountInr));
  const finalInr = Math.max(0, pricing.baseInr - discountInr);

  return {
    ok: true,
    summary: {
      id: coupon.id,
      code: coupon.code,
      description: coupon.description,
      discountType: coupon.discount_type,
      discountValue: coupon.discount_value,
      baseInr: pricing.baseInr,
      basePaise: pricing.basePaise,
      discountInr,
      discountPaise: discountInr * 100,
      finalInr,
      finalPaise: finalInr * 100,
      durationDays: pricing.days,
    },
  };
}

export async function lookupAndValidateCoupon(params: {
  rawCode: string;
  planId: PaidPlanId;
  cycle: BillingCycleId;
  overridePrices?: Partial<CyclePricesInr>;
}): Promise<
  { ok: true; coupon: BillingCouponRow; summary: AppliedCouponSummary } | { ok: false; error: string }
> {
  const code = normalizeCouponCode(params.rawCode);
  if (!code || code.length < 3) {
    return { ok: false, error: 'Please enter a valid coupon code.' };
  }

  const admin = billingAdminClient();
  const { data, error } = await admin
    .from('billing_coupons')
    .select('*')
    .eq('code', code)
    .maybeSingle();

  if (error) {
    return { ok: false, error: 'Could not verify coupon code right now.' };
  }
  if (!data) {
    return { ok: false, error: `Coupon "${code}" was not found.` };
  }

  const coupon = data as BillingCouponRow;
  const evaluated = evaluateCouponForPlan({
    coupon,
    planId: params.planId,
    cycle: params.cycle,
    overridePrices: params.overridePrices,
  });
  if (!evaluated.ok) {
    return evaluated;
  }

  return { ok: true, coupon, summary: evaluated.summary };
}
