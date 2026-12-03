import type { SupabaseClient } from '@supabase/supabase-js';
import { normalizePhone } from '@/lib/whatsapp/phone-utils';

const OPT_OUT_KEYWORDS = new Set([
  'stop',
  'stopall',
  'stop all',
  'unsubscribe',
  'cancel',
  'end',
  'quit',
  'optout',
  'opt out',
  'opt-out',
  'do not message',
  'dnd',
  'band karo',
  'msg band karo',
  'no messages',
]);

const OPT_IN_KEYWORDS = new Set([
  'start',
  'unstop',
  'subscribe',
  'optin',
  'opt in',
  'opt-in',
  'resume',
]);

export type OptOutSignal = 'opt_out' | 'opt_in' | null;

/**
 * Inspect an inbound message body and return `'opt_out'` when it matches a
 * standard WhatsApp STOP/UNSUBSCRIBE keyword, `'opt_in'` for START/SUBSCRIBE,
 * or `null` for ordinary conversation messages.
 */
export function classifyOptOutKeyword(text: string | null | undefined): OptOutSignal {
  if (!text) return null;
  const normalized = text
    .trim()
    .toLowerCase()
    .replace(/[!.,?।]+$/g, '')
    .replace(/\s+/g, ' ');

  if (!normalized) return null;
  if (OPT_OUT_KEYWORDS.has(normalized)) return 'opt_out';
  if (OPT_IN_KEYWORDS.has(normalized)) return 'opt_in';
  return null;
}

/**
 * Fetch the set of normalized phone numbers (digits-only) in an account
 * that have opted out (`opted_out = true`), so broadcast & bulk senders
 * can skip them in one query.
 */
export async function getOptedOutPhoneSet(
  db: SupabaseClient,
  accountId: string,
): Promise<Set<string>> {
  const { data, error } = await db
    .from('contacts')
    .select('phone, phone_normalized')
    .eq('account_id', accountId)
    .eq('opted_out', true);

  const set = new Set<string>();
  if (error || !data) return set;

  for (const row of data as Array<{ phone?: string | null; phone_normalized?: string | null }>) {
    if (row.phone_normalized) set.add(row.phone_normalized);
    if (row.phone) {
      const norm = normalizePhone(row.phone);
      if (norm) set.add(norm);
    }
  }
  return set;
       }
