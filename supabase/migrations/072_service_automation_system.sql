-- ============================================================
-- 072_service_automation_system.sql
-- CHATSTACK WhatsApp AI Service Automation System
--
-- 1. service_automation_settings: per-account configuration, editable
--    welcome / handover / escalation templates & keyword rules.
-- 2. service_categories: admin-managed top-level service categories
--    (e.g. Samagra ID, PAN Card, Voter Card, Aadhaar Card, RTO Services).
-- 3. service_items: admin-managed sub-services & structured AI Knowledge Base
--    (process steps, documents, eligibility, govt fees, service charge,
--    estimated time, official URL, FAQs, aliases, safety notes).
-- 4. service_conversation_states: isolated per-(account, conversation)
--    state machine tracking menu step, selected category/service, & handover.
-- 5. service_audit_logs: security & activity audit trail + analytics events.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.service_automation_settings (
  account_id UUID PRIMARY KEY REFERENCES public.accounts(id) ON DELETE CASCADE,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  welcome_message TEXT NOT NULL DEFAULT E'🙏 नमस्कार!\n\nहमारे Digital Service Center में आपका स्वागत है।\n\nआपको किस प्रकार की सहायता चाहिए या आप किस सर्विस के बारे में जानकारी प्राप्त करना चाहते हैं?\n\nकृपया नीचे दी गई सर्विस में से अपनी सर्विस चुनें:',
  handover_message TEXT NOT NULL DEFAULT E'🙏 आपकी बात हमारे ऑपरेटर (Operator) तक पहुंचा दी गई है।\n\nहमारा टीम मेंबर आपकी चुनी हुई सर्विस और पूरी चैट देखकर जल्द ही आपसे संपर्क करेगा। तब तक कृपया थोड़ा इंतजार करें।\n\n(मेन मेनू पर वापस जाने के लिए कभी भी MENU लिखें।)',
  unknown_escalation_message TEXT NOT NULL DEFAULT E'🙏 इस विषय पर सटीक सरकारी/चार्ज जानकारी हमारे अनुमोदित डेटा में अभी उपलब्ध नहीं है। मैं आपकी चैट हमारे ऑपरेटर से कन्फर्म करवाने के लिए आगे भेज रहा हूँ — हमारा ऑपरेटर आपको सही जानकारी देगा।',
  menu_keywords TEXT[] NOT NULL DEFAULT ARRAY['hi', 'hii', 'hello', 'namaste', 'menu', 'main menu', 'start', 'help', 'मेनू', 'नमस्कार', 'नमस्ते'],
  handover_keywords TEXT[] NOT NULL DEFAULT ARRAY['मुझे यह सर्विस करवानी है', 'मुझे ऑपरेटर से बात करनी है', 'आगे क्या करना होगा', 'मुझे आपकी दुकान से काम करवाना है', 'ऑपरेटर से बात करें', 'operator', 'agent', 'human', 'talk to operator', 'shop se kam'],
  use_interactive_menu BOOLEAN NOT NULL DEFAULT TRUE,
  welcome_on_any_first_message BOOLEAN NOT NULL DEFAULT TRUE,
  notify_operator_on_handover BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.service_automation_settings ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS set_updated_at ON public.service_automation_settings;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.service_automation_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP POLICY IF EXISTS "Members can view service automation settings" ON public.service_automation_settings;
CREATE POLICY "Members can view service automation settings"
  ON public.service_automation_settings FOR SELECT
  USING (public.is_account_member(account_id, 'viewer'));

DROP POLICY IF EXISTS "Admins can manage service automation settings" ON public.service_automation_settings;
CREATE POLICY "Admins can manage service automation settings"
  ON public.service_automation_settings FOR ALL
  USING (public.is_account_member(account_id, 'admin'))
  WITH CHECK (public.is_account_member(account_id, 'admin'));

GRANT ALL ON TABLE public.service_automation_settings TO authenticated, service_role;

-- ------------------------------------------------------------
-- Service Categories (Level 1)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.service_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  name_hi TEXT,
  description TEXT,
  sub_menu_header TEXT,
  aliases TEXT[] NOT NULL DEFAULT '{}',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  request_count INTEGER NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (account_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_service_categories_account_order
  ON public.service_categories(account_id, sort_order, created_at);

ALTER TABLE public.service_categories ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS set_updated_at ON public.service_categories;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.service_categories
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP POLICY IF EXISTS "Members can view service categories" ON public.service_categories;
CREATE POLICY "Members can view service categories"
  ON public.service_categories FOR SELECT
  USING (public.is_account_member(account_id, 'viewer'));

DROP POLICY IF EXISTS "Admins can manage service categories" ON public.service_categories;
CREATE POLICY "Admins can manage service categories"
  ON public.service_categories FOR ALL
  USING (public.is_account_member(account_id, 'admin'))
  WITH CHECK (public.is_account_member(account_id, 'admin'));

GRANT ALL ON TABLE public.service_categories TO authenticated, service_role;

-- ------------------------------------------------------------
-- Sub-Services & Structured AI Knowledge Base (Level 2)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.service_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.service_categories(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  name_hi TEXT,
  description TEXT,
  process_steps TEXT,
  required_documents TEXT,
  eligibility TEXT,
  government_fees TEXT,
  service_charge TEXT,
  estimated_time TEXT,
  official_website TEXT,
  faqs JSONB NOT NULL DEFAULT '[]'::jsonb,
  aliases TEXT[] NOT NULL DEFAULT '{}',
  ai_notes TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  request_count INTEGER NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (account_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_service_items_category_order
  ON public.service_items(account_id, category_id, sort_order, created_at);

ALTER TABLE public.service_items ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS set_updated_at ON public.service_items;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.service_items
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP POLICY IF EXISTS "Members can view service items" ON public.service_items;
CREATE POLICY "Members can view service items"
  ON public.service_items FOR SELECT
  USING (public.is_account_member(account_id, 'viewer'));

DROP POLICY IF EXISTS "Admins can manage service items" ON public.service_items;
CREATE POLICY "Admins can manage service items"
  ON public.service_items FOR ALL
  USING (public.is_account_member(account_id, 'admin'))
  WITH CHECK (public.is_account_member(account_id, 'admin'));

GRANT ALL ON TABLE public.service_items TO authenticated, service_role;

-- ------------------------------------------------------------
-- Per-Customer / Per-Conversation State Machine
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.service_conversation_states (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL UNIQUE REFERENCES public.conversations(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  step TEXT NOT NULL DEFAULT 'main_menu'
    CHECK (step IN ('idle', 'main_menu', 'category_menu', 'service_detail', 'operator_handover')),
  selected_category_id UUID REFERENCES public.service_categories(id) ON DELETE SET NULL,
  selected_category_name TEXT,
  selected_service_id UUID REFERENCES public.service_items(id) ON DELETE SET NULL,
  selected_service_name TEXT,
  ai_handled_count INTEGER NOT NULL DEFAULT 0 CHECK (ai_handled_count >= 0),
  handover_requested_at TIMESTAMPTZ,
  last_interaction_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_service_conv_states_account_step
  ON public.service_conversation_states(account_id, step, last_interaction_at DESC);

ALTER TABLE public.service_conversation_states ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS set_updated_at ON public.service_conversation_states;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.service_conversation_states
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP POLICY IF EXISTS "Members can view service conversation states" ON public.service_conversation_states;
CREATE POLICY "Members can view service conversation states"
  ON public.service_conversation_states FOR SELECT
  USING (public.is_account_member(account_id, 'viewer'));

DROP POLICY IF EXISTS "Agents can update service conversation states" ON public.service_conversation_states;
CREATE POLICY "Agents can update service conversation states"
  ON public.service_conversation_states FOR ALL
  USING (public.is_account_member(account_id, 'agent'))
  WITH CHECK (public.is_account_member(account_id, 'agent'));

GRANT ALL ON TABLE public.service_conversation_states TO authenticated, service_role;

-- ------------------------------------------------------------
-- Security & Activity Audit Log
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.service_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE SET NULL,
  contact_id UUID REFERENCES public.contacts(id) ON DELETE SET NULL,
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  category_id UUID REFERENCES public.service_categories(id) ON DELETE SET NULL,
  service_id UUID REFERENCES public.service_items(id) ON DELETE SET NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_service_audit_logs_account_created
  ON public.service_audit_logs(account_id, created_at DESC);

ALTER TABLE public.service_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members can view service audit logs" ON public.service_audit_logs;
CREATE POLICY "Members can view service audit logs"
  ON public.service_audit_logs FOR SELECT
  USING (public.is_account_member(account_id, 'viewer'));

DROP POLICY IF EXISTS "Agents can insert service audit logs" ON public.service_audit_logs;
CREATE POLICY "Agents can insert service audit logs"
  ON public.service_audit_logs FOR INSERT
  WITH CHECK (public.is_account_member(account_id, 'agent'));

GRANT ALL ON TABLE public.service_audit_logs TO authenticated, service_role;

-- ------------------------------------------------------------
-- Atomic Counter Helpers (service_role only)
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.increment_service_category_requests(p_category_id UUID)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.service_categories
  SET request_count = request_count + 1
  WHERE id = p_category_id;
$$;

REVOKE ALL ON FUNCTION public.increment_service_category_requests(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_service_category_requests(UUID) TO service_role;

CREATE OR REPLACE FUNCTION public.increment_service_item_requests(p_service_id UUID)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.service_items
  SET request_count = request_count + 1
  WHERE id = p_service_id;
$$;

REVOKE ALL ON FUNCTION public.increment_service_item_requests(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_service_item_requests(UUID) TO service_role;

-- Enable RLS on realtime or keep standard REST/poll cleanly
NOTIFY pgrst, 'reload schema';
