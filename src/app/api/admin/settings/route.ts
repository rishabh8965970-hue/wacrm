import { NextResponse } from 'next/server';
import { toErrorResponse } from '@/lib/auth/account';
import { requireSuperAdmin } from '@/lib/auth/super-admin';
import {
  DEFAULT_CYCLE_PRICES_INR,
  type CyclePricesInr,
} from '@/lib/billing/plans';
import {
  billingAdminClient,
  getConfiguredCyclePricesInr,
} from '@/lib/billing/server';

function sanitizePlanPrice(val: unknown): number | null {
  if (typeof val !== 'number' || !Number.isFinite(val)) return null;
  const rounded = Math.round(val);
  if (rounded < 1 || rounded > 1_000_000) return null;
  return rounded;
}

export async function GET() {
  try {
    await requireSuperAdmin();
    const admin = billingAdminClient();
    const [{ data, error }, planPricesInr] = await Promise.all([
      admin
        .from('platform_settings')
        .select('auto_free_trial_enabled, default_trial_days, updated_at')
        .eq('id', 1)
        .maybeSingle(),
      getConfiguredCyclePricesInr(),
    ]);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      autoFreeTrialEnabled: data?.auto_free_trial_enabled ?? true,
      defaultTrialDays: data?.default_trial_days ?? 7,
      planPricesInr,
      updatedAt: data?.updated_at ?? null,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function PATCH(request: Request) {
  try {
    await requireSuperAdmin();
    const body = (await request.json().catch(() => null)) as {
      autoFreeTrialEnabled?: boolean;
      defaultTrialDays?: number;
      planPricesInr?: Partial<CyclePricesInr>;
    } | null;

    if (!body) {
      return NextResponse.json({ error: 'Request body required' }, { status: 400 });
    }

    const patch: Record<string, unknown> = {
      id: 1,
      updated_at: new Date().toISOString(),
    };

    if (typeof body.autoFreeTrialEnabled === 'boolean') {
      patch.auto_free_trial_enabled = body.autoFreeTrialEnabled;
    }
    if (
      typeof body.defaultTrialDays === 'number' &&
      Number.isFinite(body.defaultTrialDays)
    ) {
      patch.default_trial_days = Math.max(
        1,
        Math.min(Math.round(body.defaultTrialDays), 365),
      );
    }

    if (body.planPricesInr && typeof body.planPricesInr === 'object') {
      const p3 = sanitizePlanPrice(body.planPricesInr['3m']);
      const p6 = sanitizePlanPrice(body.planPricesInr['6m']);
      const p12 = sanitizePlanPrice(body.planPricesInr['12m']);
      if (p3 !== null) patch.plan_price_3m_inr = p3;
      if (p6 !== null) patch.plan_price_6m_inr = p6;
      if (p12 !== null) patch.plan_price_12m_inr = p12;
      if (p3 === null && p6 === null && p12 === null) {
        return NextResponse.json(
          { error: 'Enter valid prices (₹1 – ₹10,00,000).' },
          { status: 400 },
        );
      }
    }

    const admin = billingAdminClient();
    const { data, error } = await admin
      .from('platform_settings')
      .upsert(patch, { onConflict: 'id' })
      .select('*')
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || 'Failed to save platform settings' },
        { status: 500 },
      );
    }

    const row = data as {
      auto_free_trial_enabled: boolean;
      default_trial_days: number;
      plan_price_3m_inr?: number | null;
      plan_price_6m_inr?: number | null;
      plan_price_12m_inr?: number | null;
      updated_at: string;
    };

    return NextResponse.json({
      autoFreeTrialEnabled: row.auto_free_trial_enabled,
      defaultTrialDays: row.default_trial_days,
      planPricesInr: {
        '3m': row.plan_price_3m_inr ?? DEFAULT_CYCLE_PRICES_INR['3m'],
        '6m': row.plan_price_6m_inr ?? DEFAULT_CYCLE_PRICES_INR['6m'],
        '12m': row.plan_price_12m_inr ?? DEFAULT_CYCLE_PRICES_INR['12m'],
      },
      updatedAt: row.updated_at,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
