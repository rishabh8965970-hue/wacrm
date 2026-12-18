import { NextResponse } from 'next/server'
import { getCurrentAccount, requireRole, toErrorResponse } from '@/lib/auth/account'

function slugifyItem(name: string): string {
  const ascii = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
  return ascii || `svc_${Date.now()}`
}

export async function GET(request: Request) {
  try {
    const { supabase, accountId } = await getCurrentAccount()
    const url = new URL(request.url)
    const categoryId = url.searchParams.get('categoryId')

    let q = supabase
      .from('service_items')
      .select('*')
      .eq('account_id', accountId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true })

    if (categoryId) q = q.eq('category_id', categoryId)
    const { data, error } = await q
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ items: data ?? [] })
  } catch (err) {
    return toErrorResponse(err)
  }
}

export async function POST(request: Request) {
  try {
    const { supabase, accountId } = await requireRole('admin')
    const body = await request.json().catch(() => null)
    const name = typeof body?.name === 'string' ? body.name.trim() : ''
    const categoryId = typeof body?.category_id === 'string' ? body.category_id.trim() : ''
    if (!name || !categoryId) {
      return NextResponse.json(
        { error: 'category_id and service name are required' },
        { status: 400 },
      )
    }

    const { data: cat } = await supabase
      .from('service_categories')
      .select('id')
      .eq('id', categoryId)
      .eq('account_id', accountId)
      .maybeSingle()
    if (!cat) {
      return NextResponse.json({ error: 'Category not found in account' }, { status: 404 })
    }

    const slug =
      typeof body?.slug === 'string' && body.slug.trim()
        ? slugifyItem(body.slug.trim())
        : slugifyItem(name)

    const { data, error } = await supabase
      .from('service_items')
      .insert({
        account_id: accountId,
        category_id: categoryId,
        slug,
        name,
        name_hi: typeof body?.name_hi === 'string' ? body.name_hi.trim() || null : name,
        description: typeof body?.description === 'string' ? body.description.trim() || null : null,
        process_steps: typeof body?.process_steps === 'string' ? body.process_steps.trim() || null : null,
        required_documents:
          typeof body?.required_documents === 'string' ? body.required_documents.trim() || null : null,
        eligibility: typeof body?.eligibility === 'string' ? body.eligibility.trim() || null : null,
        government_fees:
          typeof body?.government_fees === 'string' ? body.government_fees.trim() || null : null,
        service_charge:
          typeof body?.service_charge === 'string' ? body.service_charge.trim() || null : null,
        estimated_time:
          typeof body?.estimated_time === 'string' ? body.estimated_time.trim() || null : null,
        official_website:
          typeof body?.official_website === 'string' ? body.official_website.trim() || null : null,
        faqs: Array.isArray(body?.faqs) ? body.faqs : [],
        aliases: Array.isArray(body?.aliases)
          ? body.aliases.map((s: unknown) => String(s).trim()).filter(Boolean)
          : [],
        ai_notes: typeof body?.ai_notes === 'string' ? body.ai_notes.trim() || null : null,
        sort_order: typeof body?.sort_order === 'number' ? body.sort_order : 10,
        is_enabled: typeof body?.is_enabled === 'boolean' ? body.is_enabled : true,
      })
      .select('*')
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ item: data }, { status: 201 })
  } catch (err) {
    return toErrorResponse(err)
  }
}
