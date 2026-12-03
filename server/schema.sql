-- ====================================================================
-- INCEPTA / BIET Campus Event Management System — Base Supabase Schema
-- Idempotent & High-Performance Schema with B-Tree Indexes & Realtime
-- ====================================================================

-- 1. USERS TABLE
CREATE TABLE IF NOT EXISTS public.users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  college TEXT DEFAULT 'Not specified',
  role TEXT NOT NULL DEFAULT 'participant' CHECK (role IN ('participant', 'student', 'volunteer', 'supervisor', 'judge', 'treasurer', 'organizer', 'admin', 'superadmin')),
  password_hash TEXT,
  auth_provider TEXT,
  assigned_event_id TEXT,
  assigned_room TEXT,
  appointed_by TEXT,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. EVENTS TABLE
CREATE TABLE IF NOT EXISTS public.events (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  tagline TEXT DEFAULT '',
  description TEXT DEFAULT '',
  about_heading TEXT DEFAULT '',
  category TEXT NOT NULL CHECK (category IN ('Hackathon', 'Cultural', 'Dance', 'Workshop', 'Quiz', 'Gaming', 'Sports')),
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  deadline TEXT NOT NULL,
  start_iso TEXT NOT NULL,
  prize TEXT DEFAULT '',
  venue_id TEXT NOT NULL,
  venue_name TEXT NOT NULL,
  team_min INT DEFAULT 1,
  team_max INT DEFAULT 4,
  capacity INT DEFAULT 100,
  student_fee NUMERIC(10, 2) DEFAULT 0,
  outsider_fee NUMERIC(10, 2) DEFAULT 0,
  status TEXT DEFAULT 'open' CHECK (status IN ('open', 'live', 'completed')),
  accent_color TEXT DEFAULT '#D94E28',
  leaderboard_published BOOLEAN DEFAULT FALSE,
  provides_kit BOOLEAN DEFAULT FALSE,
  provides_meal BOOLEAN DEFAULT FALSE,
  meal_type TEXT,
  certificate_enabled BOOLEAN DEFAULT TRUE,
  google_sheets_webhook TEXT,
  rounds JSONB DEFAULT '[]'::jsonb,
  announcements JSONB DEFAULT '[]'::jsonb,
  faqs JSONB DEFAULT '[]'::jsonb,
  prizes_tracks JSONB DEFAULT '[]'::jsonb,
  organizers_list JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. TICKETS TABLE
CREATE TABLE IF NOT EXISTS public.tickets (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  event_id TEXT NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  event_title TEXT NOT NULL,
  user_id TEXT NOT NULL,
  user_name TEXT NOT NULL,
  user_email TEXT NOT NULL,
  leader_phone TEXT,
  visitor_type TEXT NOT NULL CHECK (visitor_type IN ('student', 'outsider')),
  team_name TEXT NOT NULL,
  members JSONB DEFAULT '[]'::jsonb,
  member_emails JSONB DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('confirmed', 'pending', 'waitlisted')),
  booked_at TEXT NOT NULL,
  checked_in BOOLEAN DEFAULT FALSE,
  checked_in_at TIMESTAMPTZ,
  checked_in_by TEXT,
  day_check_ins JSONB DEFAULT '{}'::jsonb,
  present_members JSONB DEFAULT '[]'::jsonb,
  kit_collected BOOLEAN DEFAULT FALSE,
  kit_collected_at TIMESTAMPTZ,
  food_redeemed BOOLEAN DEFAULT FALSE,
  food_redeemed_at TIMESTAMPTZ,
  assigned_room TEXT,
  seat_number TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. PAYMENTS TABLE
CREATE TABLE IF NOT EXISTS public.payments (
  id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  event_id TEXT NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  event_title TEXT NOT NULL,
  user_id TEXT NOT NULL,
  user_name TEXT NOT NULL,
  user_email TEXT NOT NULL,
  team_name TEXT NOT NULL,
  amount NUMERIC(10, 2) NOT NULL,
  utr_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  submitted_at TIMESTAMPTZ DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  reviewed_by TEXT,
  rejection_reason TEXT
);

-- 5. SUBMISSIONS TABLE
CREATE TABLE IF NOT EXISTS public.submissions (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  round_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  user_name TEXT NOT NULL,
  team_name TEXT NOT NULL,
  content TEXT NOT NULL,
  score NUMERIC(5, 2),
  qualified BOOLEAN DEFAULT FALSE,
  rubric JSONB DEFAULT '{}'::jsonb,
  feedback TEXT DEFAULT '',
  evaluated_by TEXT,
  evaluated_at TIMESTAMPTZ,
  submitted_at TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Safe column migrations if tables already existed
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS about_heading TEXT DEFAULT '';
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS google_sheets_webhook TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS prizes_tracks JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS organizers_list JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS leader_phone TEXT;
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS member_emails JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS day_check_ins JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS present_members JSONB DEFAULT '[]'::jsonb;

-- Update users.role CHECK constraint to include treasurer
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE public.users ADD CONSTRAINT users_role_check
  CHECK (role IN ('participant', 'student', 'volunteer', 'supervisor', 'judge', 'treasurer', 'organizer', 'admin', 'superadmin'));

-- B-Tree Indexes
CREATE INDEX IF NOT EXISTS idx_users_email ON public.users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON public.users(role);
CREATE INDEX IF NOT EXISTS idx_tickets_code ON public.tickets(code);
CREATE INDEX IF NOT EXISTS idx_tickets_event_id ON public.tickets(event_id);
CREATE INDEX IF NOT EXISTS idx_tickets_user_id ON public.tickets(user_id);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON public.tickets(status);
CREATE INDEX IF NOT EXISTS idx_tickets_checked_in ON public.tickets(checked_in);
CREATE INDEX IF NOT EXISTS idx_payments_ticket_id ON public.payments(ticket_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(status);
CREATE INDEX IF NOT EXISTS idx_payments_utr ON public.payments(utr_number);
CREATE INDEX IF NOT EXISTS idx_submissions_event_round ON public.submissions(event_id, round_id);

-- Idempotent Realtime Publication
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.tickets;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.payments;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.events;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Permissions
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO postgres, anon, authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO postgres, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO postgres, anon, authenticated, service_role;
