-- ====================================================================
-- Migration 003: Phase 3 Account Lockout & DOB / PII Erasure
-- ====================================================================

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS failed_login_attempts INT DEFAULT 0;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ;

-- Remove legacy DOB column if it was ever added in an older environment
ALTER TABLE public.users DROP COLUMN IF EXISTS dob;
ALTER TABLE public.users DROP COLUMN IF EXISTS date_of_birth;
ALTER TABLE public.tickets DROP COLUMN IF EXISTS dob;
