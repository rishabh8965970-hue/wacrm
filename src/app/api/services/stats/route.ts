import { NextResponse } from 'next/server'
import { getCurrentAccount, toErrorResponse } from '@/lib/auth/account'

export async function GET() {
  try {
    const { supabase, accountId } = await getCurrentAccount()

    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

    const [
      customersRes,
      newConvRes,
      activeConvRes,
      pendingConvRes,
      handoverConvRes,
      aiHandledStatesRes,
      categoriesRes,
      itemsRes,
      statesRes,
      auditRes,
    ] = await Promise.all([
      supabase
        .from('contacts')
        .select('id', { count: 'exact', head: true })
        .eq('account_id', accountId),
      supabase
        .from('conversations')
        .select('id', { count: 'exact', head: true })
        .eq('account_id', accountId)
        .gte('created_at', since24h),
      supabase
        .from('conversations')
        .select('id', { count: 'exact', head: true })
        .eq('account_id', accountId)
        .in('status', ['open', 'pending']),
      supabase
        .from('conversations')
        .select('id', { count: 'exact', head: true })
        .eq('account_id', accountId)
        .eq('status', 'pending'),
      supabase
        .from('conversations')
        .select('id', { count: 'exact', head: true })
        .eq('account_id', accountId)
        .eq('ai_autoreply_disabled', true),
      supabase
        .from('service_conversation_states')
        .select('id, ai_handled_count')
        .eq('account_id', accountId),
      supabase
        .from('service_categories')
        .select('id, name, request_count, is_enabled')
        .eq('account_id', accountId)
        .order('request_count', { ascending: false }),
      supabase
        .from('service_items')
        .select('id, name, category_id, request_count, is_enabled')
        .eq('account_id', accountId)
        .order('request_count', { ascending: false })
        .limit(10),
      supabase
        .from('service_conversation_states')
        .select(
          'id, conversation_id, contact_id, step, selected_category_name, selected_service_name, ai_handled_count, handover_requested_at, last_interaction_at, contacts(name, phone), conversations(status, ai_autoreply_disabled, assigned_agent_id)',
        )
        .eq('account_id', accountId)
        .order('last_interaction_at', { ascending: false })
        .limit(30),
      supabase
        .from('service_audit_logs')
        .select('id, event_type, conversation_id, details, created_at')
        .eq('account_id', accountId)
        .order('created_at', { ascending: false })
        .limit(25),
    ])

    const stateRows = (aiHandledStatesRes.data ?? []) as Array<{
      id: string
      ai_handled_count: number
    }>
    const aiHandledConversations = stateRows.filter((r) => (r.ai_handled_count ?? 0) > 0).length

    return NextResponse.json({
      kpis: {
        totalWhatsappCustomers: customersRes.count ?? 0,
        newConversations: newConvRes.count ?? 0,
        activeConversations: activeConvRes.count ?? 0,
        aiHandledConversations,
        pendingOperatorReplies: pendingConvRes.count ?? 0,
        humanHandoverConversations: handoverConvRes.count ?? 0,
      },
      categoryStats: categoriesRes.data ?? [],
      mostRequestedServices: itemsRes.data ?? [],
      conversationStates: statesRes.data ?? [],
      auditLogs: auditRes.data ?? [],
    })
  } catch (err) {
    return toErrorResponse(err)
  }
}
