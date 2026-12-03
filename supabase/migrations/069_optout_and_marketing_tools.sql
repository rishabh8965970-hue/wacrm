-- ============================================================
-- 069_optout_and_marketing_tools.sql
-- Automatic STOP / Opt-Out compliance + WhatsApp Marketing Tools
-- ============================================================

-- 1. Contact opt-out compliance state
ALTER TABLE public.contacts
  ADD COLUMN IF NOT EXISTS opted_out BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS opted_out_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS opted_out_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_contacts_account_opted_out
  ON public.contacts(account_id)
  WHERE opted_out = TRUE;

-- 2. Per-account marketing widget config + opt-out confirmation preference
ALTER TABLE public.accounts
  ADD COLUMN IF NOT EXISTS optout_confirmation_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS marketing_widget_config JSONB NOT NULL DEFAULT '{
    "enabled": true,
    "phone": "",
    "businessName": "",
    "welcomeTitle": "Chat with us on WhatsApp",
    "greetingText": "Namaste! Mujhe aapki service ke baare me jaankari chahiye.",
    "buttonLabel": "WhatsApp Chat",
    "brandColor": "#25D366",
    "position": "right"
  }'::jsonb;
