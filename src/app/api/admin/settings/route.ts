import { NextResponse } from 'next/server';
import { toErrorResponse } from '@/lib/auth/account';
import { requireSuperAdmin } from '@/lib/auth/super-admin';
import { billingAdminClient } from '@/lib/billing/server';

export async function GET() {
  try {
    await requireSuperAdmin();
    const admin = billingAdminClient();
    const { data, error } = await admin
      .from('platform_settings')
      .select('auto_free_trial_enabled, default_trial_days, updated_at')
      .eq('id', 1)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      autoFreeTrialEnabled: data?.auto_free_trial_enabled ?? true,
      defaultTrialDays: data?.default_trial_days ?? 7,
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

    const admin = billingAdminClient();
    const { data, error } = await admin
      .from('platform_settings')
      .upsert(patch, { onConflict: 'id' })
      .select('auto_free_trial_enabled, default_trial_days, updated_at')
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || 'Failed to save platform settings' },
        { status: 500 },
      );
    }

    return NextResponse.json({
      autoFreeTrialEnabled: data.auto_free_trial_enabled,
      defaultTrialDays: data.default_trial_days,
      updatedAt: data.updated_at,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
