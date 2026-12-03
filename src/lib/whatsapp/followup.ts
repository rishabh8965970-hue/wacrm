import type { SupabaseClient } from '@supabase/supabase-js';
import { supabaseAdmin } from '@/lib/flows/admin-client';
import { engineSendText } from '@/lib/flows/meta-send';
import {
  DEFAULT_FOLLOWUP_DELAY_MINUTES,
  DEFAULT_FOLLOWUP_MESSAGE,
  FOLLOWUP_DELAY_PRESETS,
  MAX_FOLLOWUP_DELAY_MINUTES,
  MIN_FOLLOWUP_DELAY_MINUTES,
  parseFollowupDelayMinutes,
  REPLY_COOLDOWN_MINUTES,
  WINDOW_SAFETY_MINUTES,
  type FollowupSettings,
} from './followup-config';

export {
  DEFAULT_FOLLOWUP_DELAY_MINUTES,
  DEFAULT_FOLLOWUP_MESSAGE,
  FOLLOWUP_DELAY_PRESETS,
  MAX_FOLLOWUP_DELAY_MINUTES,
  MIN_FOLLOWUP_DELAY_MINUTES,
  parseFollowupDelayMinutes,
  REPLY_COOLDOWN_MINUTES,
  WINDOW_SAFETY_MINUTES,
  type FollowupSettings,
};

export function renderFollowupMessage(
  template: string,
  contactName?: string | null,
): string {
  const cleanName = (contactName ?? '').trim();
  const display = cleanName || 'ji';
  return template.replace(/\{\{\s*name\s*\}\}/gi, display).trim();
}

export interface EligibleConversationRow {
  id: string;
  account_id: string;
  user_id: string;
  contact_id: string;
  last_inbound_at: string;
  last_reply_at: string | null;
  last_followup_for_inbound_at: string | null;
  contact: {
    id: string;
    name: string | null;
    phone: string | null;
    wa_user_id: string | null;
    lead_source: string | null;
  } | null;
}

export function isConversationFollowupEligible(
  row: {
    last_inbound_at: string | null;
    last_reply_at: string | null;
    last_followup_for_inbound_at: string | null;
    contact: {
      phone: string | null;
      wa_user_id: string | null;
      lead_source: string | null;
      opted_out?: boolean | null;
    } | null;
  },
  settings: Pick<FollowupSettings, 'followup_delay_minutes' | 'followup_ad_only'>,
  now: Date,
): boolean {
  if (!row.last_inbound_at || !row.contact) return false;
  if (row.contact.opted_out) return false;
  if (!row.contact.phone && !row.contact.wa_user_id) return false;
  if (settings.followup_ad_only && row.contact.lead_source !== 'meta_ad') return false;

  if (
    row.last_followup_for_inbound_at &&
    new Date(row.last_followup_for_inbound_at).getTime() >=
      new Date(row.last_inbound_at).getTime()
  ) {
    return false;
  }

  const inboundMs = new Date(row.last_inbound_at).getTime();
  if (!Number.isFinite(inboundMs)) return false;

  const ageMinutes = (now.getTime() - inboundMs) / 60_000;
  if (ageMinutes < settings.followup_delay_minutes) return false;
  if (ageMinutes >= WINDOW_SAFETY_MINUTES) return false;

  if (row.last_reply_at) {
    const replyMs = new Date(row.last_reply_at).getTime();
    if (Number.isFinite(replyMs)) {
      const sinceReplyMin = (now.getTime() - replyMs) / 60_000;
      if (sinceReplyMin < REPLY_COOLDOWN_MINUTES) return false;
    }
  }

  return true;
}

export async function findEligibleFollowupConversations(
  db: SupabaseClient,
  accountId: string,
  settings: Pick<FollowupSettings, 'followup_delay_minutes' | 'followup_ad_only'>,
  now = new Date(),
  limit = 25,
): Promise<EligibleConversationRow[]> {
  const windowEarliest = new Date(now.getTime() - WINDOW_SAFETY_MINUTES * 60_000).toISOString();
  const delayCutoff = new Date(
    now.getTime() - settings.followup_delay_minutes * 60_000,
  ).toISOString();

  const { data, error } = await db
    .from('conversations')
    .select(
      'id, account_id, user_id, contact_id, last_inbound_at, last_reply_at, last_followup_for_inbound_at, contacts(id, name, phone, wa_user_id, lead_source, opted_out)',
    )
    .eq('account_id', accountId)
    .neq('status', 'closed')
    .not('last_inbound_at', 'is', null)
    .gt('last_inbound_at', windowEarliest)
    .lte('last_inbound_at', delayCutoff)
    .order('last_inbound_at', { ascending: true })
    .limit(limit * 3);

  if (error || !data) {
    if (error) {
      console.error('[followup] query eligible conversations failed:', error.message);
    }
    return [];
  }

  const eligible: EligibleConversationRow[] = [];
  for (const raw of data as Array<Record<string, unknown>>) {
    const joined = raw.contacts as
      | EligibleConversationRow['contact']
      | Array<EligibleConversationRow['contact']>
      | null;
    const contact = Array.isArray(joined) ? (joined[0] ?? null) : joined;
    const candidate: EligibleConversationRow = {
      id: raw.id as string,
      account_id: raw.account_id as string,
      user_id: raw.user_id as string,
      contact_id: raw.contact_id as string,
      last_inbound_at: raw.last_inbound_at as string,
      last_reply_at: (raw.last_reply_at as string | null) ?? null,
      last_followup_for_inbound_at:
        (raw.last_followup_for_inbound_at as string | null) ?? null,
      contact,
    };

    if (isConversationFollowupEligible(candidate, settings, now)) {
      eligible.push(candidate);
      if (eligible.length >= limit) break;
    }
  }

  return eligible;
}

async function claimConversationForFollowup(
  db: SupabaseClient,
  conv: EligibleConversationRow,
  nowIso: string,
): Promise<boolean> {
  const baseQuery = db
    .from('conversations')
    .update({
      last_followup_for_inbound_at: conv.last_inbound_at,
      last_followup_at: nowIso,
    })
    .eq('id', conv.id);

  const guarded =
    conv.last_followup_for_inbound_at === null
      ? baseQuery.is('last_followup_for_inbound_at', null)
      : baseQuery.eq('last_followup_for_inbound_at', conv.last_followup_for_inbound_at);

  const { data } = await guarded.select('id').maybeSingle();
  return Boolean(data);
}

export interface SweepResult {
  accountsScanned: number;
  eligibleFound: number;
  sent: number;
  failed: number;
}

export async function runFollowupSweep(opts?: {
  accountId?: string;
  includeDisabled?: boolean;
  limitPerAccount?: number;
}): Promise<SweepResult> {
  const db = supabaseAdmin();
  const now = new Date();
  const nowIso = now.toISOString();

  let accQuery = db
    .from('accounts')
    .select(
      'id, followup_enabled, followup_delay_minutes, followup_message, followup_ad_only',
    );

  if (opts?.accountId) {
    accQuery = accQuery.eq('id', opts.accountId);
  }
  if (!opts?.includeDisabled) {
    accQuery = accQuery.eq('followup_enabled', true);
  }

  const { data: accounts, error: accErr } = await accQuery;
  if (accErr || !accounts?.length) {
    if (accErr) console.error('[followup] load accounts failed:', accErr.message);
    return { accountsScanned: 0, eligibleFound: 0, sent: 0, failed: 0 };
  }

  let eligibleFound = 0;
  let sent = 0;
  let failed = 0;

  for (const acc of accounts as Array<{ id: string } & FollowupSettings>) {
    const eligible = await findEligibleFollowupConversations(
      db,
      acc.id,
      acc,
      now,
      opts?.limitPerAccount ?? 25,
    );
    eligibleFound += eligible.length;

    for (const conv of eligible) {
      const claimed = await claimConversationForFollowup(db, conv, nowIso);
      if (!claimed) continue;

      const text = renderFollowupMessage(
        acc.followup_message || DEFAULT_FOLLOWUP_MESSAGE,
        conv.contact?.name,
      );
      const phoneLabel = conv.contact?.phone || conv.contact?.wa_user_id || 'unknown';

      try {
        const res = await engineSendText({
          accountId: acc.id,
          userId: conv.user_id,
          conversationId: conv.id,
          contactId: conv.contact_id,
          text,
        });

        await db.from('followup_logs').insert({
          account_id: acc.id,
          conversation_id: conv.id,
          contact_id: conv.contact_id,
          phone: phoneLabel,
          contact_name: conv.contact?.name ?? null,
          lead_source: conv.contact?.lead_source ?? null,
          message_text: text,
          whatsapp_message_id: res.whatsapp_message_id,
          status: 'sent',
        });
        sent += 1;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        await db.from('followup_logs').insert({
          account_id: acc.id,
          conversation_id: conv.id,
          contact_id: conv.contact_id,
          phone: phoneLabel,
          contact_name: conv.contact?.name ?? null,
          lead_source: conv.contact?.lead_source ?? null,
          message_text: text,
          status: 'failed',
          error_message: message.slice(0, 500),
        });
        failed += 1;
      }
    }
  }

  return {
    accountsScanned: accounts.length,
    eligibleFound,
    sent,
    failed,
  };
}

const PERIODIC_SWEEP_INTERVAL_MS = 5 * 60_000;
let lastPeriodicSweepAt = 0;
let periodicSweepInFlight: Promise<void> | null = null;

/**
 * Throttled opportunistic follow-up runner invoked from webhook `after()`.
 * Runs at most once every 5 minutes per Node worker and swallows errors.
 */
export async function maybeRunPeriodicFollowupSweep(): Promise<void> {
  const now = Date.now();
  if (periodicSweepInFlight || now - lastPeriodicSweepAt < PERIODIC_SWEEP_INTERVAL_MS) {
    return;
  }

  lastPeriodicSweepAt = now;
  periodicSweepInFlight = (async () => {
    try {
      const res = await runFollowupSweep();
      if (res.sent > 0 || res.failed > 0) {
        console.info(
          `[followup-sweep] swept=${res.accountsScanned} eligible=${res.eligibleFound} sent=${res.sent} failed=${res.failed}`,
        );
      }
    } catch (err) {
      console.error(
        '[followup-sweep] error:',
        err instanceof Error ? err.message : err,
      );
    } finally {
      periodicSweepInFlight = null;
    }
  })();

  await periodicSweepInFlight;
}
