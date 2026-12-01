import { NextResponse } from 'next/server';
import { getCurrentAccount, requireRole, toErrorResponse } from '@/lib/auth/account';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import {
  DEFAULT_FOLLOWUP_DELAY_MINUTES,
  DEFAULT_FOLLOWUP_MESSAGE,
  findEligibleFollowupConversations,
  parseFollowupDelayMinutes,
  runFollowupSweep,
  type FollowupSettings,
} from '@/lib/whatsapp/followup';

export async function GET() {
  try {
    const ctx = await getCurrentAccount();
    const admin = supabaseAdmin();

    const [{ data: acc, error: accErr }, { data: logs, error: logsErr }] =
      await Promise.all([
        admin
          .from('accounts')
          .select(
            'followup_enabled, followup_delay_minutes, followup_message, followup_ad_only',
          )
          .eq('id', ctx.accountId)
          .single(),
        ctx.supabase
          .from('followup_logs')
          .select(
            'id, phone, contact_name, lead_source, message_text, status, error_message, created_at',
          )
          .eq('account_id', ctx.accountId)
          .order('created_at', { ascending: false })
          .limit(20),
      ]);

    if (accErr || !acc) {
      return NextResponse.json({ error: 'Failed to load follow-up settings' }, { status: 500 });
    }
    if (logsErr) {
      return NextResponse.json({ error: logsErr.message }, { status: 500 });
    }

    const settings: FollowupSettings = {
      followup_enabled: Boolean(acc.followup_enabled),
      followup_delay_minutes:
        Number(acc.followup_delay_minutes) || DEFAULT_FOLLOWUP_DELAY_MINUTES,
      followup_message: (acc.followup_message as string) || DEFAULT_FOLLOWUP_MESSAGE,
      followup_ad_only: Boolean(acc.followup_ad_only),
    };

    const eligible = await findEligibleFollowupConversations(
      admin,
      ctx.accountId,
      settings,
      new Date(),
      50,
    );

    return NextResponse.json({
      settings,
      eligibleCount: eligible.length,
      logs: logs ?? [],
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await requireRole('admin');
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const delayMinutes = parseFollowupDelayMinutes(body.followup_delay_minutes);
    if (delayMinutes === null) {
      return NextResponse.json(
        { error: 'Delay must be between 15 and 1380 minutes (23h).' },
        { status: 400 },
      );
    }

    const message =
      typeof body.followup_message === 'string' ? body.followup_message.trim() : '';
    if (!message || message.length > 1000) {
      return NextResponse.json(
        { error: 'Follow-up message is required (max 1000 chars).' },
        { status: 400 },
      );
    }

    const admin = supabaseAdmin();
    const { data, error } = await admin
      .from('accounts')
      .update({
        followup_enabled: body.followup_enabled === true,
        followup_delay_minutes: delayMinutes,
        followup_message: message,
        followup_ad_only: body.followup_ad_only === true,
      })
      .eq('id', ctx.accountId)
      .select('followup_enabled, followup_delay_minutes, followup_message, followup_ad_only')
      .single();

    if (error || !data) {
      return NextResponse.json({ error: error?.message ?? 'Save failed' }, { status: 500 });
    }

    return NextResponse.json({ settings: data });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST() {
  try {
    const ctx = await requireRole('admin');
    const result = await runFollowupSweep({
      accountId: ctx.accountId,
      includeDisabled: true,
      limitPerAccount: 25,
    });
    return NextResponse.json(result);
  } catch (err) {
    return toErrorResponse(err);
  }
}
