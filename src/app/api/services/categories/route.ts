import { NextResponse } from 'next/server'
import { getCurrentAccount, requireRole, toErrorResponse } from '@/lib/auth/account'

function slugifyName(name: string): string {
  const ascii = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
  return ascii || `cat_${Date.now()}`
}

export async function GET() {
  try {
    const { supabase, accountId } = await getCurrentAccount()
    const { data, error } = await supabase
      .from('service_categories')
      .select('*')
      .eq('account_id', accountId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true })

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ categories: data ?? [] })
  } catch (err) {
    return toErrorResponse(err)
  }
}

export async function POST(request: Request) {
  try {
    const { supabase, accountId } = await requireRole('admin')
    const body = await request.json().catch(() => null)
    const name = typeof body?.name === 'string' ? body.name.trim() : ''
    if (!name) {
      return NextResponse.json({ error: 'Category name is required' }, { status: 400 })
    }

    const slug =
      typeof body?.slug === 'string' && body.slug.trim()
        ? slugifyName(body.slug.trim())
        : slugifyName(name)

    const { data, error } = await supabase
      .from('service_categories')
      .insert({
        account_id: accountId,
        slug,
        name,
        name_hi: typeof body?.name_hi === 'string' ? body.name_hi.trim() || null : name,
        description: typeof body?.description === 'string' ? body.description.trim() || null : null,
        sub_menu_header:
          typeof body?.sub_menu_header === 'string' ? body.sub_menu_header.trim() || null : null,
        aliases: Array.isArray(body?.aliases)
          ? body.aliases.map((s: unknown) => String(s).trim()).filter(Boolean)
          : [],
        sort_order: typeof body?.sort_order === 'number' ? body.sort_order : 10,
        is_enabled: typeof body?.is_enabled === 'boolean' ? body.is_enabled : true,
      })
      .select('*')
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ category: data }, { status: 201 })
  } catch (err) {
    return toErrorResponse(err)
  }
}
