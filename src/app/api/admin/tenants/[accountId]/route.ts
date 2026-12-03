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

const DAY_MS = 86_400_000;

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
      grantTrialDays?: number;
      disableTrial?: boolean;
      isSuspended?: boolean;
      suspendedReason?: string | null;
    } | null;

    if (!body) {
      return NextResponse.json({ error: 'Request body required' }, { status: 400 });
    }

    const admin = billingAdminClient();

    const { data: targetAccount, error: accLookupErr } = await admin
      .from('accounts')
      .select('id, owner_user_id, is_suspended')
      .eq('id', accountId)
      .maybeSingle();

    if (accLookupErr || !targetAccount) {
      return NextResponse.json({ error: 'Workspace not found' }, { status: 404 });
    }

    // 1. Account Activate / Deactivate (DB flag + Supabase Auth ban/unban)
    if (typeof body.isSuspended === 'boolean') {
      if (body.isSuspended && accountId === adminCtx.accountId) {
        return NextResponse.json(
          { error: 'Cannot deactivate your own Super Admin workspace' },
          { status: 400 },
        );
      }

      const { data: memberProfiles } = await admin
        .from('profiles')
        .select('user_id, is_super_admin')
        .eq('account_id', accountId);

      if (body.isSuspended && memberProfiles?.some((p) => p.is_super_admin)) {
        return NextResponse.json(
          { error: 'Cannot deactivate a Super Admin account' },
          { status: 400 },
        );
      }

      const { error: suspErr } = await admin
        .from('accounts')
        .update({
          is_suspended: body.isSuspended,
          suspended_reason: body.isSuspended
            ? body.suspendedReason?.trim() || 'Deactivated by Super Admin'
            : null,
        })
        .eq('id', accountId);

      if (suspErr) {
        return NextResponse.json({ error: suspErr.message }, { status: 500 });
      }

      // Ban / unban auth users so deactivated IDs cannot log in at all
      const uids = new Set<string>(
        (memberProfiles ?? []).map((p) => p.user_id as string).filter(Boolean),
      );
      if (targetAccount.owner_user_id) {
        uids.add(targetAccount.owner_user_id as string);
      }
      for (const uid of uids) {
        if (uid === adminCtx.userId) continue;
        await admin.auth.admin.updateUserById(uid, {
          ban_duration: body.isSuspended ? '876000h' : 'none',
        });
      }
    }

    // 2. Plan, Free Trial (enable/disable), and Extra Days extension updates
    const hasTrialToggle =
      body.disableTrial === true ||
      (typeof body.grantTrialDays === 'number' && Number.isFinite(body.grantTrialDays));
    const shouldUpdateSub =
      hasTrialToggle ||
      body.planId !== undefined ||
      body.status !== undefined ||
      (typeof body.extendDays === 'number' && Number.isFinite(body.extendDays));

    let updatedSub = null;
    if (shouldUpdateSub) {
      const currentSub = await ensureAccountSubscription(accountId);
      const now = new Date();

      let nextPlan: BillingPlanId;
      let nextStatus: BillingStatus;

      if (body.disableTrial) {
        nextPlan = 'trial';
        nextStatus = 'expired';
      } else if (
        typeof body.grantTrialDays === 'number' &&
        Number.isFinite(body.grantTrialDays)
      ) {
        nextPlan = 'trial';
        nextStatus = 'trialing';
      } else {
        nextPlan =
          body.planId && isValidPlanId(body.planId)
            ? body.planId
            : (currentSub?.plan_id ?? 'trial');

        nextStatus =
          body.status && VALID_STATUSES.has(body.status)
            ? body.status
            : nextPlan === 'trial'
              ? 'trialing'
              : 'active';
      }

      const extendDays =
        typeof body.extendDays === 'number' && Number.isFinite(body.extendDays)
          ? Math.max(0, Math.min(Math.round(body.extendDays), 3650))
          : 0;

      // Auto-reactivate expired plans when Super Admin grants extra days
      if (extendDays > 0 && body.status === undefined && !body.disableTrial) {
        nextStatus = nextPlan === 'trial' ? 'trialing' : 'active';
      }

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

      if (body.disableTrial) {
        patch.trial_ends_at = now.toISOString();
      } else if (
        typeof body.grantTrialDays === 'number' &&
        Number.isFinite(body.grantTrialDays)
      ) {
        const trialDays = Math.max(1, Math.min(Math.round(body.grantTrialDays), 3650));
        patch.trial_ends_at = new Date(now.getTime() + trialDays * DAY_MS).toISOString();
      } else if (nextPlan === 'trial') {
        const targetMs =
          extendDays > 0
            ? baseMs + extendDays * DAY_MS
            : nextStatus === 'expired'
              ? now.toISOString()
              : currentSub?.trial_ends_at && nextStatus === 'trialing'
                ? Math.max(
                    new Date(currentSub.trial_ends_at).getTime(),
                    now.getTime() + 7 * DAY_MS,
                  )
                : now.getTime() + 7 * DAY_MS;
        patch.trial_ends_at =
          typeof targetMs === 'string'
            ? targetMs
            : new Date(targetMs).toISOString();
      } else if (nextPlan === 'starter') {
        patch.current_period_start = now.toISOString();
        patch.current_period_end = null;
      } else {
        const targetMs =
          extendDays > 0
            ? baseMs + extendDays * DAY_MS
            : nextStatus === 'expired' || nextStatus === 'cancelled'
              ? now.getTime()
              : baseExpiryStr && new Date(baseExpiryStr).getTime() > now.getTime()
                ? new Date(baseExpiryStr).getTime()
                : now.getTime() + 30 * DAY_MS;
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

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ accountId: string }> },
) {
  try {
    const adminCtx = await requireSuperAdmin();
    const { accountId } = await context.params;

    if (accountId === adminCtx.accountId) {
      return NextResponse.json(
        { error: 'Cannot delete your own Super Admin workspace' },
        { status: 400 },
      );
    }

    const admin = billingAdminClient();
    const { data: targetAccount, error: accErr } = await admin
      .from('accounts')
      .select('id, owner_user_id')
      .eq('id', accountId)
      .maybeSingle();

    if (accErr || !targetAccount) {
      return NextResponse.json({ error: 'Workspace not found' }, { status: 404 });
    }

    const { data: memberProfiles } = await admin
      .from('profiles')
      .select('user_id, is_super_admin')
      .eq('account_id', accountId);

    if (memberProfiles?.some((p) => p.is_super_admin)) {
      return NextResponse.json(
        { error: 'Cannot delete a Super Admin account' },
        { status: 400 },
      );
    }

    const userIdsToDelete = new Set<string>(
      (memberProfiles ?? []).map((p) => p.user_id as string).filter(Boolean),
    );
    if (targetAccount.owner_user_id) {
      userIdsToDelete.add(targetAccount.owner_user_id as string);
    }
    if (userIdsToDelete.has(adminCtx.userId)) {
      return NextResponse.json(
        { error: 'Cannot delete your own user account' },
        { status: 400 },
      );
    }

    // Delete workspace first so accounts.owner_user_id (ON DELETE RESTRICT)
    // does not block removing the Auth user right after, while workspace data
    // cascades automatically.
    const { error: delAccountErr } = await admin
      .from('accounts')
      .delete()
      .eq('id', accountId);

    if (delAccountErr) {
      return NextResponse.json(
        { error: delAccountErr.message },
        { status: 500 },
      );
    }

    const deletedAuthUsers: string[] = [];
    const authDeleteErrors: string[] = [];

    for (const uid of userIdsToDelete) {
      const { error: authDelErr } = await admin.auth.admin.deleteUser(uid);
      if (authDelErr) {
        authDeleteErrors.push(`${uid}: ${authDelErr.message}`);
      } else {
        deletedAuthUsers.push(uid);
      }
    }

    return NextResponse.json({
      success: true,
      deletedAccountId: accountId,
      deletedAuthUsers,
      authDeleteErrors,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
