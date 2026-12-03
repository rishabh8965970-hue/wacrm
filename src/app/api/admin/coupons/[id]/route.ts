import { NextResponse } from 'next/server';
import { toErrorResponse } from '@/lib/auth/account';
import { requireSuperAdmin } from '@/lib/auth/super-admin';
import { billingAdminClient } from '@/lib/billing/server';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireSuperAdmin();
    const { id } = await context.params;
    const body = (await request.json().catch(() => null)) as {
      isActive?: boolean;
      description?: string | null;
      maxUses?: number | null;
      expiresAt?: string | null;
    } | null;

    if (!body) {
      return NextResponse.json({ error: 'Request body required' }, { status: 400 });
    }

    const patch: Record<string, unknown> = {};
    if (typeof body.isActive === 'boolean') {
      patch.is_active = body.isActive;
    }
    if (body.description !== undefined) {
      patch.description = body.description?.trim() || null;
    }
    if (body.maxUses !== undefined) {
      patch.max_uses =
        body.maxUses === null ? null : Math.max(1, Math.floor(Number(body.maxUses)));
    }
    if (body.expiresAt !== undefined) {
      patch.expires_at = body.expiresAt ? new Date(body.expiresAt).toISOString() : null;
    }

    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
    }

    const admin = billingAdminClient();
    const { data, error } = await admin
      .from('billing_coupons')
      .update(patch)
      .eq('id', id)
      .select('*')
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message ?? 'Coupon not found' },
        { status: error ? 500 : 404 },
      );
    }

    return NextResponse.json({ coupon: data });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireSuperAdmin();
    const { id } = await context.params;
    const admin = billingAdminClient();

    const { error } = await admin.from('billing_coupons').delete().eq('id', id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ deleted: true });
  } catch (err) {
    return toErrorResponse(err);
  }
}
