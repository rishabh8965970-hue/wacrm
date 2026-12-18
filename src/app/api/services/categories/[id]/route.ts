import { NextResponse } from 'next/server'
import { requireRole, toErrorResponse } from '@/lib/auth/account'

type Params = { params: Promise<{ id: string }> }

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
    if ('name_hi' in body) update.name_hi = typeof body.name_hi === 'string' ? body.name_hi.trim() || null : null
    if ('description' in body)
      update.description = typeof body.description === 'string' ? body.description.trim() || null : null
    if ('sub_menu_header' in body)
      update.sub_menu_header =
        typeof body.sub_menu_header === 'string' ? body.sub_menu_header.trim() || null : null
    if (Array.isArray(body.aliases)) {
      update.aliases = body.aliases.map((s: unknown) => String(s).trim()).filter(Boolean)
    }
    if (typeof body.sort_order === 'number') update.sort_order = body.sort_order
    if (typeof body.is_enabled === 'boolean') update.is_enabled = body.is_enabled

    const { data, error } = await supabase
      .from('service_categories')
      .update(update)
      .eq('id', id)
      .eq('account_id', accountId)
      .select('*')
      .maybeSingle()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    if (!data) return NextResponse.json({ error: 'Category not found' }, { status: 404 })
    return NextResponse.json({ category: data })
  } catch (err) {
    return toErrorResponse(err)
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { supabase, accountId } = await requireRole('admin')
    const { id } = await params
    const { error } = await supabase
      .from('service_categories')
      .delete()
      .eq('id', id)
      .eq('account_id', accountId)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  } catch (err) {
    return toErrorResponse(err)
  }
}
