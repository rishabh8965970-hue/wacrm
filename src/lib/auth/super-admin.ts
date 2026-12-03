import { createClient } from '@/lib/supabase/server';
import { ForbiddenError, UnauthorizedError } from '@/lib/auth/account';
import { billingAdminClient, isSuperAdminEmail } from '@/lib/billing/server';

export interface SuperAdminContext {
  userId: string;
  email: string;
  accountId: string | null;
}

/**
 * Verify that the caller is an authenticated platform Super Admin
 * (either `profiles.is_super_admin = true` or listed in `SUPER_ADMIN_EMAILS`).
 */
export async function requireSuperAdmin(): Promise<SuperAdminContext> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new UnauthorizedError();
  }

  const admin = billingAdminClient();
  const { data: profile } = await admin
    .from('profiles')
    .select('account_id, is_super_admin, email')
    .eq('user_id', user.id)
    .maybeSingle();

  const email = user.email ?? (profile?.email as string | undefined) ?? '';
  const allowed =
    Boolean(profile?.is_super_admin) || isSuperAdminEmail(email);

  if (!allowed) {
    throw new ForbiddenError('Super Admin access required');
  }

  return {
    userId: user.id,
    email,
    accountId: (profile?.account_id as string | null) ?? null,
  };
}
