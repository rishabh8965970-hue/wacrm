-- ============================================================
-- 067_super_admin.sql — SaaS Platform Super Admin Controls
-- ============================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_super_admin BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.accounts
  ADD COLUMN IF NOT EXISTS is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS suspended_reason TEXT;

-- Seed platform owner super-admin flag
UPDATE public.profiles
SET is_super_admin = TRUE
WHERE lower(email) = 'rishabhsinghharda@gmail.com';
