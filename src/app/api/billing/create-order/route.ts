import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import {
  DEFAULT_BILLING_CYCLE,
  PRIMARY_PAID_PLAN_ID,
  getPlanCyclePricing,
  isBillingCycleId,
  isPaidPlanId,
} from '@/lib/billing/plans';
import { lookupAndValidateCoupon } from '@/lib/billing/coupons';
import {
  activateAccountPlan,
  billingAdminClient,
  createRazorpayOrder,
  formatOrderReceipt,
  getConfiguredCyclePricesInr,
  isRazorpayConfigured,
} from '@/lib/billing/server';

export async function POST(request: Request) {
  try {
    const ctx = await requireRole('admin');
    const body = (await request.json().catch(() => ({}))) as {
      planId?: unknown;
      cycle?: unknown;
      couponCode?: unknown;
    };

    const planId = isPaidPlanId(body.planId) ? body.planId : PRIMARY_PAID_PLAN_ID;
    const cycle = isBillingCycleId(body.cycle) ? body.cycle : DEFAULT_BILLING_CYCLE;
    const cyclePrices = await getConfiguredCyclePricesInr();
    const pricing = getPlanCyclePricing(planId, cycle, cyclePrices);

    let finalPaise = pricing.basePaise;
    let discountPaise = 0;
    let couponCode: string | null = null;
    let couponId: string | null = null;

    if (typeof body.couponCode === 'string' && body.couponCode.trim()) {
      const couponRes = await lookupAndValidateCoupon({
        rawCode: body.couponCode,
        planId,
        cycle,
        overridePrices: cyclePrices,
      });
      if (!couponRes.ok) {
        return NextResponse.json({ error: couponRes.error }, { status: 400 });
      }
      finalPaise = couponRes.summary.finalPaise;
      discountPaise = couponRes.summary.discountPaise;
      couponCode = couponRes.summary.code;
      couponId = couponRes.summary.id;
    }

    const admin = billingAdminClient();

    // 100% discount coupon path — activate plan directly without Razorpay payment
    if (finalPaise === 0) {
      if (couponId) {
        const { data: redeemed } = await admin.rpc(
          'increment_billing_coupon_usage',
          { p_coupon_id: couponId },
        );
        if (!redeemed) {
          return NextResponse.json(
            { error: 'Coupon usage limit was just reached.' },
            { status: 409 },
          );
        }
      }

      const freeRef = `coupon_${Date.now().toString(36)}`;
      await admin.from('billing_payments').insert({
        account_id: ctx.accountId,
        user_id: ctx.userId,
        plan_id: pricing.plan.id,
        billing_cycle: cycle,
        duration_days: pricing.days,
        base_amount_paise: pricing.basePaise,
        discount_amount_paise: discountPaise,
        amount_paise: 0,
        currency: 'INR',
        status: 'paid',
        coupon_code: couponCode,
        coupon_id: couponId,
        razorpay_order_id: freeRef,
        notes: {
          account_name: ctx.account.name,
          billing_cycle: cycle,
          coupon_code: couponCode ?? '',
        },
      });

      const subscription = await activateAccountPlan({
        accountId: ctx.accountId,
        planId: pricing.plan.id,
        days: pricing.days,
        razorpayOrderId: freeRef,
      });

      return NextResponse.json({
        freeActivated: true,
        subscription,
        planId: pricing.plan.id,
        planName: pricing.plan.name,
        billingCycle: cycle,
        durationDays: pricing.days,
        couponCode,
      });
    }

    if (!isRazorpayConfigured()) {
      return NextResponse.json(
        {
          error:
            'Razorpay checkout is not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Hostinger Environment Variables.',
        },
        { status: 503 },
      );
    }

    // Razorpay orders require minimum 100 paise (₹1)
    const chargePaise = Math.max(100, finalPaise);
    const order = await createRazorpayOrder({
      amountPaise: chargePaise,
      receipt: formatOrderReceipt(ctx.accountId),
      notes: {
        account_id: ctx.accountId,
        user_id: ctx.userId,
        plan_id: pricing.plan.id,
        billing_cycle: cycle,
        duration_days: String(pricing.days),
        ...(couponCode ? { coupon_code: couponCode } : {}),
      },
    });

    await admin.from('billing_payments').insert({
      account_id: ctx.accountId,
      user_id: ctx.userId,
      plan_id: pricing.plan.id,
      billing_cycle: cycle,
      duration_days: pricing.days,
      base_amount_paise: pricing.basePaise,
      discount_amount_paise: discountPaise,
      amount_paise: order.amount,
      currency: order.currency,
      status: 'created',
      coupon_code: couponCode,
      coupon_id: couponId,
      razorpay_order_id: order.id,
      notes: {
        account_name: ctx.account.name,
        billing_cycle: cycle,
        ...(couponCode ? { coupon_code: couponCode } : {}),
      },
    });

    const {
      data: { user },
    } = await ctx.supabase.auth.getUser();

    return NextResponse.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID!.trim(),
      planId: pricing.plan.id,
      planName: pricing.plan.name,
      billingCycle: cycle,
      cycleLabel: pricing.cycle.label,
      durationDays: pricing.days,
      baseAmount: pricing.basePaise,
      discountAmount: discountPaise,
      couponCode,
      accountName: ctx.account.name,
      email: user?.email ?? '',
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (message.includes('Razorpay')) {
      return NextResponse.json({ error: message }, { status: 502 });
    }
    return toErrorResponse(err);
  }
}
