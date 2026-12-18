import type { SupabaseClient } from '@supabase/supabase-js'
import { supabaseAdmin } from '@/lib/flows/admin-client'
import { engineSendInteractiveList, engineSendText } from '@/lib/flows/meta-send'
import { buildConversationContext } from '@/lib/ai/context'
import type { ChatMessage } from '@/lib/ai/types'
import type { InteractiveListPayload } from '@/lib/whatsapp/interactive'
import { ensureDefaultServiceCatalog } from './catalog'
import { generateServiceAiReply, type ServiceAiAnswerResult } from './ai-qa'
import {
  buildCategoryInteractive,
  buildMainMenuInteractive,
  formatCategoryMenuText,
  formatMainMenuText,
  formatServiceDetailText,
  isMainMenuCommand,
  isOperatorHandoverRequest,
  matchCategorySelection,
  matchServiceItemSelection,
} from './parser'
import type {
  ServiceCategory,
  ServiceConversationState,
  ServiceDispatchResult,
  ServiceInboundMessage,
  ServiceItem,
} from './types'

export interface ServiceTransport {
  sendText: (text: string) => Promise<void>
  sendList: (payload: InteractiveListPayload) => Promise<void>
}

export interface DispatchServiceInput {
  accountId: string
  userId: string
  conversationId: string
  contactId: string
  message: ServiceInboundMessage
  /** Optional DB override for testing or custom contexts; defaults to supabaseAdmin(). */
  db?: SupabaseClient
  /** Optional transport override (e.g. simulator or tests). */
  transport?: ServiceTransport
  /** Optional AI Q&A override for deterministic tests. */
  aiResponder?: (args: {
    query: string
    history: ChatMessage[]
    categories: ServiceCategory[]
    items: ServiceItem[]
    state: ServiceConversationState
  }) => Promise<ServiceAiAnswerResult>
}

async function logAudit(
  db: SupabaseClient,
  args: {
    accountId: string
    conversationId: string
    contactId: string
    eventType: string
    categoryId?: string | null
    serviceId?: string | null
    details?: Record<string, unknown>
  },
): Promise<void> {
  try {
    const { error } = await db.from('service_audit_logs').insert({
      account_id: args.accountId,
      conversation_id: args.conversationId,
      contact_id: args.contactId,
      event_type: args.eventType,
      category_id: args.categoryId ?? null,
      service_id: args.serviceId ?? null,
      details: args.details ?? {},
    })
    if (error) console.warn('[services] audit log error:', error.message)
  } catch (err) {
    console.warn('[services] audit log exception:', err)
  }
}

async function notifyOperators(
  db: SupabaseClient,
  args: {
    accountId: string
    conversationId: string
    contactId: string
    title: string
    body: string
  },
): Promise<void> {
  try {
    const { data: members } = await db
      .from('account_members')
      .select('user_id, role')
      .eq('account_id', args.accountId)
      .in('role', ['owner', 'admin', 'agent'])

    const recipients = (members ?? []) as Array<{ user_id: string }>
    if (recipients.length === 0) return

    await db.from('notifications').insert(
      recipients.map((m) => ({
        account_id: args.accountId,
        user_id: m.user_id,
        type: 'conversation_assigned',
        conversation_id: args.conversationId,
        contact_id: args.contactId,
        actor_user_id: null,
        title: args.title,
        body: args.body,
      })),
    )
  } catch (err) {
    console.warn('[services] notifyOperators failed:', err)
  }
}

async function sendTextOrList(
  transport: ServiceTransport,
  interactive: InteractiveListPayload | null,
  fallbackText: string,
  useInteractive: boolean,
  replies: string[],
): Promise<void> {
  if (useInteractive && interactive) {
    try {
      await transport.sendList(interactive)
      replies.push(interactive.body)
      return
    } catch (err) {
      console.warn('[services] sendList failed, falling back to text:', err)
    }
  }
  await transport.sendText(fallbackText)
  replies.push(fallbackText)
}

export async function dispatchInboundToServiceAutomation(
  input: DispatchServiceInput,
): Promise<ServiceDispatchResult> {
  const db = input.db ?? supabaseAdmin()
  const replies: string[] = []

  try {
    const { data: settings } = await db
      .from('service_automation_settings')
      .select('*')
      .eq('account_id', input.accountId)
      .maybeSingle()

    if (!settings || !settings.enabled) {
      return { handled: false, reason: 'disabled', replies }
    }

    const { data: conv } = await db
      .from('conversations')
      .select('id, assigned_agent_id, ai_autoreply_disabled')
      .eq('id', input.conversationId)
      .eq('account_id', input.accountId)
      .maybeSingle()

    if (!conv) return { handled: false, reason: 'error', replies }
    if (conv.assigned_agent_id) {
      return { handled: false, reason: 'assigned_to_human', replies }
    }
    if (conv.ai_autoreply_disabled) {
      return { handled: false, reason: 'handed_off', replies }
    }

    const transport: ServiceTransport = input.transport ?? {
      sendText: async (text: string) => {
        await engineSendText({
          accountId: input.accountId,
          userId: input.userId,
          conversationId: input.conversationId,
          contactId: input.contactId,
          text,
        })
      },
      sendList: async (payload: InteractiveListPayload) => {
        await engineSendInteractiveList({
          accountId: input.accountId,
          userId: input.userId,
          conversationId: input.conversationId,
          contactId: input.contactId,
          bodyText: payload.body,
          buttonLabel: payload.button_label,
          headerText: payload.header,
          footerText: payload.footer,
          sections: payload.sections,
        })
      },
    }

    const { categories, items } = await ensureDefaultServiceCatalog(db, input.accountId)
    const enabledCategories = categories.filter((c) => c.is_enabled)

    const { data: existingState } = await db
      .from('service_conversation_states')
      .select('*')
      .eq('conversation_id', input.conversationId)
      .maybeSingle()

    let state = (existingState as ServiceConversationState | null) ?? null
    const nowIso = new Date().toISOString()

    if (!state) {
      const { data: insertedState } = await db
        .from('service_conversation_states')
        .upsert(
          {
            account_id: input.accountId,
            conversation_id: input.conversationId,
            contact_id: input.contactId,
            step: 'main_menu',
            last_interaction_at: nowIso,
          },
          { onConflict: 'conversation_id' },
        )
        .select('*')
        .single()
      state = insertedState as ServiceConversationState
    }

    const text = (input.message.text ?? '').trim()
    const replyId = input.message.interactiveReplyId ?? null

    // 1. Check Operator Handover first (explicit request at any time)
    if (
      isOperatorHandoverRequest(
        text,
        replyId,
        settings,
        state.step,
        enabledCategories.length,
      )
    ) {
      const selectedSummary =
        [state.selected_category_name, state.selected_service_name].filter(Boolean).join(' → ') ||
        'General Service Enquiry'

      await Promise.all([
        db
          .from('conversations')
          .update({
            ai_autoreply_disabled: true,
            status: 'pending',
            ai_handoff_summary: `Selected Service: ${selectedSummary} | Customer requested Operator`,
            updated_at: nowIso,
          })
          .eq('id', input.conversationId)
          .eq('account_id', input.accountId),
        db
          .from('service_conversation_states')
          .update({
            step: 'operator_handover',
            handover_requested_at: nowIso,
            last_interaction_at: nowIso,
          })
          .eq('id', state.id),
      ])

      if (settings.notify_operator_on_handover) {
        await notifyOperators(db, {
          accountId: input.accountId,
          conversationId: input.conversationId,
          contactId: input.contactId,
          title: 'Customer Operator Handover',
          body: `Selected Service: ${selectedSummary}`,
        })
      }

      await logAudit(db, {
        accountId: input.accountId,
        conversationId: input.conversationId,
        contactId: input.contactId,
        eventType: 'handover_requested',
        categoryId: state.selected_category_id,
        serviceId: state.selected_service_id,
        details: { selectedSummary, triggerText: text.slice(0, 120) },
      })

      await transport.sendText(settings.handover_message)
      replies.push(settings.handover_message)

      return {
        handled: true,
        reason: 'operator_handover',
        replies,
        stateStep: 'operator_handover',
        selectedCategory: state.selected_category_name,
        selectedService: state.selected_service_name,
      }
    }

    // 2. Check MENU reset OR brand-new first message welcome
    const isBrandNewState = !existingState && settings.welcome_on_any_first_message
    const wantsMainMenu = isMainMenuCommand(text, settings, state.step)

    if (isBrandNewState || wantsMainMenu) {
      // Wait: if the first message ALREADY clearly names a category or specific question (like "PAN Card" or "आधार से PAN कैसे निकालें?"),
      // only skip welcome if it's NOT just a greeting keyword AND NOT brand-new blank greeting.
      const matchedDirectCategory =
        !wantsMainMenu &&
        text.length > 0 &&
        matchCategorySelection(text, replyId, categories, 'idle')

      if (!matchedDirectCategory) {
        await db
          .from('service_conversation_states')
          .update({
            step: 'main_menu',
            selected_category_id: null,
            selected_category_name: null,
            selected_service_id: null,
            selected_service_name: null,
            last_interaction_at: nowIso,
          })
          .eq('id', state.id)

        const menuText = formatMainMenuText(settings.welcome_message, categories)
        const interactive = buildMainMenuInteractive(settings.welcome_message, categories)
        await sendTextOrList(
          transport,
          interactive,
          menuText,
          settings.use_interactive_menu,
          replies,
        )

        await logAudit(db, {
          accountId: input.accountId,
          conversationId: input.conversationId,
          contactId: input.contactId,
          eventType: 'welcome_sent',
        })

        return {
          handled: true,
          reason: 'welcome_menu',
          replies,
          stateStep: 'main_menu',
          selectedCategory: null,
          selectedService: null,
        }
      }
    }

    // 3. Sub-service selection (interactive tap OR numbered choice in category_menu OR clear item phrase)
    const catItems = state.selected_category_id
      ? items.filter((i) => i.is_enabled && i.category_id === state.selected_category_id)
      : []

    const matchedItem = matchServiceItemSelection(text, replyId, catItems, items, state.step)
    if (matchedItem) {
      const parentCat = categories.find((c) => c.id === matchedItem.category_id) ?? null
      await Promise.all([
        db
          .from('service_conversation_states')
          .update({
            step: 'service_detail',
            selected_category_id: matchedItem.category_id,
            selected_category_name: parentCat?.name ?? state.selected_category_name,
            selected_service_id: matchedItem.id,
            selected_service_name: matchedItem.name,
            last_interaction_at: nowIso,
          })
          .eq('id', state.id),
        db.rpc('increment_service_item_requests', { p_service_id: matchedItem.id }),
      ])

      const detailText = formatServiceDetailText(matchedItem)
      await transport.sendText(detailText)
      replies.push(detailText)

      await logAudit(db, {
        accountId: input.accountId,
        conversationId: input.conversationId,
        contactId: input.contactId,
        eventType: 'service_selected',
        categoryId: matchedItem.category_id,
        serviceId: matchedItem.id,
        details: { serviceName: matchedItem.name },
      })

      return {
        handled: true,
        reason: 'service_detail',
        replies,
        stateStep: 'service_detail',
        selectedCategory: parentCat?.name ?? state.selected_category_name,
        selectedService: matchedItem.name,
      }
    }

    // 4. Category selection (numbered 1..N at main_menu OR interactive tap OR natural category name)
    const matchedCategory = matchCategorySelection(text, replyId, categories, state.step)
    if (matchedCategory) {
      const subItems = items.filter((i) => i.is_enabled && i.category_id === matchedCategory.id)
      await Promise.all([
        db
          .from('service_conversation_states')
          .update({
            step: 'category_menu',
            selected_category_id: matchedCategory.id,
            selected_category_name: matchedCategory.name,
            selected_service_id: null,
            selected_service_name: null,
            last_interaction_at: nowIso,
          })
          .eq('id', state.id),
        db.rpc('increment_service_category_requests', { p_category_id: matchedCategory.id }),
      ])

      const subMenuText = formatCategoryMenuText(matchedCategory, subItems)
      const interactive = buildCategoryInteractive(matchedCategory, subItems)
      await sendTextOrList(
        transport,
        interactive,
        subMenuText,
        settings.use_interactive_menu,
        replies,
      )

      await logAudit(db, {
        accountId: input.accountId,
        conversationId: input.conversationId,
        contactId: input.contactId,
        eventType: 'category_selected',
        categoryId: matchedCategory.id,
        details: { categoryName: matchedCategory.name },
      })

      return {
        handled: true,
        reason: 'category_menu',
        replies,
        stateStep: 'category_menu',
        selectedCategory: matchedCategory.name,
        selectedService: null,
      }
    }

    // 5. AI Customer Question Answering (Hindi / Hinglish / English / typos / voice text)
    if (!text) {
      const fallbackText = formatMainMenuText(settings.welcome_message, categories)
      await transport.sendText(fallbackText)
      replies.push(fallbackText)
      return { handled: true, reason: 'welcome_menu', replies, stateStep: 'main_menu' }
    }

    const history = await buildConversationContext(db, input.conversationId, 10).catch(() => [])
    const aiResult = input.aiResponder
      ? await input.aiResponder({ query: text, history, categories, items, state })
      : await generateServiceAiReply({
          db,
          accountId: input.accountId,
          query: text,
          history,
          categories,
          items,
          state,
        })

    if (aiResult.escalated || !aiResult.answer) {
      await db
        .from('service_conversation_states')
        .update({ last_interaction_at: nowIso })
        .eq('id', state.id)

      if (settings.notify_operator_on_handover) {
        await notifyOperators(db, {
          accountId: input.accountId,
          conversationId: input.conversationId,
          contactId: input.contactId,
          title: 'AI Unknown Question Escalated',
          body: `Customer asked: "${text.slice(0, 120)}"`,
        })
      }

      await logAudit(db, {
        accountId: input.accountId,
        conversationId: input.conversationId,
        contactId: input.contactId,
        eventType: 'unknown_escalated',
        categoryId: state.selected_category_id,
        serviceId: state.selected_service_id,
        details: { question: text.slice(0, 200) },
      })

      await transport.sendText(settings.unknown_escalation_message)
      replies.push(settings.unknown_escalation_message)

      return {
        handled: true,
        reason: 'unknown_escalated',
        replies,
        stateStep: state.step,
        selectedCategory: state.selected_category_name,
        selectedService: state.selected_service_name,
      }
    }

    await db
      .from('service_conversation_states')
      .update({
        ai_handled_count: (state.ai_handled_count ?? 0) + 1,
        last_interaction_at: nowIso,
      })
      .eq('id', state.id)

    await logAudit(db, {
      accountId: input.accountId,
      conversationId: input.conversationId,
      contactId: input.contactId,
      eventType: 'ai_answered',
      categoryId: state.selected_category_id,
      serviceId: aiResult.matchedServiceId ?? state.selected_service_id,
      details: { model: aiResult.model ?? null },
    })

    await transport.sendText(aiResult.answer)
    replies.push(aiResult.answer)

    return {
      handled: true,
      reason: 'ai_answer',
      replies,
      stateStep: state.step,
      selectedCategory: state.selected_category_name,
      selectedService: state.selected_service_name,
    }
  } catch (err) {
    console.error('[services/engine] dispatch error:', err)
    return { handled: false, reason: 'error', replies }
  }
                 }
