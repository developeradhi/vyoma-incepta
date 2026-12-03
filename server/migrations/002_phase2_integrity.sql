-- ====================================================================
-- Migration 002: Phase 2 Data Integrity & Registration Fields
-- ====================================================================

ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS leader_phone TEXT;
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS member_emails JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS google_sheets_webhook TEXT;

-- Prevent duplicate UTR references across non-rejected payments
CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_unique_active_utr
  ON public.payments(utr_number)
  WHERE status IN ('pending', 'approved');
