import { NextResponse } from 'next/server'
import { requireRole, toErrorResponse } from '@/lib/auth/account'
import { ensureDefaultServiceCatalog, ensureServiceSettings } from '@/lib/services/catalog'
import { generateServiceAiReply } from '@/lib/services/ai-qa'
import {
  formatCategoryMenuText,
  formatMainMenuText,
  formatServiceDetailText,
  isMainMenuCommand,
  isOperatorHandoverRequest,
  matchCategorySelection,
  matchServiceItemSelection,
} from '@/lib/services/parser'
import type { ServiceConversationStep } from '@/lib/services/types'

/**
 * Stateless sandbox simulator for Admin testing of Service Automation
 * (Welcome -> Category -> Sub-Service -> AI Q&A -> Escalation -> Handover)
 * without touching WhatsApp or production customer threads.
 */
export async function POST(request: Request) {
  try {
    const { supabase, accountId } = await requireRole('agent')
    const body = await request.json().catch(() => null)
    const text = typeof body?.text === 'string' ? body.text.trim() : ''
    if (!text) {
      return NextResponse.json({ error: 'Message text is required' }, { status: 400 })
    }

    const step: ServiceConversationStep = body?.state?.step ?? 'idle'
    const selectedCategoryId: string | null = body?.state?.selected_category_id ?? null
    const selectedServiceId: string | null = body?.state?.selected_service_id ?? null
    const history = Array.isArray(body?.history) ? body.history : []

    const settings = await ensureServiceSettings(supabase, accountId)
    const { categories, items } = await ensureDefaultServiceCatalog(supabase, accountId)
    const enabledCats = categories.filter((c) => c.is_enabled)

    if (step === 'operator_handover') {
      return NextResponse.json({
        reply: '(AI paused — conversation handed over to Operator. Click Resume AI to restart.)',
        reason: 'handed_off',
        state: body.state,
      })
    }

    if (isOperatorHandoverRequest(text, null, settings, step, enabledCats.length)) {
      return NextResponse.json({
        reply: settings.handover_message,
        reason: 'operator_handover',
        state: {
          step: 'operator_handover',
          selected_category_id: selectedCategoryId,
          selected_category_name:
            categories.find((c) => c.id === selectedCategoryId)?.name ?? null,
          selected_service_id: selectedServiceId,
          selected_service_name: items.find((i) => i.id === selectedServiceId)?.name ?? null,
        },
      })
    }

    if (step === 'idle' || isMainMenuCommand(text, settings, step)) {
      const directCat =
        step === 'idle' && !isMainMenuCommand(text, settings, 'idle')
          ? matchCategorySelection(text, null, categories, 'idle')
          : null

      if (!directCat) {
        return NextResponse.json({
          reply: formatMainMenuText(settings.welcome_message, categories),
          reason: 'welcome_menu',
          state: {
            step: 'main_menu',
            selected_category_id: null,
            selected_category_name: null,
            selected_service_id: null,
            selected_service_name: null,
          },
        })
      }
    }

    const catItems = selectedCategoryId
      ? items.filter((i) => i.is_enabled && i.category_id === selectedCategoryId)
      : []
    const matchedItem = matchServiceItemSelection(text, null, catItems, items, step)
    if (matchedItem) {
      const cat = categories.find((c) => c.id === matchedItem.category_id)
      return NextResponse.json({
        reply: formatServiceDetailText(matchedItem),
        reason: 'service_detail',
        state: {
          step: 'service_detail',
          selected_category_id: matchedItem.category_id,
          selected_category_name: cat?.name ?? null,
          selected_service_id: matchedItem.id,
          selected_service_name: matchedItem.name,
        },
      })
    }

    const matchedCat = matchCategorySelection(text, null, categories, step)
    if (matchedCat) {
      const subItems = items.filter((i) => i.is_enabled && i.category_id === matchedCat.id)
      return NextResponse.json({
        reply: formatCategoryMenuText(matchedCat, subItems),
        reason: 'category_menu',
        state: {
          step: 'category_menu',
          selected_category_id: matchedCat.id,
          selected_category_name: matchedCat.name,
          selected_service_id: null,
          selected_service_name: null,
        },
      })
    }

    const selectedCat = categories.find((c) => c.id === selectedCategoryId)
    const selectedSvc = items.find((i) => i.id === selectedServiceId)
    const aiRes = await generateServiceAiReply({
      db: supabase,
      accountId,
      query: text,
      history,
      categories,
      items,
      state: {
        selected_category_id: selectedCategoryId,
        selected_category_name: selectedCat?.name ?? null,
        selected_service_id: selectedServiceId,
        selected_service_name: selectedSvc?.name ?? null,
      },
    })

    if (aiRes.escalated || !aiRes.answer) {
      return NextResponse.json({
        reply: settings.unknown_escalation_message,
        reason: 'unknown_escalated',
        state: {
          step,
          selected_category_id: selectedCategoryId,
          selected_category_name: selectedCat?.name ?? null,
          selected_service_id: selectedServiceId,
          selected_service_name: selectedSvc?.name ?? null,
        },
      })
    }

    return NextResponse.json({
      reply: aiRes.answer,
      reason: 'ai_answer',
      state: {
        step,
        selected_category_id: selectedCategoryId,
        selected_category_name: selectedCat?.name ?? null,
        selected_service_id: selectedServiceId,
        selected_service_name: selectedSvc?.name ?? null,
      },
    })
  } catch (err) {
    return toErrorResponse(err)
  }
}
