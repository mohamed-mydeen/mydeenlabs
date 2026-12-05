-- ============================================================================
-- MYDEENLABS MULTI-TENANT SAAS MIGRATION (STRICT USER ISOLATION VIA RLS)
-- ============================================================================
-- Run this in your Supabase SQL Editor (https://supabase.com/dashboard)

-- 1. Sites table: each user registers their own websites & gets a unique API key
CREATE TABLE IF NOT EXISTS public.sites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  domain TEXT NOT NULL CHECK (char_length(trim(domain)) >= 3),
  api_key TEXT NOT NULL UNIQUE DEFAULT ('ml_live_' || replace(gen_random_uuid()::text, '-', '')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sites_user_id ON public.sites (user_id);
CREATE INDEX IF NOT EXISTS idx_sites_api_key ON public.sites (api_key);

ALTER TABLE public.sites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage only their own sites" ON public.sites;
CREATE POLICY "Users manage only their own sites"
  ON public.sites
  FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- 2. Analytics events table: per-site pageviews & referrers isolated by user_id
CREATE TABLE IF NOT EXISTS public.analytics_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  visitor_id TEXT NOT NULL DEFAULT 'anon',
  page_path TEXT NOT NULL DEFAULT '/',
  referrer_domain TEXT NOT NULL DEFAULT 'Direct',
  device_type TEXT NOT NULL DEFAULT 'Desktop',
  browser TEXT NOT NULL DEFAULT 'Unknown',
  os TEXT NOT NULL DEFAULT 'Unknown',
  country TEXT NOT NULL DEFAULT 'Unknown',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analytics_events_user_site_time
  ON public.analytics_events (user_id, site_id, created_at DESC);

ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read only their own analytics_events" ON public.analytics_events;
CREATE POLICY "Users read only their own analytics_events"
  ON public.analytics_events
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- 3. Add site_id & user_id to contact_messages and enforce strict user isolation
ALTER TABLE public.contact_messages
  ADD COLUMN IF NOT EXISTS site_id UUID REFERENCES public.sites(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_contact_messages_user_id
  ON public.contact_messages (user_id, created_at DESC);

DROP POLICY IF EXISTS "Allow authenticated admin to read contact_messages" ON public.contact_messages;
DROP POLICY IF EXISTS "Allow authenticated admin to update contact_messages" ON public.contact_messages;
DROP POLICY IF EXISTS "Allow authenticated admin to delete contact_messages" ON public.contact_messages;

CREATE POLICY "Users read only their own contact_messages"
  ON public.contact_messages FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users update only their own contact_messages"
  ON public.contact_messages FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users delete only their own contact_messages"
  ON public.contact_messages FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- 4. Add site_id & user_id to live_visitors and enforce strict user isolation
ALTER TABLE public.live_visitors
  ADD COLUMN IF NOT EXISTS site_id UUID REFERENCES public.sites(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_live_visitors_user_id
  ON public.live_visitors (user_id, last_active_at DESC);

DROP POLICY IF EXISTS "Allow authenticated admin to read live_visitors" ON public.live_visitors;
CREATE POLICY "Users read only their own live_visitors"
  ON public.live_visitors FOR SELECT TO authenticated
  USING (user_id = auth.uid());
