-- ============================================================
-- 064_auto_followup_reminder.sql — Automatic 24h Window Follow-Up
-- ============================================================

ALTER TABLE public.accounts
  ADD COLUMN IF NOT EXISTS followup_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS followup_delay_minutes INTEGER NOT NULL DEFAULT 180,
  ADD COLUMN IF NOT EXISTS followup_message TEXT NOT NULL DEFAULT 'Namaste {{name}}! Kya aapko apni enquiry (eseva.pro) ke baare me aage process karwana hai? Hamari team abhi aapki madad ke liye available hai.',
  ADD COLUMN IF NOT EXISTS followup_ad_only BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.accounts
  DROP CONSTRAINT IF EXISTS accounts_followup_delay_minutes_range;
ALTER TABLE public.accounts
  ADD CONSTRAINT accounts_followup_delay_minutes_range
  CHECK (followup_delay_minutes BETWEEN 15 AND 1380);

ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS last_followup_for_inbound_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_followup_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_conversations_followup_due
  ON public.conversations(account_id, last_inbound_at DESC)
  WHERE status <> 'closed' AND last_inbound_at IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.followup_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  phone TEXT NOT NULL,
  contact_name TEXT,
  lead_source TEXT,
  message_text TEXT NOT NULL,
  whatsapp_message_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('sent', 'failed')),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_followup_logs_account_created
  ON public.followup_logs(account_id, created_at DESC);

ALTER TABLE public.followup_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members can view account followup logs" ON public.followup_logs;
CREATE POLICY "Members can view account followup logs"
  ON public.followup_logs FOR SELECT
  USING (public.is_account_member(account_id, 'viewer'));

GRANT ALL ON TABLE public.followup_logs TO anon, authenticated, service_role;
