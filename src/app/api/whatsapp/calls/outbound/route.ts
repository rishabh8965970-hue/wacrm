import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import {
  getCallsAdminClient,
  resolveAccountWhatsAppConfig,
} from '@/lib/whatsapp/call-config';
import {
  initiateMetaOutboundCall,
  type MetaCallError,
} from '@/lib/whatsapp/calling';
import { normalizePhone } from '@/lib/whatsapp/phone-utils';

export async function POST(request: Request) {
  try {
    const ctx = await requireRole('agent');
    const body = (await request.json().catch(() => null)) as {
      contactId?: string;
      conversationId?: string;
      to?: string;
      sdpOffer?: string;
    } | null;

    if (!body?.to || !body?.sdpOffer) {
      return NextResponse.json(
        { error: 'to and sdpOffer are required' },
        { status: 400 },
      );
    }

    const waConfig = await resolveAccountWhatsAppConfig(ctx.accountId);
    if (!waConfig) {
      return NextResponse.json(
        { error: 'WhatsApp Cloud API is not configured for this account.' },
        { status: 400 },
      );
    }

    const normalizedTo = normalizePhone(body.to);
    if (!normalizedTo) {
      return NextResponse.json(
        { error: 'Invalid recipient phone number.' },
        { status: 400 },
      );
    }

    const metaRes = await initiateMetaOutboundCall({
      phoneNumberId: waConfig.phoneNumberId,
      accessToken: waConfig.accessToken,
      to: normalizedTo,
      sdpOffer: body.sdpOffer,
    });

    const wacid = metaRes.calls?.[0]?.id || `outbound_${Date.now()}`;
    const admin = getCallsAdminClient();

    const { data: callRow, error: insertError } = await admin
      .from('whatsapp_calls')
      .insert({
        account_id: ctx.accountId,
        contact_id: body.contactId ?? null,
        conversation_id: body.conversationId ?? null,
        phone_number_id: waConfig.phoneNumberId,
        wacid,
        direction: 'outbound',
        from_number: waConfig.phoneNumberId,
        to_number: normalizedTo,
        status: 'ringing',
        assigned_agent_id: ctx.userId,
        answered_by: ctx.userId,
        sdp_offer: body.sdpOffer,
        started_at: new Date().toISOString(),
      })
      .select('*, contact:contacts(id, name, phone, avatar_url, call_permission_status)')
      .single();

    if (insertError) {
      console.error('[api/whatsapp/calls/outbound] insert failed:', insertError);
      return NextResponse.json(
        { error: insertError.message },
        { status: 500 },
      );
    }

    return NextResponse.json({ call: callRow });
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
