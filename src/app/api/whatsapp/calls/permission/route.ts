import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import {
  getCallsAdminClient,
  resolveAccountWhatsAppConfig,
} from '@/lib/whatsapp/call-config';
import {
  getMetaCallPermission,
  sendMetaCallPermissionRequest,
  type MetaCallError,
} from '@/lib/whatsapp/calling';
import { normalizePhone } from '@/lib/whatsapp/phone-utils';

export async function GET(request: Request) {
  try {
    const ctx = await requireRole('viewer');
    const { searchParams } = new URL(request.url);
    const phone = normalizePhone(searchParams.get('phone') || '');
    const contactId = searchParams.get('contactId');

    if (!phone) {
      return NextResponse.json({ error: 'phone is required' }, { status: 400 });
    }

    const waConfig = await resolveAccountWhatsAppConfig(ctx.accountId);
    if (!waConfig) {
      return NextResponse.json(
        { error: 'WhatsApp Cloud API is not configured.' },
        { status: 400 },
      );
    }

    const result = await getMetaCallPermission({
      phoneNumberId: waConfig.phoneNumberId,
      accessToken: waConfig.accessToken,
      userWaId: phone,
    });

    if (contactId) {
      const admin = getCallsAdminClient();
      await admin
        .from('contacts')
        .update({
          call_permission_status: result.status,
          updated_at: new Date().toISOString(),
        })
        .eq('id', contactId)
        .eq('account_id', ctx.accountId);
    }

    return NextResponse.json(result);
  } catch (err) {
    const metaErr = err as MetaCallError;
    if (metaErr?.status && metaErr.status >= 400) {
      return NextResponse.json(
        {
          error: metaErr.message,
          code: metaErr.code ?? null,
        },
        { status: metaErr.status >= 500 ? 502 : 400 },
      );
    }
    return toErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireRole('agent');
    const body = (await request.json().catch(() => null)) as {
      contactId?: string;
      conversationId?: string;
      phone?: string;
      bodyText?: string;
    } | null;

    const normalized = normalizePhone(body?.phone || '');
    if (!normalized) {
      return NextResponse.json(
        { error: 'Valid phone number is required' },
        { status: 400 },
      );
    }

    const waConfig = await resolveAccountWhatsAppConfig(ctx.accountId);
    if (!waConfig) {
      return NextResponse.json(
        { error: 'WhatsApp Cloud API is not configured.' },
        { status: 400 },
      );
    }

    const messageText =
      body?.bodyText?.trim() ||
      'Hamari team aapse WhatsApp par voice call ke zariye baat karna chahti hai. Kya aap call allow karenge?';

    const metaRes = await sendMetaCallPermissionRequest({
      phoneNumberId: waConfig.phoneNumberId,
      accessToken: waConfig.accessToken,
      to: normalized,
      bodyText: messageText,
    });

    const admin = getCallsAdminClient();
    const now = new Date().toISOString();

    if (body?.contactId) {
      await admin
        .from('contacts')
        .update({
          call_permission_status: 'pending',
          updated_at: now,
        })
        .eq('id', body.contactId)
        .eq('account_id', ctx.accountId);
    }

    if (body?.conversationId) {
      await admin.from('messages').insert({
        conversation_id: body.conversationId,
        sender_type: 'agent',
        sender_id: ctx.userId,
        content_type: 'interactive',
        content_text: `Call permission request: ${messageText}`,
        message_id: metaRes.messages?.[0]?.id ?? null,
        status: 'sent',
        created_at: now,
      });

      await admin
        .from('conversations')
        .update({
          last_message_text: 'Call permission request sent',
          last_message_at: now,
          last_reply_at: now,
          updated_at: now,
        })
        .eq('id', body.conversationId);
    }

    return NextResponse.json({
      success: true,
      messageId: metaRes.messages?.[0]?.id ?? null,
      status: 'pending',
    });
  } catch (err) {
    const metaErr = err as MetaCallError;
    if (metaErr?.status && metaErr.status >= 400) {
      return NextResponse.json(
        {
          error: metaErr.message,
          code: metaErr.code ?? null,
          subcode: metaErr.subcode ?? null,
        },
        { status: metaErr.status >= 500 ? 502 : 400 },
      );
    }
    return toErrorResponse(err);
  }
}
