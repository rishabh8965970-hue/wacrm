import { NextResponse } from 'next/server';
import { toErrorResponse } from '@/lib/auth/account';
import { requireSuperAdmin } from '@/lib/auth/super-admin';
import { isValidPlanId, type BillingPlanId, type BillingStatus } from '@/lib/billing/plans';
import { billingAdminClient, ensureAccountSubscription } from '@/lib/billing/server';

const VALID_STATUSES = new Set<BillingStatus>([
  'trialing',
  'active',
  'expired',
  'cancelled',
]);

export async function PATCH(
  request: Request,
  context: { params: Promise<{ accountId: string }> },
) {
  try {
    const adminCtx = await requireSuperAdmin();
    const { accountId } = await context.params;
    const body = (await request.json().catch(() => null)) as {
      planId?: BillingPlanId;
      status?: BillingStatus;
      extendDays?: number;
      isSuspended?: boolean;
      suspendedReason?: string | null;
    } | null;

    if (!body) {
      return NextResponse.json({ error: 'Request body required' }, { status: 400 });
    }

    const admin = billingAdminClient();

    // Verify account exists
    const { data: targetAccount, error: accLookupErr } = await admin
      .from('accounts')
      .select('id, owner_user_id, is_suspended')
      .eq('id', accountId)
      .maybeSingle();

    if (accLookupErr || !targetAccount) {
      return NextResponse.json({ error: 'Workspace not found' }, { status: 404 });
    }

    // Account suspension toggle
    if (typeof body.isSuspended === 'boolean') {
      if (body.isSuspended && accountId === adminCtx.accountId) {
        return NextResponse.json(
          { error: 'Cannot suspend your own Super Admin workspace' },
          { status: 400 },
        );
      }

      const { error: suspErr } = await admin
        .from('accounts')
        .update({
          is_suspended: body.isSuspended,
          suspended_reason: body.isSuspended
            ? body.suspendedReason?.trim() || 'Suspended by platform admin'
            : null,
        })
        .eq('id', accountId);

      if (suspErr) {
        return NextResponse.json({ error: suspErr.message }, { status: 500 });
      }
    }

    // Plan / status / trial extension updates
    const shouldUpdateSub =
      body.planId !== undefined ||
      body.status !== undefined ||
      (typeof body.extendDays === 'number' && Number.isFinite(body.extendDays));

    let updatedSub = null;
    if (shouldUpdateSub) {
      const currentSub = await ensureAccountSubscription(accountId);
      const nextPlan: BillingPlanId =
        body.planId && isValidPlanId(body.planId)
          ? body.planId
          : (currentSub?.plan_id ?? 'trial');

      const nextStatus: BillingStatus =
        body.status && VALID_STATUSES.has(body.status)
          ? body.status
          : nextPlan === 'trial'
            ? 'trialing'
            : 'active';

      const extendDays =
        typeof body.extendDays === 'number' && Number.isFinite(body.extendDays)
          ? Math.max(0, Math.min(Math.round(body.extendDays), 3650))
          : 0;

      const now = new Date();
      const baseExpiryStr =
        nextPlan === 'trial'
          ? currentSub?.trial_ends_at
          : currentSub?.current_period_end;
      const baseMs =
        baseExpiryStr && new Date(baseExpiryStr).getTime() > now.getTime()
          ? new Date(baseExpiryStr).getTime()
          : now.getTime();

      const patch: Record<string, unknown> = {
        account_id: accountId,
        plan_id: nextPlan,
        status: nextStatus,
      };

      if (nextPlan === 'trial') {
        const targetMs =
          extendDays > 0
            ? baseMs + extendDays * 86_400_000
            : currentSub?.trial_ends_at && nextStatus === 'trialing'
              ? Math.max(new Date(currentSub.trial_ends_at).getTime(), now.getTime() + 7 * 86_400_000)
              : now.getTime() + 7 * 86_400_000;
        patch.trial_ends_at = new Date(targetMs).toISOString();
      } else if (nextPlan === 'starter') {
        patch.current_period_start = now.toISOString();
        patch.current_period_end = null;
      } else {
        const targetMs =
          extendDays > 0
            ? baseMs + extendDays * 86_400_000
            : baseExpiryStr && new Date(baseExpiryStr).getTime() > now.getTime()
              ? new Date(baseExpiryStr).getTime()
              : now.getTime() + 30 * 86_400_000;
        patch.current_period_start =
          currentSub?.current_period_start ?? now.toISOString();
        patch.current_period_end = new Date(targetMs).toISOString();
      }

      const { data: subUpserted, error: subUpdateErr } = await admin
        .from('billing_subscriptions')
        .upsert(patch, { onConflict: 'account_id' })
        .select('*')
        .single();

      if (subUpdateErr) {
        return NextResponse.json(
          { error: subUpdateErr.message },
          { status: 500 },
        );
      }
      updatedSub = subUpserted;
    }

    return NextResponse.json({
      success: true,
      subscription: updatedSub,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
