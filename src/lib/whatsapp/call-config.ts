import { createClient as createAdminClient } from '@supabase/supabase-js';
import { decrypt } from '@/lib/whatsapp/encryption';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let _adminClient: any = null;

export function getCallsAdminClient() {
  if (!_adminClient) {
    _adminClient = createAdminClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );
  }
  return _adminClient;
}

export interface ResolvedWhatsAppConfig {
  id: string;
  accountId: string;
  phoneNumberId: string;
  accessToken: string;
  callingEnabled: boolean;
  callbackPermissionEnabled: boolean;
  callingHours: unknown;
}

/**
 * Resolve and decrypt the account's WhatsApp Cloud API config for
 * server-side calling routes. Uses service role because `access_token`
 * must be decrypted server-side without exposing ciphertext.
 */
export async function resolveAccountWhatsAppConfig(
  accountId: string,
): Promise<ResolvedWhatsAppConfig | null> {
  const admin = getCallsAdminClient();
  const { data, error } = await admin
    .from('whatsapp_config')
    .select(
      'id, account_id, phone_number_id, access_token, calling_enabled, callback_permission_enabled, calling_hours',
    )
    .eq('account_id', accountId)
    .limit(1)
    .maybeSingle();

  if (error || !data?.phone_number_id || !data?.access_token) {
    return null;
  }

  let accessToken: string;
  try {
    accessToken = decrypt(data.access_token as string);
  } catch {
    return null;
  }

  return {
    id: data.id as string,
    accountId: data.account_id as string,
    phoneNumberId: data.phone_number_id as string,
    accessToken,
    callingEnabled: Boolean(data.calling_enabled),
    callbackPermissionEnabled: data.callback_permission_enabled !== false,
    callingHours: data.calling_hours ?? null,
  };
}
