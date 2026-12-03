-- ============================================================
-- 068_super_admin_controls.sql — Global Trial Toggle & Admin Controls
-- ============================================================

CREATE TABLE IF NOT EXISTS public.platform_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  auto_free_trial_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  default_trial_days INTEGER NOT NULL DEFAULT 7 CHECK (default_trial_days BETWEEN 1 AND 365),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.platform_settings (id, auto_free_trial_enabled, default_trial_days)
VALUES (1, TRUE, 7)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

GRANT ALL ON TABLE public.platform_settings TO service_role;

-- Update signup trigger so Super Admin can control whether new signups
-- automatically receive a free trial or start expired until activated.
CREATE OR REPLACE FUNCTION public.handle_new_account_subscription()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_auto_trial BOOLEAN := TRUE;
  v_trial_days INTEGER := 7;
BEGIN
  SELECT auto_free_trial_enabled, default_trial_days
    INTO v_auto_trial, v_trial_days
  FROM public.platform_settings
  WHERE id = 1;

  IF COALESCE(v_auto_trial, TRUE) THEN
    INSERT INTO public.billing_subscriptions (account_id, plan_id, status, trial_ends_at)
    VALUES (
      NEW.id,
      'trial',
      'trialing',
      NOW() + make_interval(days => COALESCE(v_trial_days, 7))
    )
    ON CONFLICT (account_id) DO NOTHING;
  ELSE
    INSERT INTO public.billing_subscriptions (account_id, plan_id, status, trial_ends_at)
    VALUES (NEW.id, 'trial', 'expired', NOW())
    ON CONFLICT (account_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;
