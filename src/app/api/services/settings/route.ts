import { NextResponse } from 'next/server'
import { getCurrentAccount, requireRole, toErrorResponse } from '@/lib/auth/account'
import { ensureDefaultServiceCatalog, ensureServiceSettings } from '@/lib/services/catalog'
import {
  DEFAULT_HANDOVER_MESSAGE,
  DEFAULT_UNKNOWN_ESCALATION_MESSAGE,
  DEFAULT_WELCOME_MESSAGE,
} from '@/lib/services/defaults'

export async function GET() {
  try {
    const { supabase, accountId } = await getCurrentAccount()
    const { categories, items, seeded } = await ensureDefaultServiceCatalog(
      supabase,
      accountId,
    )
    const settings = await ensureServiceSettings(supabase, accountId)
    return NextResponse.json({ settings, categories, items, seeded })
  } catch (err) {
    return toErrorResponse(err)
  }
}

export async function POST(request: Request) {
  try {
    const { supabase, accountId } = await requireRole('admin')
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
    }

    if (body.seed_defaults === true) {
      const { categories, items } = await ensureDefaultServiceCatalog(
        supabase,
        accountId,
        { forceSeed: true },
      )
      const settings = await ensureServiceSettings(supabase, accountId)
      return NextResponse.json({ settings, categories, items, seeded: true })
    }

    const current = await ensureServiceSettings(supabase, accountId)
    const patch = {
      account_id: accountId,
      enabled: typeof body.enabled === 'boolean' ? body.enabled : current.enabled,
      welcome_message:
        typeof body.welcome_message === 'string' && body.welcome_message.trim()
          ? body.welcome_message.trim()
          : current.welcome_message || DEFAULT_WELCOME_MESSAGE,
      handover_message:
        typeof body.handover_message === 'string' && body.handover_message.trim()
          ? body.handover_message.trim()
          : current.handover_message || DEFAULT_HANDOVER_MESSAGE,
      unknown_escalation_message:
        typeof body.unknown_escalation_message === 'string' &&
        body.unknown_escalation_message.trim()
          ? body.unknown_escalation_message.trim()
          : current.unknown_escalation_message || DEFAULT_UNKNOWN_ESCALATION_MESSAGE,
      menu_keywords: Array.isArray(body.menu_keywords)
        ? body.menu_keywords.map((s: unknown) => String(s).trim()).filter(Boolean)
        : current.menu_keywords,
      handover_keywords: Array.isArray(body.handover_keywords)
        ? body.handover_keywords.map((s: unknown) => String(s).trim()).filter(Boolean)
        : current.handover_keywords,
      use_interactive_menu:
        typeof body.use_interactive_menu === 'boolean'
          ? body.use_interactive_menu
          : current.use_interactive_menu,
      welcome_on_any_first_message:
        typeof body.welcome_on_any_first_message === 'boolean'
          ? body.welcome_on_any_first_message
          : current.welcome_on_any_first_message,
      notify_operator_on_handover:
        typeof body.notify_operator_on_handover === 'boolean'
          ? body.notify_operator_on_handover
          : current.notify_operator_on_handover,
    }

    const { data, error } = await supabase
      .from('service_automation_settings')
      .upsert(patch, { onConflict: 'account_id' })
      .select('*')
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    return NextResponse.json({ settings: data })
  } catch (err) {
    return toErrorResponse(err)
  }
}
