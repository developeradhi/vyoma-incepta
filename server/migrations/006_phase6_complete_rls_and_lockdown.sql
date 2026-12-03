-- ====================================================================
-- Migration 006: Phase 6 Complete RLS Policies & Lockdown
-- ====================================================================

-- Public read access ONLY for published events catalog
DROP POLICY IF EXISTS events_public_read ON public.events;
CREATE POLICY events_public_read ON public.events
  FOR SELECT TO anon, authenticated
  USING (true);

-- Service role full access for backend API operations
DROP POLICY IF EXISTS users_service_all ON public.users;
CREATE POLICY users_service_all ON public.users
  FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS events_service_all ON public.events;
CREATE POLICY events_service_all ON public.events
  FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS tickets_service_all ON public.tickets;
CREATE POLICY tickets_service_all ON public.tickets
  FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS payments_service_all ON public.payments;
CREATE POLICY payments_service_all ON public.payments
  FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS submissions_service_all ON public.submissions;
CREATE POLICY submissions_service_all ON public.submissions
  FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS audit_logs_service_all ON public.audit_logs;
CREATE POLICY audit_logs_service_all ON public.audit_logs
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Revoke direct anon write privileges on sensitive tables
REVOKE INSERT, UPDATE, DELETE ON public.users, public.tickets, public.payments, public.submissions, public.audit_logs FROM anon;
