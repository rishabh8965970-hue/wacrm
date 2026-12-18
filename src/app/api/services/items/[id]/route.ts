import { NextResponse } from 'next/server'
import { requireRole, toErrorResponse } from '@/lib/auth/account'

type Params = { params: Promise<{ id: string }> }

const STRING_FIELDS = [
  'name_hi',
  'description',
  'process_steps',
  'required_documents',
  'eligibility',
  'government_fees',
  'service_charge',
  'estimated_time',
  'official_website',
  'ai_notes',
] as const

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { supabase, accountId } = await requireRole('admin')
    const { id } = await params
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
    }

    const update: Record<string, unknown> = {}
    if (typeof body.name === 'string' && body.name.trim()) update.name = body.name.trim()
    if (typeof body.category_id === 'string' && body.category_id.trim()) {
      update.category_id = body.category_id.trim()
    }
    for (const key of STRING_FIELDS) {
      if (key in body) {
        update[key] = typeof body[key] === 'string' ? body[key].trim() || null : null
      }
    }
    if (Array.isArray(body.faqs)) update.faqs = body.faqs
    if (Array.isArray(body.aliases)) {
      update.aliases = body.aliases.map((s: unknown) => String(s).trim()).filter(Boolean)
    }
    if (typeof body.sort_order === 'number') update.sort_order = body.sort_order
    if (typeof body.is_enabled === 'boolean') update.is_enabled = body.is_enabled

    const { data, error } = await supabase
      .from('service_items')
      .update(update)
      .eq('id', id)
      .eq('account_id', accountId)
      .select('*')
      .maybeSingle()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    if (!data) return NextResponse.json({ error: 'Service item not found' }, { status: 404 })
    return NextResponse.json({ item: data })
  } catch (err) {
    return toErrorResponse(err)
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { supabase, accountId } = await requireRole('admin')
    const { id } = await params
    const { error } = await supabase
      .from('service_items')
      .delete()
      .eq('id', id)
      .eq('account_id', accountId)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  } catch (err) {
    return toErrorResponse(err)
  }
}
