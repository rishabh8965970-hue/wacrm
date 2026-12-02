-- ============================================================
-- 065_conversation_pin.sql — Pin/Unpin conversations in Inbox
-- ============================================================

ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS pinned_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_conversations_account_pinned
  ON public.conversations(account_id, pinned_at DESC)
  WHERE pinned_at IS NOT NULL;
