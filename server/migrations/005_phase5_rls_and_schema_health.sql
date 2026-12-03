-- ====================================================================
-- Migration 005: Phase 5 Enable Row-Level Security & Schema Health
-- ====================================================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE VIEW public.schema_health AS
SELECT
  (SELECT COUNT(*) FROM public.users) AS users_count,
  (SELECT COUNT(*) FROM public.events) AS events_count,
  (SELECT COUNT(*) FROM public.tickets) AS tickets_count,
  (SELECT COUNT(*) FROM public.payments) AS payments_count,
  (SELECT COUNT(*) FROM public.submissions) AS submissions_count,
  NOW() AS checked_at;
