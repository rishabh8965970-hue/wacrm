-- ============================================================
-- 071_dynamic_plan_pricing.sql — Super Admin Editable Plan Prices
--
-- Stores configurable INR prices for 3-month, 6-month, and 12-month
-- All-in-One Pro plan cycles in public.platform_settings (id = 1).
-- ============================================================

ALTER TABLE public.platform_settings
  ADD COLUMN IF NOT EXISTS plan_price_3m_inr INTEGER NOT NULL DEFAULT 2999
    CHECK (plan_price_3m_inr BETWEEN 1 AND 1000000),
  ADD COLUMN IF NOT EXISTS plan_price_6m_inr INTEGER NOT NULL DEFAULT 5399
    CHECK (plan_price_6m_inr BETWEEN 1 AND 1000000),
  ADD COLUMN IF NOT EXISTS plan_price_12m_inr INTEGER NOT NULL DEFAULT 9599
    CHECK (plan_price_12m_inr BETWEEN 1 AND 1000000);
