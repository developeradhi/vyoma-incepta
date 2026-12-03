-- ====================================================================
-- Migration 007: Phase 7 App Config, Landing Content & Archive Support
-- ====================================================================

ALTER TABLE public.events ADD COLUMN IF NOT EXISTS about_heading TEXT DEFAULT '';
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS prizes_tracks JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS organizers_list JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT FALSE;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS public.app_config (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.app_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS app_config_service_all ON public.app_config;
CREATE POLICY app_config_service_all ON public.app_config
  FOR ALL TO service_role USING (true) WITH CHECK (true);
