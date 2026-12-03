import { NextResponse } from 'next/server';
import { toErrorResponse } from '@/lib/auth/account';
import { requireSuperAdmin } from '@/lib/auth/super-admin';
import { isBillingCycleId, isPaidPlanId } from '@/lib/billing/plans';
import { normalizeCouponCode, type CouponDiscountType } from '@/lib/billing/coupons';
import { billingAdminClient } from '@/lib/billing/server';

export async function GET() {
  try {
    await requireSuperAdmin();
    const admin = billingAdminClient();
    const { data, error } = await admin
      .from('billing_coupons')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ coupons: data ?? [] });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const adminCtx = await requireSuperAdmin();
    const body = (await request.json().catch(() => null)) as {
      code?: string;
      description?: string;
      discountType?: CouponDiscountType;
      discountValue?: number;
      applicablePlans?: string[];
      applicableCycles?: string[];
      maxUses?: number | null;
      expiresAt?: string | null;
    } | null;

    if (!body) {
      return NextResponse.json({ error: 'Request body required' }, { status: 400 });
    }

    const code = normalizeCouponCode(body.code ?? '');
    if (code.length < 3 || code.length > 32) {
      return NextResponse.json(
        { error: 'Coupon code must be 3–32 characters (letters, numbers, - or _).' },
        { status: 400 },
      );
    }

    const discountType: CouponDiscountType =
      body.discountType === 'fixed_inr' ? 'fixed_inr' : 'percent';
    const discountValue = Number(body.discountValue);

    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      return NextResponse.json(
        { error: 'Discount value must be greater than 0.' },
        { status: 400 },
      );
    }

    if (discountType === 'percent' && discountValue > 100) {
      return NextResponse.json(
        { error: 'Percentage discount cannot exceed 100%.' },
        { status: 400 },
      );
    }

    const rawPlans = Array.isArray(body.applicablePlans)
      ? body.applicablePlans.filter((p) => isPaidPlanId(p))
      : ['growth', 'business'];
    const applicablePlans =
      rawPlans.length > 0 ? rawPlans : ['growth', 'business'];

    const rawCycles = Array.isArray(body.applicableCycles)
      ? body.applicableCycles.filter((c) => isBillingCycleId(c))
      : ['3m', '6m', '12m'];
    const applicableCycles =
      rawCycles.length > 0 ? rawCycles : ['3m', '6m', '12m'];

    let maxUses: number | null = null;
    if (body.maxUses !== null && body.maxUses !== undefined && String(body.maxUses).trim() !== '') {
      const parsed = Math.floor(Number(body.maxUses));
      if (!Number.isFinite(parsed) || parsed < 1) {
        return NextResponse.json(
          { error: 'Max uses must be at least 1 or left blank for unlimited.' },
          { status: 400 },
        );
      }
      maxUses = parsed;
    }

    let expiresAt: string | null = null;
    if (body.expiresAt && body.expiresAt.trim()) {
      const d = new Date(body.expiresAt.trim());
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json({ error: 'Invalid expiry date.' }, { status: 400 });
      }
      // If a date-only string YYYY-MM-DD is provided, expire at end of that day UTC
      if (/^\d{4}-\d{2}-\d{2}$/.test(body.expiresAt.trim())) {
        d.setUTCHours(23, 59, 59, 999);
      }
      expiresAt = d.toISOString();
    }

    const admin = billingAdminClient();
    const { data: existing } = await admin
      .from('billing_coupons')
      .select('id')
      .eq('code', code)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { error: `Coupon code "${code}" already exists.` },
        { status: 409 },
      );
    }

    const { data, error } = await admin
      .from('billing_coupons')
      .insert({
        code,
        description: body.description?.trim() || null,
        discount_type: discountType,
        discount_value: Math.round(discountValue),
        applicable_plans: applicablePlans,
        applicable_cycles: applicableCycles,
        max_uses: maxUses,
        expires_at: expiresAt,
        is_active: true,
        created_by: adminCtx.userId,
      })
      .select('*')
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message ?? 'Failed to create coupon' },
        { status: 500 },
      );
    }

    return NextResponse.json({ coupon: data }, { status: 201 });
  } catch (err) {
    return toErrorResponse(err);
  }
}
