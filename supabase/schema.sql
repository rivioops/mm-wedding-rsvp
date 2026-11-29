-- ============================================================================
-- Mike & Meg Wedding RSVP — Supabase PostgreSQL Schema
-- Run this script once in the Supabase Dashboard -> SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. Wedding RSVP Submissions
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rsvps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  primary_name text NOT NULL CHECK (char_length(primary_name) BETWEEN 1 AND 60),
  guest_names jsonb NOT NULL CHECK (jsonb_typeof(guest_names) = 'array' AND jsonb_array_length(guest_names) BETWEEN 1 AND 4),
  guest_count integer NOT NULL CHECK (guest_count BETWEEN 1 AND 4),
  origin text NOT NULL CHECK (origin IN ('From Singapore', 'Outside Singapore')),
  country text NOT NULL DEFAULT 'Singapore',
  accommodation_type text NOT NULL DEFAULT 'N/A (Local Resident)',
  accommodation_location text NOT NULL DEFAULT '',
  accommodation_notes text NOT NULL DEFAULT '',
  messenger_name text NOT NULL CHECK (char_length(messenger_name) BETWEEN 2 AND 60),
  email text NOT NULL DEFAULT '',
  email_status text NOT NULL DEFAULT 'not_provided' CHECK (email_status IN ('not_provided', 'sent', 'failed')),
  attendance text NOT NULL CHECK (attendance IN ('Joyfully Accepts', 'Ceremony Only', 'Reception Only', 'Regretfully Declines')),
  admin_notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rsvps_created_at ON public.rsvps (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_rsvps_attendance ON public.rsvps (attendance);

DROP TRIGGER IF EXISTS trg_rsvps_updated_at ON public.rsvps;
CREATE TRIGGER trg_rsvps_updated_at
  BEFORE UPDATE ON public.rsvps
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. Post-RSVP Concerns / Correction Requests
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rsvp_concerns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rsvp_id uuid REFERENCES public.rsvps(id) ON DELETE SET NULL,
  primary_name text NOT NULL DEFAULT '',
  guest_names jsonb NOT NULL DEFAULT '[]'::jsonb,
  messenger_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 500),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  admin_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rsvp_concerns_status_created ON public.rsvp_concerns (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_rsvp_concerns_rsvp_id ON public.rsvp_concerns (rsvp_id);

DROP TRIGGER IF EXISTS trg_rsvp_concerns_updated_at ON public.rsvp_concerns;
CREATE TRIGGER trg_rsvp_concerns_updated_at
  BEFORE UPDATE ON public.rsvp_concerns
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. App Settings (Manual RSVP Open/Close Override)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.app_settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_app_settings_updated_at ON public.app_settings;
CREATE TRIGGER trg_app_settings_updated_at
  BEFORE UPDATE ON public.app_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.app_settings (key, value)
VALUES ('rsvp_mode', 'auto')
ON CONFLICT (key) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 4. Row-Level Security (Strict Server-Only Access)
--    Public anon clients cannot list or modify private guest records directly.
--    All reads and writes go through Vercel /api/* using SUPABASE_SERVICE_ROLE_KEY.
-- ----------------------------------------------------------------------------
ALTER TABLE public.rsvps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rsvp_concerns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
