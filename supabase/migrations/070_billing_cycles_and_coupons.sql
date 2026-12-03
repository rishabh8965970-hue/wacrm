-- ============================================================
-- 070_billing_cycles_and_coupons.sql — 3/6/12 Month Plans & Coupon Codes
--
-- 1. Adds public.billing_coupons for Super Admin discount codes (% or fixed INR),
--    scoped by plan ('growth', 'business') and billing cycle ('3m', '6m', '12m').
-- 2. Extends public.billing_payments to persist billing_cycle, duration_days,
--    base_amount_paise, discount_amount_paise, coupon_code, and coupon_id.
-- 3. Provides atomic coupon redemption increment RPC to avoid verify/webhook races.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.billing_coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  description TEXT,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percent', 'fixed_inr')),
  discount_value INTEGER NOT NULL CHECK (discount_value > 0),
  applicable_plans TEXT[] NOT NULL DEFAULT ARRAY['growth', 'business'],
  applicable_cycles TEXT[] NOT NULL DEFAULT ARRAY['3m', '6m', '12m'],
  max_uses INTEGER CHECK (max_uses IS NULL OR max_uses > 0),
  used_count INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_billing_coupons_code
  ON public.billing_coupons(code);

ALTER TABLE public.billing_coupons ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS set_updated_at ON public.billing_coupons;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.billing_coupons
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

GRANT ALL ON TABLE public.billing_coupons TO service_role;

ALTER TABLE public.billing_payments
  ADD COLUMN IF NOT EXISTS billing_cycle TEXT NOT NULL DEFAULT '12m'
    CHECK (billing_cycle IN ('3m', '6m', '12m', '1m')),
  ADD COLUMN IF NOT EXISTS duration_days INTEGER NOT NULL DEFAULT 365
    CHECK (duration_days > 0),
  ADD COLUMN IF NOT EXISTS base_amount_paise INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount_amount_paise INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS coupon_code TEXT,
  ADD COLUMN IF NOT EXISTS coupon_id UUID REFERENCES public.billing_coupons(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.increment_billing_coupon_usage(p_coupon_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated INTEGER := 0;
BEGIN
  UPDATE public.billing_coupons
  SET used_count = used_count + 1
  WHERE id = p_coupon_id
    AND (max_uses IS NULL OR used_count < max_uses);

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated > 0;
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_billing_coupon_usage(UUID) TO service_role;
