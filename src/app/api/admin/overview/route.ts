import { NextResponse } from 'next/server';
import { toErrorResponse } from '@/lib/auth/account';
import { requireSuperAdmin } from '@/lib/auth/super-admin';
import {
  DEFAULT_CYCLE_PRICES_INR,
  resolveEffectiveSubscription,
  type BillingSubscriptionRow,
} from '@/lib/billing/plans';
import {
  billingAdminClient,
  getConfiguredCyclePricesInr,
} from '@/lib/billing/server';

export async function GET() {
  try {
    await requireSuperAdmin();
    const admin = billingAdminClient();

    const [
      { data: accounts, error: accErr },
      { data: profiles, error: profErr },
      { data: subscriptions, error: subErr },
      { data: payments, error: payErr },
      { data: waConfigs },
      { data: contactRows },
      { data: conversationRows },
      { data: callRows },
      { data: platformRow },
    ] = await Promise.all([
      admin
        .from('accounts')
        .select('id, name, owner_user_id, is_suspended, suspended_reason, created_at')
        .order('created_at', { ascending: false }),
      admin
        .from('profiles')
        .select('id, user_id, account_id, full_name, email, account_role, is_super_admin, created_at')
        .order('created_at', { ascending: true }),
      admin.from('billing_subscriptions').select('*'),
      admin
        .from('billing_payments')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100),
      admin
        .from('whatsapp_config')
        .select('account_id, phone_number_id, waba_id, status, calling_enabled'),
      admin.from('contacts').select('account_id'),
      admin.from('conversations').select('account_id'),
      admin.from('whatsapp_calls').select('account_id'),
      admin
        .from('platform_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle(),
    ]);

    const configuredPrices = await getConfiguredCyclePricesInr();
    const monthlyPaiseEstimate = Math.round((configuredPrices['3m'] * 100) / 3);

    if (accErr || profErr || subErr || payErr) {
      const firstErr = accErr || profErr || subErr || payErr;
      console.error('[api/admin/overview] query failed:', firstErr);
      return NextResponse.json(
        { error: firstErr?.message || 'Database query failed' },
        { status: 500 },
      );
    }

    const subByAccount = new Map<string, BillingSubscriptionRow>();
    for (const s of (subscriptions ?? []) as BillingSubscriptionRow[]) {
      subByAccount.set(s.account_id, s);
    }

    const profilesByAccount = new Map<
      string,
      Array<{
        user_id: string;
        full_name: string | null;
        email: string;
        account_role: string | null;
        is_super_admin: boolean;
      }>
    >();
    for (const p of (profiles ?? []) as Array<{
      user_id: string;
      account_id: string | null;
      full_name: string | null;
      email: string;
      account_role: string | null;
      is_super_admin?: boolean;
    }>) {
      if (!p.account_id) continue;
      const list = profilesByAccount.get(p.account_id) ?? [];
      list.push({
        user_id: p.user_id,
        full_name: p.full_name,
        email: p.email,
        account_role: p.account_role,
        is_super_admin: Boolean(p.is_super_admin),
      });
      profilesByAccount.set(p.account_id, list);
    }

    const waByAccount = new Map<
      string,
      {
        displayPhoneNumber: string | null;
        phoneNumberId: string | null;
        callingEnabled: boolean;
      }
    >();
    for (const cfg of (waConfigs ?? []) as Array<{
      account_id: string;
      phone_number_id?: string | null;
      waba_id?: string | null;
      status?: string | null;
      calling_enabled?: boolean;
    }>) {
      waByAccount.set(cfg.account_id, {
        displayPhoneNumber: cfg.phone_number_id
          ? `ID: ${cfg.phone_number_id}`
          : null,
        phoneNumberId: cfg.phone_number_id ?? null,
        callingEnabled: Boolean(cfg.calling_enabled),
      });
    }

    const countByAccount = (rows: Array<{ account_id?: string | null }> | null) => {
      const m = new Map<string, number>();
      for (const r of rows ?? []) {
        if (!r.account_id) continue;
        m.set(r.account_id, (m.get(r.account_id) ?? 0) + 1);
      }
      return m;
    };

    const contactCounts = countByAccount(contactRows);
    const convCounts = countByAccount(conversationRows);
    const callCounts = countByAccount(callRows);

    const accountMap = new Map<string, { name: string; ownerEmail: string }>();

    let activePaid = 0;
    let activeTrials = 0;
    let expiredCount = 0;
    let suspendedCount = 0;
    let connectedWhatsAppCount = 0;
    let estimatedMrrPaise = 0;

    const tenants = (
      (accounts ?? []) as Array<{
        id: string;
        name: string;
        owner_user_id: string;
        is_suspended?: boolean;
        suspended_reason?: string | null;
        created_at: string;
      }>
    ).map((acc) => {
      const members = profilesByAccount.get(acc.id) ?? [];
      const owner =
        members.find((m) => m.user_id === acc.owner_user_id) ??
        members.find((m) => m.account_role === 'owner') ??
        members[0] ??
        null;

      accountMap.set(acc.id, {
        name: acc.name,
        ownerEmail: owner?.email ?? '',
      });

      const subRow = subByAccount.get(acc.id) ?? null;
      const effective = resolveEffectiveSubscription(subRow, {
        isSuperAdmin: owner?.is_super_admin,
      });

      const isSuspended = Boolean(acc.is_suspended);
      if (isSuspended) {
        suspendedCount++;
      } else if (
        !effective.isSuperAdmin &&
        effective.status === 'active' &&
        (effective.planId === 'growth' || effective.planId === 'business')
      ) {
        activePaid++;
        estimatedMrrPaise += monthlyPaiseEstimate;
      } else if (!effective.isSuperAdmin && effective.status === 'trialing' && effective.isActive) {
        activeTrials++;
      } else if (
        !effective.isSuperAdmin &&
        (!effective.isActive || effective.status === 'expired' || effective.status === 'cancelled')
      ) {
        expiredCount++;
      }

      const wa = waByAccount.get(acc.id) ?? null;
      const waConnected = Boolean(wa?.phoneNumberId);
      if (waConnected) connectedWhatsAppCount++;

      return {
        accountId: acc.id,
        workspaceName: acc.name,
        ownerUserId: acc.owner_user_id,
        ownerName: owner?.full_name || 'User',
        ownerEmail: owner?.email || '',
        isSuperAdminOwner: Boolean(owner?.is_super_admin),
        isSuspended,
        suspendedReason: acc.suspended_reason ?? null,
        memberCount: members.length,
        contactCount: contactCounts.get(acc.id) ?? 0,
        conversationCount: convCounts.get(acc.id) ?? 0,
        callCount: callCounts.get(acc.id) ?? 0,
        whatsappConnected: waConnected,
        displayPhoneNumber: wa?.displayPhoneNumber ?? null,
        callingEnabled: wa?.callingEnabled ?? false,
        subscription: subRow,
        effective,
        createdAt: acc.created_at,
      };
    });

    const formattedPayments = (
      (payments ?? []) as Array<{
        id: string;
        account_id: string;
        plan_id: string;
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
      }>
    ).map((p) => {
      const meta = accountMap.get(p.account_id);
      return {
        ...p,
        workspaceName: meta?.name || 'Workspace',
        ownerEmail: meta?.ownerEmail || '',
      };
    });

    const totalRevenuePaise = formattedPayments
      .filter((p) => p.status === 'paid')
      .reduce((sum, p) => sum + Number(p.amount_paise || 0), 0);

    return NextResponse.json({
      summary: {
        totalWorkspaces: tenants.length,
        totalUsers: (profiles ?? []).length,
        activePaid,
        activeTrials,
        expiredCount,
        suspendedCount,
        connectedWhatsAppCount,
        totalRevenuePaise,
        estimatedMrrPaise,
      },
      tenants,
      payments: formattedPayments,
      platformSettings: {
        autoFreeTrialEnabled: platformRow?.auto_free_trial_enabled ?? true,
        defaultTrialDays: platformRow?.default_trial_days ?? 7,
        planPricesInr: {
          '3m':
            (platformRow as { plan_price_3m_inr?: number } | null)
              ?.plan_price_3m_inr ?? DEFAULT_CYCLE_PRICES_INR['3m'],
          '6m':
            (platformRow as { plan_price_6m_inr?: number } | null)
              ?.plan_price_6m_inr ?? DEFAULT_CYCLE_PRICES_INR['6m'],
          '12m':
            (platformRow as { plan_price_12m_inr?: number } | null)
              ?.plan_price_12m_inr ?? DEFAULT_CYCLE_PRICES_INR['12m'],
        },
      },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
