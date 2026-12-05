import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import {
  DEFAULT_BILLING_CYCLE,
  PRIMARY_PAID_PLAN_ID,
  isBillingCycleId,
  isPaidPlanId,
} from '@/lib/billing/plans';
import { lookupAndValidateCoupon } from '@/lib/billing/coupons';
import { getConfiguredCyclePricesInr } from '@/lib/billing/server';

export async function POST(request: Request) {
  try {
    await requireRole('admin');
    const body = (await request.json().catch(() => ({}))) as {
      code?: unknown;
      planId?: unknown;
      cycle?: unknown;
    };

    const planId = isPaidPlanId(body.planId) ? body.planId : PRIMARY_PAID_PLAN_ID;
    const cycle = isBillingCycleId(body.cycle) ? body.cycle : DEFAULT_BILLING_CYCLE;
    const rawCode = typeof body.code === 'string' ? body.code : '';
    const cyclePrices = await getConfiguredCyclePricesInr();

    const result = await lookupAndValidateCoupon({
      rawCode,
      planId,
      cycle,
      overridePrices: cyclePrices,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      valid: true,
      coupon: result.summary,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
