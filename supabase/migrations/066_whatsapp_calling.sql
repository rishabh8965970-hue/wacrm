-- ============================================================
-- 066_whatsapp_calling.sql — WhatsApp Business Calling API
-- Incoming/Outbound WebRTC call logs, Call Assignment,
-- Call Permissions tracking, Analytics indexes & Realtime
-- ============================================================

-- 1. Call permission state per contact
ALTER TABLE public.contacts
  ADD COLUMN IF NOT EXISTS call_permission_status TEXT NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS call_permission_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS call_permission_is_permanent BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Calling toggle mirror on whatsapp_config
ALTER TABLE public.whatsapp_config
  ADD COLUMN IF NOT EXISTS calling_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS callback_permission_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS calling_hours JSONB;

-- 3. Calls table
CREATE TABLE IF NOT EXISTS public.whatsapp_calls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES public.contacts(id) ON DELETE SET NULL,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE SET NULL,
  phone_number_id TEXT NOT NULL,
  wacid TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  from_number TEXT NOT NULL,
  to_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ringing' CHECK (
    status IN ('ringing', 'pre_accepted', 'connected', 'completed', 'missed', 'rejected', 'failed')
  ),
  assigned_agent_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  answered_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  sdp_offer TEXT,
  sdp_answer TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  answered_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  end_reason TEXT,
  error_code INTEGER,
  error_message TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT whatsapp_calls_account_wacid_unique UNIQUE (account_id, wacid)
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_calls_account_started
  ON public.whatsapp_calls(account_id, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_whatsapp_calls_account_status
  ON public.whatsapp_calls(account_id, status);

CREATE INDEX IF NOT EXISTS idx_whatsapp_calls_assigned_agent
  ON public.whatsapp_calls(assigned_agent_id)
  WHERE assigned_agent_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_whatsapp_calls_contact
  ON public.whatsapp_calls(contact_id)
  WHERE contact_id IS NOT NULL;

ALTER TABLE public.whatsapp_calls ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members can view account calls" ON public.whatsapp_calls;
CREATE POLICY "Members can view account calls"
  ON public.whatsapp_calls FOR SELECT
  USING (public.is_account_member(account_id, 'viewer'));

DROP POLICY IF EXISTS "Agents can insert account calls" ON public.whatsapp_calls;
CREATE POLICY "Agents can insert account calls"
  ON public.whatsapp_calls FOR INSERT
  WITH CHECK (public.is_account_member(account_id, 'agent'));

DROP POLICY IF EXISTS "Agents can update account calls" ON public.whatsapp_calls;
CREATE POLICY "Agents can update account calls"
  ON public.whatsapp_calls FOR UPDATE
  USING (public.is_account_member(account_id, 'agent'));

GRANT ALL ON TABLE public.whatsapp_calls TO anon, authenticated, service_role;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.whatsapp_calls;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
