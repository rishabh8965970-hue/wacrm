import { NextResponse } from 'next/server';
import { requireRole, toErrorResponse } from '@/lib/auth/account';
import { billingAdminClient } from '@/lib/billing/server';
import type { MarketingWidgetConfig } from '@/types';

const DEFAULT_WIDGET_CONFIG: MarketingWidgetConfig = {
  enabled: true,
  phone: '',
  businessName: '',
  welcomeTitle: 'Chat with us on WhatsApp',
  greetingText: 'Namaste! Mujhe aapki service ke baare me jaankari chahiye.',
  buttonLabel: 'WhatsApp Chat',
  brandColor: '#25D366',
  position: 'right',
};

export async function GET() {
  try {
    const ctx = await requireRole('viewer');
    const admin = billingAdminClient();

    const [{ data: acc }, { data: optedOutRows }, { count: optedOutCount }] =
      await Promise.all([
        admin
          .from('accounts')
          .select('id, name, optout_confirmation_enabled, marketing_widget_config')
          .eq('id', ctx.accountId)
          .maybeSingle(),
        admin
          .from('contacts')
          .select('id, name, phone, opted_out_at, opted_out_reason')
          .eq('account_id', ctx.accountId)
          .eq('opted_out', true)
          .order('opted_out_at', { ascending: false })
          .limit(100),
        admin
          .from('contacts')
          .select('id', { count: 'exact', head: true })
          .eq('account_id', ctx.accountId)
          .eq('opted_out', true),
      ]);

    const rawCfg = (acc?.marketing_widget_config ?? {}) as Partial<MarketingWidgetConfig>;
    const widgetConfig: MarketingWidgetConfig = {
      ...DEFAULT_WIDGET_CONFIG,
      ...rawCfg,
      businessName: rawCfg.businessName || (acc?.name as string) || 'ChatStack Business',
    };

    return NextResponse.json({
      accountId: ctx.accountId,
      widgetConfig,
      optoutConfirmationEnabled: acc?.optout_confirmation_enabled !== false,
      optedOutCount: optedOutCount ?? 0,
      optedOutContacts: optedOutRows ?? [],
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await requireRole('admin');
    const body = (await request.json().catch(() => null)) as {
      widgetConfig?: Partial<MarketingWidgetConfig>;
      optoutConfirmationEnabled?: boolean;
    } | null;

    if (!body) {
      return NextResponse.json({ error: 'Request body required' }, { status: 400 });
    }

    const admin = billingAdminClient();
    const { data: currentAcc } = await admin
      .from('accounts')
      .select('marketing_widget_config, optout_confirmation_enabled, name')
      .eq('id', ctx.accountId)
      .maybeSingle();

    const patch: Record<string, unknown> = {};

    if (body.widgetConfig) {
      const existing = (currentAcc?.marketing_widget_config ?? {}) as Partial<MarketingWidgetConfig>;
      const cleanPhone = (body.widgetConfig.phone ?? existing.phone ?? '').replace(/[^\d]/g, '');
      const merged: MarketingWidgetConfig = {
        ...DEFAULT_WIDGET_CONFIG,
        ...existing,
        ...body.widgetConfig,
        phone: cleanPhone,
        position: body.widgetConfig.position === 'left' ? 'left' : 'right',
        brandColor: /^#[0-9a-fA-F]{6}$/.test(body.widgetConfig.brandColor ?? '')
          ? (body.widgetConfig.brandColor as string)
          : existing.brandColor || DEFAULT_WIDGET_CONFIG.brandColor,
      };
      patch.marketing_widget_config = merged;
    }

    if (typeof body.optoutConfirmationEnabled === 'boolean') {
      patch.optout_confirmation_enabled = body.optoutConfirmationEnabled;
    }

    const { data: updated, error } = await admin
      .from('accounts')
      .update(patch)
      .eq('id', ctx.accountId)
      .select('optout_confirmation_enabled, marketing_widget_config')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      widgetConfig: updated.marketing_widget_config,
      optoutConfirmationEnabled: updated.optout_confirmation_enabled,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const ctx = await requireRole('agent');
    const body = (await request.json().catch(() => null)) as {
      action?: string;
      contactId?: string;
    } | null;

    if (body?.action !== 'resubscribe' || !body.contactId) {
      return NextResponse.json(
        { error: 'Valid resubscribe action and contactId required' },
        { status: 400 },
      );
    }

    const admin = billingAdminClient();
    const { error } = await admin
      .from('contacts')
      .update({
        opted_out: false,
        opted_out_at: null,
        opted_out_reason: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', body.contactId)
      .eq('account_id', ctx.accountId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return toErrorResponse(err);
  }
}
