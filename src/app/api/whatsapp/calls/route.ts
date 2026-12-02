import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { computeCallAnalytics } from '@/lib/whatsapp/calling';
import type { AccountRole } from '@/lib/auth/roles';
import type { AccountMember, WhatsAppCall } from '@/types';

export async function GET(request: Request) {
  try {
    const ctx = await requireRole('viewer');
    const { searchParams } = new URL(request.url);
    const daysParam = Number.parseInt(searchParams.get('days') || '30', 10);
    const days = Number.isFinite(daysParam) && daysParam > 0 ? Math.min(daysParam, 365) : 30;
    const statusFilter = searchParams.get('status');
    const directionFilter = searchParams.get('direction');

    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

    let query = ctx.supabase
      .from('whatsapp_calls')
      .select('*, contact:contacts(id, name, phone, avatar_url, call_permission_status, call_permission_expires_at, call_permission_is_permanent)')
      .eq('account_id', ctx.accountId)
      .gte('started_at', since)
      .order('started_at', { ascending: false })
      .limit(250);

    if (statusFilter && statusFilter !== 'all') {
      query = query.eq('status', statusFilter);
    }
    if (directionFilter === 'inbound' || directionFilter === 'outbound') {
      query = query.eq('direction', directionFilter);
    }

    const [{ data: callsData, error: callsError }, { data: membersData }] =
      await Promise.all([
        query,
        ctx.supabase
          .from('profiles')
          .select('user_id, full_name, email, avatar_url, account_role, created_at')
          .eq('account_id', ctx.accountId)
          .order('created_at', { ascending: true }),
      ]);

    if (callsError) {
      console.error('[api/whatsapp/calls] query failed:', callsError);
      return NextResponse.json({ error: callsError.message }, { status: 500 });
    }

    const calls = (callsData ?? []) as WhatsAppCall[];
    const members: AccountMember[] = (membersData ?? []).map((m) => ({
      user_id: m.user_id as string,
      full_name: (m.full_name as string) || 'Agent',
      email: (m.email as string | null) ?? null,
      avatar_url: (m.avatar_url as string | null) ?? null,
      role: (m.account_role as AccountRole) || 'agent',
      joined_at: m.created_at as string,
    }));

    const analytics = computeCallAnalytics(calls, members);

    return NextResponse.json({
      calls,
      members,
      analytics,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
