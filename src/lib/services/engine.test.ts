import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  DEFAULT_HANDOVER_KEYWORDS,
  DEFAULT_HANDOVER_MESSAGE,
  DEFAULT_MENU_KEYWORDS,
  DEFAULT_SERVICE_CATALOG,
  DEFAULT_UNKNOWN_ESCALATION_MESSAGE,
  DEFAULT_WELCOME_MESSAGE,
} from './defaults'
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
  parseSelectionNumber,
} from './parser'
import { selectRelevantServiceItems } from './ai-qa'
import { dispatchInboundToServiceAutomation } from './engine'
import type {
  ServiceAutomationSettings,
  ServiceCategory,
  ServiceConversationState,
  ServiceItem,
} from './types'

function buildFixtureCatalog(): {
  settings: ServiceAutomationSettings
  categories: ServiceCategory[]
  items: ServiceItem[]
} {
  const accountId = 'acc-test-1'
  const settings: ServiceAutomationSettings = {
    account_id: accountId,
    enabled: true,
    welcome_message: DEFAULT_WELCOME_MESSAGE,
    handover_message: DEFAULT_HANDOVER_MESSAGE,
    unknown_escalation_message: DEFAULT_UNKNOWN_ESCALATION_MESSAGE,
    menu_keywords: DEFAULT_MENU_KEYWORDS,
    handover_keywords: DEFAULT_HANDOVER_KEYWORDS,
    use_interactive_menu: false,
    welcome_on_any_first_message: true,
    notify_operator_on_handover: true,
  }

  const categories: ServiceCategory[] = []
  const items: ServiceItem[] = []
  DEFAULT_SERVICE_CATALOG.forEach((cat, ci) => {
    const catId = `cat-${cat.slug}`
    categories.push({
      id: catId,
      account_id: accountId,
      slug: cat.slug,
      name: cat.name,
      name_hi: cat.name_hi,
      description: cat.description,
      sub_menu_header: cat.sub_menu_header,
      aliases: cat.aliases,
      sort_order: ci + 1,
      is_enabled: true,
      request_count: 0,
    })
    cat.items.forEach((it, ii) => {
      items.push({
        id: `item-${it.slug}`,
        account_id: accountId,
        category_id: catId,
        slug: it.slug,
        name: it.name,
        name_hi: it.name_hi,
        description: it.description,
        process_steps: it.process_steps,
        required_documents: it.required_documents,
        eligibility: it.eligibility,
        government_fees: it.government_fees,
        service_charge: it.service_charge,
        estimated_time: it.estimated_time,
        official_website: it.official_website,
        faqs: it.faqs,
        aliases: it.aliases,
        ai_notes: it.ai_notes ?? null,
        sort_order: ii + 1,
        is_enabled: true,
        request_count: 0,
      })
    })
  })
  return { settings, categories, items }
}

/**
 * Stateful in-memory Supabase stub mirroring service tables + conversations
 * so we can exercise multi-customer end-to-end flows deterministically.
 */
function createMemoryDb() {
  const { settings, categories, items } = buildFixtureCatalog()
  const conversations = new Map<
    string,
    {
      id: string
      account_id: string
      assigned_agent_id: string | null
      ai_autoreply_disabled: boolean
      status: string
      ai_handoff_summary: string | null
    }
  >([
    [
      'conv-A',
      {
        id: 'conv-A',
        account_id: 'acc-test-1',
        assigned_agent_id: null,
        ai_autoreply_disabled: false,
        status: 'open',
        ai_handoff_summary: null,
      },
    ],
    [
      'conv-B',
      {
        id: 'conv-B',
        account_id: 'acc-test-1',
        assigned_agent_id: null,
        ai_autoreply_disabled: false,
        status: 'open',
        ai_handoff_summary: null,
      },
    ],
    [
      'conv-C',
      {
        id: 'conv-C',
        account_id: 'acc-test-1',
        assigned_agent_id: null,
        ai_autoreply_disabled: false,
        status: 'open',
        ai_handoff_summary: null,
      },
    ],
  ])
  const states = new Map<string, ServiceConversationState>()
  const notifications: Array<Record<string, unknown>> = []
  const audits: Array<Record<string, unknown>> = []

  const db = {
    conversations,
    states,
    notifications,
    audits,
    rpc: vi.fn(async () => ({ data: null, error: null })),
    from: (table: string) => {
      const filters: Record<string, unknown> = {}
      const chain: Record<string, unknown> = {
        select: () => chain,
        eq: (k: string, v: unknown) => {
          filters[k] = v
          return chain
        },
        in: () => chain,
        order: () => chain,
        limit: () => chain,
        maybeSingle: async () => {
          if (table === 'service_automation_settings') return { data: settings, error: null }
          if (table === 'conversations') {
            return { data: conversations.get(String(filters.id)) ?? null, error: null }
          }
          if (table === 'service_conversation_states') {
            return { data: states.get(String(filters.conversation_id)) ?? null, error: null }
          }
          return { data: null, error: null }
        },
        single: async () => {
          if (table === 'service_conversation_states') {
            return { data: states.get(String(filters.conversation_id)) ?? null, error: null }
          }
          return { data: null, error: null }
        },
        upsert: (payload: Record<string, unknown>) => {
          if (table === 'service_conversation_states') {
            const convId = String(payload.conversation_id)
            const row: ServiceConversationState = {
              id: `state-${convId}`,
              account_id: String(payload.account_id),
              conversation_id: convId,
              contact_id: String(payload.contact_id),
              step: (payload.step as ServiceConversationState['step']) ?? 'main_menu',
              selected_category_id: (payload.selected_category_id as string) ?? null,
              selected_category_name: (payload.selected_category_name as string) ?? null,
              selected_service_id: (payload.selected_service_id as string) ?? null,
              selected_service_name: (payload.selected_service_name as string) ?? null,
              ai_handled_count: 0,
              handover_requested_at: null,
              last_interaction_at: String(payload.last_interaction_at),
            }
            states.set(convId, row)
            return {
              select: () => ({
                single: async () => ({ data: row, error: null }),
                maybeSingle: async () => ({ data: row, error: null }),
              }),
            }
          }
          return chain
        },
        update: (patch: Record<string, unknown>) => ({
          eq: (k: string, v: unknown) => {
            const runUpdate = () => {
              if (table === 'conversations' && k === 'id') {
                const c = conversations.get(String(v))
                if (c) Object.assign(c, patch)
              } else if (table === 'service_conversation_states' && k === 'id') {
                for (const s of states.values()) {
                  if (s.id === v) Object.assign(s, patch)
                }
              }
            }
            runUpdate()
            return {
              eq: () => ({ data: null, error: null }),
              then: (cb?: (r: { error: null }) => void) => cb?.({ error: null }),
            }
          },
        }),
        insert: (payload: unknown) => {
          if (table === 'notifications') {
            notifications.push(...(Array.isArray(payload) ? payload : [payload]))
          } else if (table === 'service_audit_logs') {
            audits.push(payload as Record<string, unknown>)
          }
          return {
            then: (cb?: (r: { error: null }) => void) => {
              cb?.({ error: null })
              return Promise.resolve({ error: null })
            },
          }
        },
        then: (resolve: (res: { data: unknown; error: null }) => void) => {
          if (table === 'service_categories') resolve({ data: categories, error: null })
          else if (table === 'service_items') resolve({ data: items, error: null })
          else if (table === 'account_members') {
            resolve({ data: [{ user_id: 'op-1', role: 'admin' }], error: null })
          } else if (table === 'messages') {
            resolve({ data: [], error: null })
          } else {
            resolve({ data: [], error: null })
          }
        },
      }
      return chain
    },
  }

  return db
}

describe('Service Automation parser & catalog helpers', () => {
  const { settings, categories, items } = buildFixtureCatalog()

  it('recognizes ASCII & Devanagari numbers and MENU command', () => {
    expect(parseSelectionNumber('2')).toBe(2)
    expect(parseSelectionNumber('२.')).toBe(2)
    expect(isMainMenuCommand('MENU', settings, 'service_detail')).toBe(true)
    expect(isMainMenuCommand('Hi', settings, 'idle')).toBe(true)
    expect(isMainMenuCommand('hi', settings, 'category_menu')).toBe(false)
  })

  it('formats welcome menu, PAN Card submenu, and interactive payloads within Meta limits', () => {
    const mainText = formatMainMenuText(settings.welcome_message, categories)
    expect(mainText).toContain('हमारे Digital Service Center में आपका स्वागत है।')
    expect(mainText).toContain('1. समग्र ID')
    expect(mainText).toContain('2. PAN Card')
    expect(mainText).toContain('7. Operator से बात करें')

    const panCat = categories.find((c) => c.slug === 'pan_card')!
    const panItems = items.filter((i) => i.category_id === panCat.id)
    const panText = formatCategoryMenuText(panCat, panItems)
    expect(panText).toContain('🙏 आपने PAN Card Service चुनी है।')
    expect(panText).toContain('1. Aadhaar से PAN Number पता करें।')
    expect(panText).toContain('5. केवल Aadhaar की मदद से नया PAN Card बनवाएं (पात्रता के अनुसार)।')

    const mainList = buildMainMenuInteractive(settings.welcome_message, categories)
    expect(mainList?.sections[0].rows.every((r) => r.title.length <= 24)).toBe(true)
    const catList = buildCategoryInteractive(panCat, panItems)
    expect(catList?.sections[0].rows.every((r) => r.title.length <= 24)).toBe(true)
  })

  it('matches categories & handover keywords in Hindi and natural language', () => {
    expect(matchCategorySelection('2', null, categories, 'main_menu')?.slug).toBe('pan_card')
    expect(matchCategorySelection('PAN Card', null, categories, 'main_menu')?.slug).toBe('pan_card')
    const panItems = items.filter((i) => i.category_id === 'cat-pan_card')
    expect(matchServiceItemSelection('4', null, panItems, items, 'category_menu')?.slug).toBe(
      'pan_nsdl_download',
    )
    expect(
      isOperatorHandoverRequest('मुझे यह सर्विस करवानी है।', null, settings, 'service_detail', 6),
    ).toBe(true)
    expect(
      isOperatorHandoverRequest('मुझे ऑपरेटर से बात करनी है।', null, settings, 'main_menu', 6),
    ).toBe(true)
  })

  it('retrieves relevant KB entries for Hindi PAN questions & respects mobile->PAN rules', () => {
    const relevant = selectRelevantServiceItems(
      'मोबाइल नंबर से PAN नंबर कैसे पता करें?',
      items,
      { selected_category_id: 'cat-pan_card', selected_service_id: null },
    )
    expect(relevant[0]?.slug).toBe('pan_from_mobile')
    expect(formatServiceDetailText(relevant[0])).toContain('incometax.gov.in')
  })
})

describe('End-to-End Multi-Customer Service Automation State & Handover', () => {
  it('handles Hi -> PAN Card -> Hindi AI Q&A -> Unknown escalation -> Handover -> Concurrent customers independently', async () => {
    const db = createMemoryDb()
    const sendLogA: string[] = []
    const sendLogB: string[] = []
    const sendLogC: string[] = []

    const aiResponder = vi.fn(async ({ query }: { query: string }) => {
      if (query.includes('अज्ञात योजना')) {
        return { answer: '', escalated: true }
      }
      return {
        answer: `AI Step-by-step response for: ${query}`,
        escalated: false,
      }
    })

    const sendA = (text: string) =>
      dispatchInboundToServiceAutomation({
        accountId: 'acc-test-1',
        userId: 'op-1',
        conversationId: 'conv-A',
        contactId: 'contact-A',
        message: { text },
        db: db as unknown as SupabaseClient,
        transport: {
          sendText: async (t) => {
            sendLogA.push(t)
          },
          sendList: async (p) => {
            sendLogA.push(p.body)
          },
        },
        aiResponder,
      })

    // 1-2. Customer A sends Hi -> Welcome message delivered
    const r1 = await sendA('Hi')
    expect(r1.reason).toBe('welcome_menu')
    expect(sendLogA[0]).toContain('Digital Service Center')

    // 3-4. Customer A selects PAN Card -> PAN sub-service list appears
    const r2 = await sendA('2')
    expect(r2.reason).toBe('category_menu')
    expect(r2.selectedCategory).toBe('PAN Card')
    expect(sendLogA[1]).toContain('आपने PAN Card Service चुनी है')

    // 5-6. Customer A asks Hindi question -> AI answers from KB
    const r3 = await sendA('आधार से PAN कैसे निकाल सकते हैं?')
    expect(r3.reason).toBe('ai_answer')
    expect(sendLogA[2]).toContain('AI Step-by-step response')

    // 7-8. Customer A asks unknown question -> AI escalates & notifies operator
    const r4 = await sendA('अज्ञात योजना 2099 की फीस क्या है?')
    expect(r4.reason).toBe('unknown_escalated')
    expect(db.notifications.length).toBeGreaterThanOrEqual(1)

    // Simultaneous Customer B (RTO -> Driving Licence) & Customer C (Voter Card -> Operator)
    const rB1 = await dispatchInboundToServiceAutomation({
      accountId: 'acc-test-1',
      userId: 'op-1',
      conversationId: 'conv-B',
      contactId: 'contact-B',
      message: { text: 'Hi' },
      db: db as unknown as SupabaseClient,
      transport: {
        sendText: async (t) => {
          sendLogB.push(t)
        },
        sendList: async (p) => {
          sendLogB.push(p.body)
        },
      },
      aiResponder,
    })
    expect(rB1.reason).toBe('welcome_menu')

    const rB2 = await dispatchInboundToServiceAutomation({
      accountId: 'acc-test-1',
      userId: 'op-1',
      conversationId: 'conv-B',
      contactId: 'contact-B',
      message: { text: '5' },
      db: db as unknown as SupabaseClient,
      transport: {
        sendText: async (t) => {
          sendLogB.push(t)
        },
        sendList: async (p) => {
          sendLogB.push(p.body)
        },
      },
      aiResponder,
    })
    expect(rB2.selectedCategory).toBe('RTO Services')
    // Customer A's state remains isolated on PAN Card!
    expect(db.states.get('conv-A')?.selected_category_name).toBe('PAN Card')
    expect(db.states.get('conv-B')?.selected_category_name).toBe('RTO Services')

    // 9-10. Customer C selects Voter Card and requests operator handover
    await dispatchInboundToServiceAutomation({
      accountId: 'acc-test-1',
      userId: 'op-1',
      conversationId: 'conv-C',
      contactId: 'contact-C',
      message: { text: 'Hi' },
      db: db as unknown as SupabaseClient,
      transport: {
        sendText: async (t) => {
          sendLogC.push(t)
        },
        sendList: async (p) => {
          sendLogC.push(p.body)
        },
      },
      aiResponder,
    })
    await dispatchInboundToServiceAutomation({
      accountId: 'acc-test-1',
      userId: 'op-1',
      conversationId: 'conv-C',
      contactId: 'contact-C',
      message: { text: '3' },
      db: db as unknown as SupabaseClient,
      transport: {
        sendText: async (t) => {
          sendLogC.push(t)
        },
        sendList: async (p) => {
          sendLogC.push(p.body)
        },
      },
      aiResponder,
    })
    const handoverRes = await dispatchInboundToServiceAutomation({
      accountId: 'acc-test-1',
      userId: 'op-1',
      conversationId: 'conv-C',
      contactId: 'contact-C',
      message: { text: 'मुझे ऑपरेटर से बात करनी है।' },
      db: db as unknown as SupabaseClient,
      transport: {
        sendText: async (t) => {
          sendLogC.push(t)
        },
        sendList: async (p) => {
          sendLogC.push(p.body)
        },
      },
      aiResponder,
    })
    expect(handoverRes.reason).toBe('operator_handover')
    expect(db.conversations.get('conv-C')?.ai_autoreply_disabled).toBe(true)
    expect(db.conversations.get('conv-C')?.ai_handoff_summary).toContain('Voter Card')

    // 11. Once handed over, automatic AI replies stop for Customer C
    const silenced = await dispatchInboundToServiceAutomation({
      accountId: 'acc-test-1',
      userId: 'op-1',
      conversationId: 'conv-C',
      contactId: 'contact-C',
      message: { text: 'Hello?' },
      db: db as unknown as SupabaseClient,
      transport: {
        sendText: async (t) => {
          sendLogC.push(t)
        },
        sendList: async (p) => {
          sendLogC.push(p.body)
        },
      },
      aiResponder,
    })
    expect(silenced.handled).toBe(false)
    expect(silenced.reason).toBe('handed_off')

    // 12. Operator resumes AI -> MENU works again on Customer C
    db.conversations.get('conv-C')!.ai_autoreply_disabled = false
    db.states.get('conv-C')!.step = 'main_menu'
    const resumedMenu = await dispatchInboundToServiceAutomation({
      accountId: 'acc-test-1',
      userId: 'op-1',
      conversationId: 'conv-C',
      contactId: 'contact-C',
      message: { text: 'MENU' },
      db: db as unknown as SupabaseClient,
      transport: {
        sendText: async (t) => {
          sendLogC.push(t)
        },
        sendList: async (p) => {
          sendLogC.push(p.body)
        },
      },
      aiResponder,
    })
    expect(resumedMenu.handled).toBe(true)
    expect(resumedMenu.reason).toBe('welcome_menu')
  })
})
