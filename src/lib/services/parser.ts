import type { InteractiveListPayload } from '@/lib/whatsapp/interactive'
import type {
  ServiceAutomationSettings,
  ServiceCategory,
  ServiceConversationStep,
  ServiceItem,
} from './types'

const DEVANAGARI_DIGITS: Record<string, string> = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
}

export function normalizeInput(raw: string): string {
  return raw
    .replace(/[०-९]/g, (d) => DEVANAGARI_DIGITS[d] ?? d)
    .trim()
    .toLowerCase()
}

export function parseSelectionNumber(raw: string): number | null {
  const norm = normalizeInput(raw).replace(/^[#.\-\s]+|[.)\s]+$/g, '')
  if (!/^\d{1,2}$/.test(norm)) return null
  const num = Number.parseInt(norm, 10)
  return Number.isFinite(num) && num >= 1 ? num : null
}

function tokenWords(str: string): string[] {
  return normalizeInput(str)
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2)
}

function scoreMatch(queryNorm: string, queryWords: string[], targets: (string | null | undefined)[]): number {
  let best = 0
  for (const raw of targets) {
    if (!raw) continue
    const t = normalizeInput(raw)
    if (!t) continue
    if (queryNorm === t) return 100
    if (t.length >= 3 && queryNorm.includes(t)) {
      best = Math.max(best, 80 + Math.min(15, t.length))
      continue
    }
    if (queryNorm.length >= 3 && t.includes(queryNorm)) {
      best = Math.max(best, 65)
      continue
    }
    const targetWords = tokenWords(t)
    if (queryWords.length === 0 || targetWords.length === 0) continue
    let hits = 0
    for (const qw of queryWords) {
      if (targetWords.some((tw) => tw === qw || (qw.length >= 4 && tw.startsWith(qw.slice(0, 4))))) {
        hits += 1
      }
    }
    if (hits > 0) {
      const ratio = hits / Math.max(targetWords.length, 1)
      best = Math.max(best, Math.round(hits * 22 + ratio * 25))
    }
  }
  return best
}

export function isMainMenuCommand(
  rawText: string,
  settings: Pick<ServiceAutomationSettings, 'menu_keywords'>,
  currentStep: ServiceConversationStep,
): boolean {
  const norm = normalizeInput(rawText)
  if (!norm) return false
  if (norm === 'menu' || norm === 'main menu' || norm === 'मेनू' || norm === 'मेनु') {
    return true
  }
  // If user is at idle or main_menu, greeting keywords trigger the welcome menu
  if (currentStep === 'idle' || currentStep === 'main_menu') {
    return (settings.menu_keywords ?? []).some((kw) => {
      const k = normalizeInput(kw)
      return k.length > 0 && (norm === k || norm.split(/\s+/).includes(k))
    })
  }
  return false
}

export function isOperatorHandoverRequest(
  rawText: string,
  interactiveReplyId: string | null | undefined,
  settings: Pick<ServiceAutomationSettings, 'handover_keywords'>,
  currentStep: ServiceConversationStep,
  enabledCategoryCount: number,
): boolean {
  if (interactiveReplyId === 'svc_operator') return true
  const norm = normalizeInput(rawText)
  if (!norm) return false

  if (currentStep === 'main_menu') {
    const num = parseSelectionNumber(norm)
    if (num === enabledCategoryCount + 1) return true
  }

  return (settings.handover_keywords ?? []).some((kw) => {
    const k = normalizeInput(kw)
    return k.length > 0 && norm.includes(k)
  })
}

export function matchCategorySelection(
  rawText: string,
  interactiveReplyId: string | null | undefined,
  categories: ServiceCategory[],
  currentStep: ServiceConversationStep,
): ServiceCategory | null {
  const enabled = categories.filter((c) => c.is_enabled)
  if (interactiveReplyId?.startsWith('svc_cat:')) {
    const id = interactiveReplyId.slice('svc_cat:'.length)
    return enabled.find((c) => c.id === id) ?? null
  }

  const norm = normalizeInput(rawText)
  if (!norm) return null

  if (currentStep === 'main_menu' || currentStep === 'idle') {
    const num = parseSelectionNumber(norm)
    if (num !== null && num >= 1 && num <= enabled.length) {
      return enabled[num - 1]
    }
  }

  // Natural language match only if the message reads like a category choice
  // rather than a long specific question (which AI Q&A should answer directly).
  const words = tokenWords(norm)
  let bestCat: ServiceCategory | null = null
  let bestScore = 0
  for (const cat of enabled) {
    const s = scoreMatch(norm, words, [cat.name, cat.name_hi, cat.slug.replace(/_/g, ' '), ...(cat.aliases ?? [])])
    if (s > bestScore) {
      bestScore = s
      bestCat = cat
    }
  }
  return bestScore >= 60 ? bestCat : null
}

export function matchServiceItemSelection(
  rawText: string,
  interactiveReplyId: string | null | undefined,
  itemsInCategory: ServiceItem[],
  allItems: ServiceItem[],
  currentStep: ServiceConversationStep,
): ServiceItem | null {
  if (interactiveReplyId?.startsWith('svc_item:')) {
    const id = interactiveReplyId.slice('svc_item:'.length)
    return allItems.find((i) => i.is_enabled && i.id === id) ?? null
  }

  const norm = normalizeInput(rawText)
  if (!norm) return null

  const enabledCatItems = itemsInCategory.filter((i) => i.is_enabled)
  if (currentStep === 'category_menu') {
    const num = parseSelectionNumber(norm)
    if (num !== null && num >= 1 && num <= enabledCatItems.length) {
      return enabledCatItems[num - 1]
    }
  }

  const words = tokenWords(norm)
  const pool = enabledCatItems.length > 0 ? enabledCatItems : allItems.filter((i) => i.is_enabled)
  let bestItem: ServiceItem | null = null
  let bestScore = 0
  for (const item of pool) {
    const s = scoreMatch(norm, words, [
      item.name,
      item.name_hi,
      item.slug.replace(/_/g, ' '),
      ...(item.aliases ?? []),
    ])
    if (s > bestScore) {
      bestScore = s
      bestItem = item
    }
  }
  return bestScore >= 65 ? bestItem : null
}

export function formatMainMenuText(
  welcomeMessage: string,
  categories: ServiceCategory[],
): string {
  const enabled = categories.filter((c) => c.is_enabled)
  const lines = enabled.map((cat, idx) => `${idx + 1}. ${cat.name}`)
  lines.push(`${enabled.length + 1}. Operator से बात करें`)
  return `${welcomeMessage.trim()}\n\n${lines.join('\n')}`
}

export function formatCategoryMenuText(
  category: ServiceCategory,
  items: ServiceItem[],
): string {
  const enabled = items.filter((i) => i.is_enabled)
  const header =
    category.sub_menu_header?.trim() ||
    `🙏 आपने ${category.name} Service चुनी है।\n\nहमारे यहां ${category.name} से संबंधित निम्नलिखित सुविधाएं उपलब्ध हैं:`
  const lines = enabled.map((item, idx) => `${idx + 1}. ${item.name_hi || item.name}`)
  return `${header}\n\n${lines.join('\n')}\n\nकृपया अपनी जरूरत का विकल्प चुनें या सीधे अपना सवाल पूछें।\n(मेन मेनू पर जाने के लिए MENU लिखें)`
}

export function formatServiceDetailText(item: ServiceItem): string {
  const parts: string[] = [`📌 *${item.name}*`]
  if (item.description) parts.push(item.description)
  if (item.process_steps) parts.push(`\n*प्रक्रिया (Process):*\n${item.process_steps}`)
  if (item.required_documents) parts.push(`\n*आवश्यक दस्तावेज:* ${item.required_documents}`)
  if (item.eligibility) parts.push(`*पात्रता (Eligibility):* ${item.eligibility}`)
  if (item.government_fees) parts.push(`*सरकारी शुल्क:* ${item.government_fees}`)
  if (item.service_charge) parts.push(`*सर्विस चार्ज:* ${item.service_charge}`)
  if (item.estimated_time) parts.push(`*अनुमानित समय:* ${item.estimated_time}`)
  if (item.official_website) parts.push(`*आधिकारिक वेबसाइट:* ${item.official_website}`)
  if (Array.isArray(item.faqs) && item.faqs.length > 0) {
    parts.push(
      `\n*अक्सर पूछे जाने वाले सवाल:*\n` +
        item.faqs.slice(0, 3).map((f) => `• *${f.q}*\n  ${f.a}`).join('\n'),
    )
  }
  parts.push(
    `\n💬 कोई और सवाल पूछना हो तो सीधे लिखें, या यह काम करवाने के लिए *"मुझे यह सर्विस करवानी है"* लिखें।\n(मेन मेनू के लिए *MENU* लिखें)`,
  )
  return parts.join('\n')
}

function clamp(text: string, max: number): string {
  const clean = text.trim()
  if (clean.length <= max) return clean
  return `${clean.slice(0, max - 1).trimEnd()}…`
}

export function buildMainMenuInteractive(
  welcomeMessage: string,
  categories: ServiceCategory[],
): InteractiveListPayload | null {
  const enabled = categories.filter((c) => c.is_enabled)
  // Meta caps interactive lists at 10 rows total.
  if (enabled.length === 0 || enabled.length + 1 > 10) return null
  const body = clamp(formatMainMenuText(welcomeMessage, categories), 1024)
  return {
    kind: 'list',
    body,
    footer: 'MENU लिखें या नीचे से चुनें',
    button_label: 'सर्विस चुनें',
    sections: [
      {
        title: 'Digital Services',
        rows: [
          ...enabled.map((cat, idx) => ({
            id: `svc_cat:${cat.id}`,
            title: clamp(`${idx + 1}. ${cat.name}`, 24),
            ...(cat.description ? { description: clamp(cat.description, 72) } : {}),
          })),
          {
            id: 'svc_operator',
            title: clamp(`${enabled.length + 1}. Operator से बात`, 24),
            description: 'सीधे ऑपरेटर से सहायता पाएं',
          },
        ],
      },
    ],
  }
}

export function buildCategoryInteractive(
  category: ServiceCategory,
  items: ServiceItem[],
): InteractiveListPayload | null {
  const enabled = items.filter((i) => i.is_enabled)
  if (enabled.length === 0 || enabled.length > 9) return null
  const body = clamp(formatCategoryMenuText(category, items), 1024)
  return {
    kind: 'list',
    body,
    footer: 'सीधे सवाल पूछें या MENU लिखें',
    button_label: 'सुविधा चुनें',
    sections: [
      {
        title: clamp(category.name, 24),
        rows: [
          ...enabled.map((item, idx) => ({
            id: `svc_item:${item.id}`,
            title: clamp(`${idx + 1}. ${item.name}`, 24),
            ...(item.description ? { description: clamp(item.description, 72) } : {}),
          })),
          {
            id: 'svc_operator',
            title: 'Operator से बात करें',
            description: 'यह काम सेंटर से करवाने के लिए जुड़ें',
          },
        ],
      },
    ],
  }
                         }
