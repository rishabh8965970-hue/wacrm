import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { isPaidPlanId } from '@/lib/billing/plans';
import {
  billingAdminClient,
  ensureAccountSubscription,
  finalizePaidOrder,
  verifyRazorpayPaymentSignature,
} from '@/lib/billing/server';

export async function POST(request: Request) {
  try {
    const ctx = await requireRole('admin');
    const body = (await request.json().catch(() => ({}))) as {
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
    };

    const orderId = body.razorpay_order_id?.trim() ?? '';
    const paymentId = body.razorpay_payment_id?.trim() ?? '';
    const signature = body.razorpay_signature?.trim() ?? '';
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() ?? '';

    if (!orderId || !paymentId || !signature || !keySecret) {
      return NextResponse.json(
        { error: 'Missing Razorpay payment verification parameters.' },
        { status: 400 },
      );
    }

    const valid = verifyRazorpayPaymentSignature({
      orderId,
      paymentId,
      signature,
      keySecret,
    });
    if (!valid) {
      return NextResponse.json(
        { error: 'Invalid payment signature.' },
        { status: 400 },
      );
    }

    const admin = billingAdminClient();
    const { data: paymentRow } = await admin
      .from('billing_payments')
      .select('id, account_id, plan_id, duration_days, coupon_id, status')
      .eq('razorpay_order_id', orderId)
      .maybeSingle();

    if (!paymentRow || paymentRow.account_id !== ctx.accountId) {
      return NextResponse.json(
        { error: 'Order does not belong to this workspace.' },
        { status: 403 },
      );
    }

    if (!isPaidPlanId(paymentRow.plan_id)) {
      return NextResponse.json({ error: 'Invalid plan on order.' }, { status: 400 });
    }

    const result = await finalizePaidOrder({
      paymentIdField: paymentRow.id,
      orderId,
      paymentId,
      signature,
      accountId: ctx.accountId,
      planId: paymentRow.plan_id,
      durationDays: paymentRow.duration_days,
      couponId: paymentRow.coupon_id,
    });

    const subscription =
      result.subscription ?? (await ensureAccountSubscription(ctx.accountId));

    return NextResponse.json({ ok: true, subscription });
  } catch (err) {
    return toErrorResponse(err);
  }
}
