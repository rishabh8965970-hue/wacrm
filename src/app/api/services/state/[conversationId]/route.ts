import { NextResponse } from 'next/server'
import { getCurrentAccount, toErrorResponse } from '@/lib/auth/account'

type Params = { params: Promise<{ conversationId: string }> }

export async function GET(_request: Request, { params }: Params) {
  try {
    const { supabase, accountId } = await getCurrentAccount()
    const { conversationId } = await params

    const [{ data: state }, { data: settings }] = await Promise.all([
      supabase
        .from('service_conversation_states')
        .select('step, selected_category_name, selected_service_name, handover_requested_at')
        .eq('account_id', accountId)
        .eq('conversation_id', conversationId)
        .maybeSingle(),
      supabase
        .from('service_automation_settings')
        .select('enabled')
        .eq('account_id', accountId)
        .maybeSingle(),
    ])

    return NextResponse.json({
      serviceAutomationEnabled: settings?.enabled === true,
      state: state ?? null,
    })
  } catch (err) {
    return toErrorResponse(err)
  }
}
