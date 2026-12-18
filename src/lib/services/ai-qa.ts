import type { SupabaseClient } from '@supabase/supabase-js'
import { loadAiConfig } from '@/lib/ai/config'
import { generateReply } from '@/lib/ai/generate'
import { retrieveKnowledge } from '@/lib/ai/knowledge'
import type { ChatMessage } from '@/lib/ai/types'
import { tokenOverlapScore } from './qa-score'
import type { ServiceCategory, ServiceConversationState, ServiceItem } from './types'

export const UNKNOWN_ESCALATION_MARKER = '[[UNKNOWN_ESCALATION]]'

export interface ServiceAiAnswerResult {
  answer: string
  escalated: boolean
  matchedServiceId?: string | null
  model?: string
}

function formatItemForPrompt(item: ServiceItem, categoryName?: string): string {
  const lines = [
    `### Service: ${item.name}${item.name_hi && item.name_hi !== item.name ? ` (${item.name_hi})` : ''}`,
  ]
  if (categoryName) lines.push(`Category: ${categoryName}`)
  if (item.description) lines.push(`Description: ${item.description}`)
  if (item.process_steps) lines.push(`Complete Process:\n${item.process_steps}`)
  if (item.required_documents) lines.push(`Required Documents: ${item.required_documents}`)
  if (item.eligibility) lines.push(`Eligibility: ${item.eligibility}`)
  if (item.government_fees) lines.push(`Government Fees: ${item.government_fees}`)
  if (item.service_charge) lines.push(`Our Service Charge: ${item.service_charge}`)
  if (item.estimated_time) lines.push(`Estimated Processing Time: ${item.estimated_time}`)
  if (item.official_website) lines.push(`Official Government Website: ${item.official_website}`)
  if (item.ai_notes) lines.push(`Strict Accuracy/Safety Note: ${item.ai_notes}`)
  if (Array.isArray(item.faqs) && item.faqs.length > 0) {
    lines.push(
      `FAQs:\n${item.faqs.map((f) => `- Q: ${f.q}\n  A: ${f.a}`).join('\n')}`,
    )
  }
  return lines.join('\n')
}

export function selectRelevantServiceItems(
  query: string,
  allItems: ServiceItem[],
  state: Pick<ServiceConversationState, 'selected_category_id' | 'selected_service_id'>,
  limit = 6,
): ServiceItem[] {
  const enabled = allItems.filter((i) => i.is_enabled)
  const scored = enabled.map((item) => {
    let score = tokenOverlapScore(query, [
      item.name,
      item.name_hi ?? '',
      item.description ?? '',
      item.process_steps ?? '',
      item.required_documents ?? '',
      ...(item.aliases ?? []),
      ...(item.faqs ?? []).map((f) => `${f.q} ${f.a}`),
    ])
    if (state.selected_service_id && item.id === state.selected_service_id) score += 50
    if (state.selected_category_id && item.category_id === state.selected_category_id) score += 20
    return { item, score }
  })
  scored.sort((a, b) => b.score - a.score)
  return scored.slice(0, limit).filter((s) => s.score > 0 || s.item.category_id === state.selected_category_id).map((s) => s.item)
}

export async function generateServiceAiReply(args: {
  db: SupabaseClient
  accountId: string
  query: string
  history: ChatMessage[]
  categories: ServiceCategory[]
  items: ServiceItem[]
  state: Pick<
    ServiceConversationState,
    'selected_category_id' | 'selected_category_name' | 'selected_service_id' | 'selected_service_name'
  >
}): Promise<ServiceAiAnswerResult> {
  const config = await loadAiConfig(args.db, args.accountId, { requireActive: false }).catch(
    () => null,
  )
  if (!config || !config.isActive) {
    return { answer: '', escalated: true }
  }

  const catNameById = new Map(args.categories.map((c) => [c.id, c.name]))
  const relevantItems = selectRelevantServiceItems(args.query, args.items, args.state, 6)
  const generalKb = await retrieveKnowledge(args.db, args.accountId, config, args.query).catch(
    () => [] as string[],
  )

  const kbSections = relevantItems.map((it) =>
    formatItemForPrompt(it, catNameById.get(it.category_id)),
  )

  const contextLines: string[] = [
    'You are the official WhatsApp Customer Support AI Assistant for CHATSTACK Digital Service Center.',
    'Respond naturally like a polite, knowledgeable human service operator.',
    'You MUST understand Hindi (Devanagari), English, Hinglish (Roman Hindi), spelling mistakes, and voice-to-text transcription errors.',
    'Always reply in the same language/script the customer used (default Hindi for Hindi questions, Hinglish for Hinglish).',
    '',
    'CRITICAL RULES:',
    '1. Answer ONLY using facts in the APPROVED SERVICE KNOWLEDGE BASE below. NEVER invent government fees, processing times, documents, or services.',
    '2. Give clear, step-by-step instructions and ask a helpful follow-up question when relevant (e.g., whether Aadhaar-linked mobile is active or if they want an operator to handle the form).',
    '3. PRIVACY RULE: NEVER ask the customer to send Aadhaar OTP, passwords, PINs, or private credentials in chat.',
    '4. MOBILE TO PAN RULE: Never claim a mobile number alone can retrieve a PAN number. Clearly explain authorized methods (e-Filing login, DigiLocker, old NSDL/UTI email/bank records, Income Tax helpline 1800-180-1961) and limitations.',
    `5. UNKNOWN INFO RULE: If the customer's question is NOT covered in the APPROVED SERVICE KNOWLEDGE BASE below (or asks about an unsupported fee/service/exact personal record lookup not available here), output ONLY the exact token: ${UNKNOWN_ESCALATION_MARKER}`,
  ]

  if (args.state.selected_category_name || args.state.selected_service_name) {
    contextLines.push(
      '',
      `Current Customer Selection: Category="${args.state.selected_category_name ?? 'None'}", Sub-Service="${args.state.selected_service_name ?? 'None'}"`,
    )
  }

  contextLines.push('', '--- APPROVED SERVICE KNOWLEDGE BASE ---')
  if (kbSections.length > 0) {
    contextLines.push(kbSections.join('\n\n'))
  } else {
    contextLines.push('(No matching entries in Service Knowledge Base.)')
  }
  if (generalKb.length > 0) {
    contextLines.push('', '--- EXTRA ACCOUNT KNOWLEDGE BASE ---', generalKb.join('\n\n'))
  }

  const messages: ChatMessage[] = [
    ...args.history.slice(-8),
    { role: 'user', content: args.query },
  ]
  if (
    args.history.length > 0 &&
    args.history[args.history.length - 1]?.role === 'user' &&
    args.history[args.history.length - 1]?.content.trim() === args.query.trim()
  ) {
    messages.pop()
  }

  try {
    const res = await generateReply({
      config,
      systemPrompt: contextLines.join('\n'),
      messages: messages.length > 0 ? messages : [{ role: 'user', content: args.query }],
    })

    const rawText = res.text.trim()
    if (!rawText || rawText.includes(UNKNOWN_ESCALATION_MARKER) || res.handoff) {
      return {
        answer: '',
        escalated: true,
        matchedServiceId: relevantItems[0]?.id ?? null,
        model: config.model,
      }
    }

    return {
      answer: rawText,
      escalated: false,
      matchedServiceId: relevantItems[0]?.id ?? null,
      model: config.model,
    }
  } catch (err) {
    console.error('[services/ai-qa] generateServiceAiReply failed:', err)
    return { answer: '', escalated: true }
  }
}
