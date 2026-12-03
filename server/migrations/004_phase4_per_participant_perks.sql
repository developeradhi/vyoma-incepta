-- ====================================================================
-- Migration 004: Phase 4 Per-Participant Perks & 3-Day Check-Ins
-- ====================================================================

ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS day_check_ins JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS participant_perks JSONB DEFAULT '{}'::jsonb;
