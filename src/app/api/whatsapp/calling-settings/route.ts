import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import {
  getCallsAdminClient,
  resolveAccountWhatsAppConfig,
} from '@/lib/whatsapp/call-config';
import {
  getMetaCallingSettings,
  updateMetaCallingSettings,
  type MetaCallError,
  type MetaCallingConfigPayload,
} from '@/lib/whatsapp/calling';

export async function GET() {
  try {
    const ctx = await requireRole('viewer');
    const waConfig = await resolveAccountWhatsAppConfig(ctx.accountId);
    if (!waConfig) {
      return NextResponse.json(
        { error: 'WhatsApp Cloud API is not configured.' },
        { status: 400 },
      );
    }

    let metaCalling: MetaCallingConfigPayload | null = null;
    let metaError: string | null = null;

    try {
      const res = await getMetaCallingSettings({
        phoneNumberId: waConfig.phoneNumberId,
        accessToken: waConfig.accessToken,
      });
      metaCalling = res.calling ?? null;
    } catch (err) {
      const mErr = err as MetaCallError;
      metaError = mErr.message || 'Could not load Meta calling settings';
    }

    return NextResponse.json({
      phoneNumberId: waConfig.phoneNumberId,
      callingEnabled:
        metaCalling?.status === 'ENABLED'
          ? true
          : metaCalling?.status === 'DISABLED'
            ? false
            : waConfig.callingEnabled,
      callbackPermissionEnabled:
        metaCalling?.callback_permission_status === 'ENABLED'
          ? true
          : metaCalling?.callback_permission_status === 'DISABLED'
            ? false
            : waConfig.callbackPermissionEnabled,
      metaCalling,
      metaError,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireRole('admin');
    const body = (await request.json().catch(() => null)) as {
      enabled?: boolean;
      callbackPermissionEnabled?: boolean;
      callIconVisibility?: 'DEFAULT' | 'DISABLE_ALL';
    } | null;

    if (typeof body?.enabled !== 'boolean') {
      return NextResponse.json(
        { error: 'enabled boolean is required' },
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

    const callbackEnabled = body.callbackPermissionEnabled !== false;
    const callingPayload: MetaCallingConfigPayload = {
      status: body.enabled ? 'ENABLED' : 'DISABLED',
      call_icon_visibility: body.callIconVisibility ?? 'DEFAULT',
      callback_permission_status: callbackEnabled ? 'ENABLED' : 'DISABLED',
    };

    await updateMetaCallingSettings({
      phoneNumberId: waConfig.phoneNumberId,
      accessToken: waConfig.accessToken,
      calling: callingPayload,
    });

    const admin = getCallsAdminClient();
    await admin
      .from('whatsapp_config')
      .update({
        calling_enabled: body.enabled,
        callback_permission_enabled: callbackEnabled,
      })
      .eq('id', waConfig.id);

    return NextResponse.json({
      success: true,
      callingEnabled: body.enabled,
      callbackPermissionEnabled: callbackEnabled,
      metaCalling: callingPayload,
    });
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
