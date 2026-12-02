import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import {
  getCallsAdminClient,
  resolveAccountWhatsAppConfig,
} from '@/lib/whatsapp/call-config';
import {
  performMetaCallAction,
  type MetaCallError,
} from '@/lib/whatsapp/calling';

type RouteAction =
  | 'pre_accept'
  | 'accept'
  | 'reject'
  | 'terminate'
  | 'assign'
  | 'notes';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireRole('agent');
    const { id } = await context.params;
    const body = (await request.json().catch(() => null)) as {
      action?: RouteAction;
      sdpAnswer?: string;
      assignedAgentId?: string | null;
      notes?: string;
    } | null;

    if (!body?.action) {
      return NextResponse.json(
        { error: 'action is required' },
        { status: 400 },
      );
    }

    const admin = getCallsAdminClient();
    const { data: callRow, error: fetchError } = await admin
      .from('whatsapp_calls')
      .select('*')
      .eq('id', id)
      .eq('account_id', ctx.accountId)
      .maybeSingle();

    if (fetchError || !callRow) {
      return NextResponse.json({ error: 'Call not found' }, { status: 404 });
    }

    const now = new Date().toISOString();

    if (body.action === 'assign') {
      const { data: updated, error: updateError } = await admin
        .from('whatsapp_calls')
        .update({
          assigned_agent_id: body.assignedAgentId ?? null,
          updated_at: now,
        })
        .eq('id', id)
        .select('*, contact:contacts(id, name, phone, avatar_url, call_permission_status)')
        .single();

      if (updateError) {
        return NextResponse.json({ error: updateError.message }, { status: 500 });
      }
      return NextResponse.json({ call: updated });
    }

    if (body.action === 'notes') {
      const { data: updated, error: updateError } = await admin
        .from('whatsapp_calls')
        .update({
          notes: body.notes ?? '',
          updated_at: now,
        })
        .eq('id', id)
        .select('*, contact:contacts(id, name, phone, avatar_url, call_permission_status)')
        .single();

      if (updateError) {
        return NextResponse.json({ error: updateError.message }, { status: 500 });
      }
      return NextResponse.json({ call: updated });
    }

    const waConfig = await resolveAccountWhatsAppConfig(ctx.accountId);
    if (!waConfig) {
      return NextResponse.json(
        { error: 'WhatsApp Cloud API is not configured.' },
        { status: 400 },
      );
    }

    await performMetaCallAction({
      phoneNumberId: waConfig.phoneNumberId,
      accessToken: waConfig.accessToken,
      callId: callRow.wacid as string,
      action: body.action,
      sdpAnswer: body.sdpAnswer,
    });

    const patch: Record<string, unknown> = { updated_at: now };

    if (body.action === 'pre_accept') {
      patch.status = 'pre_accepted';
      if (body.sdpAnswer) patch.sdp_answer = body.sdpAnswer;
    } else if (body.action === 'accept') {
      patch.status = 'connected';
      patch.answered_by = ctx.userId;
      patch.assigned_agent_id = callRow.assigned_agent_id || ctx.userId;
      patch.answered_at = callRow.answered_at || now;
      if (body.sdpAnswer) patch.sdp_answer = body.sdpAnswer;
    } else if (body.action === 'reject') {
      patch.status = 'rejected';
      patch.ended_at = now;
      patch.end_reason = 'business_rejected';
    } else if (body.action === 'terminate') {
      const answeredAt = callRow.answered_at
        ? new Date(callRow.answered_at as string)
        : null;
      const endedDate = new Date(now);
      const dur = answeredAt
        ? Math.max(0, Math.round((endedDate.getTime() - answeredAt.getTime()) / 1000))
        : 0;
      patch.status = answeredAt ? 'completed' : 'missed';
      patch.ended_at = now;
      patch.duration_seconds = dur;
      patch.end_reason = 'business_terminated';
    }

    const { data: updated, error: updateError } = await admin
      .from('whatsapp_calls')
      .update(patch)
      .eq('id', id)
      .select('*, contact:contacts(id, name, phone, avatar_url, call_permission_status)')
      .single();

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ call: updated });
  } catch (err) {
    const metaErr = err as MetaCallError;
    if (metaErr?.status && metaErr.status >= 400) {
      return NextResponse.json(
        {
          error: metaErr.message,
          code: metaErr.code ?? null,
          subcode: metaErr.subcode ?? null,
          fbtrace_id: metaErr.fbtrace_id ?? null,
        },
        { status: metaErr.status >= 500 ? 502 : 400 },
      );
    }
    return toErrorResponse(err);
  }
}
