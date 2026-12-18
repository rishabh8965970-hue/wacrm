import type { SupabaseClient } from '@supabase/supabase-js'
import {
  DEFAULT_HANDOVER_KEYWORDS,
  DEFAULT_HANDOVER_MESSAGE,
  DEFAULT_MENU_KEYWORDS,
  DEFAULT_SERVICE_CATALOG,
  DEFAULT_UNKNOWN_ESCALATION_MESSAGE,
  DEFAULT_WELCOME_MESSAGE,
} from './defaults'
import type { ServiceAutomationSettings, ServiceCategory, ServiceItem } from './types'

export async function ensureServiceSettings(
  db: SupabaseClient,
  accountId: string,
): Promise<ServiceAutomationSettings> {
  const { data: existing } = await db
    .from('service_automation_settings')
    .select('*')
    .eq('account_id', accountId)
    .maybeSingle()

  if (existing) return existing as ServiceAutomationSettings

  const seed = {
    account_id: accountId,
    enabled: false,
    welcome_message: DEFAULT_WELCOME_MESSAGE,
    handover_message: DEFAULT_HANDOVER_MESSAGE,
    unknown_escalation_message: DEFAULT_UNKNOWN_ESCALATION_MESSAGE,
    menu_keywords: DEFAULT_MENU_KEYWORDS,
    handover_keywords: DEFAULT_HANDOVER_KEYWORDS,
    use_interactive_menu: true,
    welcome_on_any_first_message: true,
    notify_operator_on_handover: true,
  }

  const { data: inserted, error } = await db
    .from('service_automation_settings')
    .upsert(seed, { onConflict: 'account_id', ignoreDuplicates: true })
    .select('*')
    .maybeSingle()

  if (error || !inserted) {
    const { data: retry } = await db
      .from('service_automation_settings')
      .select('*')
      .eq('account_id', accountId)
      .single()
    return retry as ServiceAutomationSettings
  }
  return inserted as ServiceAutomationSettings
}

/**
 * Seed default categories & sub-services for an account when none exist
 * (or when forceSeed = true, fill in any missing default slugs).
 */
export async function ensureDefaultServiceCatalog(
  db: SupabaseClient,
  accountId: string,
  options: { forceSeed?: boolean } = {},
): Promise<{ categories: ServiceCategory[]; items: ServiceItem[]; seeded: boolean }> {
  await ensureServiceSettings(db, accountId)

  const { data: existingCats } = await db
    .from('service_categories')
    .select('*')
    .eq('account_id', accountId)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true })

  let seeded = false
  if (!existingCats || existingCats.length === 0 || options.forceSeed) {
    const catSlugToId = new Map<string, string>(
      (existingCats ?? []).map((c: ServiceCategory) => [c.slug, c.id]),
    )

    for (let ci = 0; ci < DEFAULT_SERVICE_CATALOG.length; ci += 1) {
      const cat = DEFAULT_SERVICE_CATALOG[ci]
      let categoryId = catSlugToId.get(cat.slug)
      if (!categoryId) {
        const { data: insCat, error: catErr } = await db
          .from('service_categories')
          .upsert(
            {
              account_id: accountId,
              slug: cat.slug,
              name: cat.name,
              name_hi: cat.name_hi,
              description: cat.description,
              sub_menu_header: cat.sub_menu_header,
              aliases: cat.aliases,
              sort_order: ci + 1,
              is_enabled: true,
            },
            { onConflict: 'account_id,slug', ignoreDuplicates: true },
          )
          .select('id')
          .maybeSingle()

        if (!catErr && insCat) {
          categoryId = insCat.id
          seeded = true
        } else {
          const { data: fetched } = await db
            .from('service_categories')
            .select('id')
            .eq('account_id', accountId)
            .eq('slug', cat.slug)
            .maybeSingle()
          categoryId = fetched?.id
        }
      }

      if (!categoryId) continue

      const itemRows = cat.items.map((item, ii) => ({
        account_id: accountId,
        category_id: categoryId,
        slug: item.slug,
        name: item.name,
        name_hi: item.name_hi,
        description: item.description,
        process_steps: item.process_steps,
        required_documents: item.required_documents,
        eligibility: item.eligibility,
        government_fees: item.government_fees,
        service_charge: item.service_charge,
        estimated_time: item.estimated_time,
        official_website: item.official_website,
        faqs: item.faqs,
        aliases: item.aliases,
        ai_notes: item.ai_notes ?? null,
        sort_order: ii + 1,
        is_enabled: true,
      }))

      if (itemRows.length > 0) {
        await db
          .from('service_items')
          .upsert(itemRows, { onConflict: 'account_id,slug', ignoreDuplicates: true })
        seeded = true
      }
    }
  }

  const [{ data: categories }, { data: items }] = await Promise.all([
    db
      .from('service_categories')
      .select('*')
      .eq('account_id', accountId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    db
      .from('service_items')
      .select('*')
      .eq('account_id', accountId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
  ])

  return {
    categories: (categories ?? []) as ServiceCategory[],
    items: (items ?? []) as ServiceItem[],
    seeded,
  }
}
