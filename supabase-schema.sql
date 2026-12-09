-- ============================================================================
-- SIZEONCE — SUPABASE DATABASE SCHEMA
-- Execute this script in your Supabase Project -> SQL Editor
-- Account: shaikjasim412@gmail.com
-- ============================================================================

-- 1. Universal User Size Profiles
CREATE TABLE IF NOT EXISTS public.user_size_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE,
  height NUMERIC NOT NULL DEFAULT 170,
  chest NUMERIC NOT NULL DEFAULT 96,
  waist NUMERIC NOT NULL DEFAULT 82,
  shoulders NUMERIC NOT NULL DEFAULT 44,
  unit TEXT NOT NULL DEFAULT 'cm',
  connected_brands JSONB DEFAULT '["ZARA", "H&M", "BRAND C"]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS
ALTER TABLE public.user_size_profiles ENABLE ROW LEVEL SECURITY;

-- Allow public anonymous read & upsert with anon key
DROP POLICY IF EXISTS "Allow public read of profiles" ON public.user_size_profiles;
CREATE POLICY "Allow public read of profiles" 
  ON public.user_size_profiles FOR SELECT 
  USING (true);

DROP POLICY IF EXISTS "Allow public upsert of profiles" ON public.user_size_profiles;
CREATE POLICY "Allow public upsert of profiles" 
  ON public.user_size_profiles FOR INSERT 
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public update of profiles" ON public.user_size_profiles;
CREATE POLICY "Allow public update of profiles" 
  ON public.user_size_profiles FOR UPDATE 
  USING (true);


-- 2. B2B Brand Demo Requests Table
CREATE TABLE IF NOT EXISTS public.brand_demo_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  work_email TEXT NOT NULL,
  status TEXT DEFAULT 'pending_review',
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.brand_demo_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public insert of brand demo requests" ON public.brand_demo_requests;
CREATE POLICY "Allow public insert of brand demo requests" 
  ON public.brand_demo_requests FOR INSERT 
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow authenticated read of brand demo requests" ON public.brand_demo_requests;
CREATE POLICY "Allow authenticated read of brand demo requests" 
  ON public.brand_demo_requests FOR SELECT 
  USING (true);


-- 3. Consumer Shopper Waitlist Table
CREATE TABLE IF NOT EXISTS public.shopper_waitlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.shopper_waitlist ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public insert of waitlist" ON public.shopper_waitlist;
CREATE POLICY "Allow public insert of waitlist" 
  ON public.shopper_waitlist FOR INSERT 
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow authenticated read of waitlist" ON public.shopper_waitlist;
CREATE POLICY "Allow authenticated read of waitlist" 
  ON public.shopper_waitlist FOR SELECT 
  USING (true);



-- ============================================================================
-- 4. Authenticated Private User Fit Profiles (Strict RLS: auth.uid() = user_id)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.saved_fit_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  profile_name TEXT NOT NULL DEFAULT 'Primary Fit Profile',
  gender TEXT NOT NULL DEFAULT 'unisex' CHECK (gender IN ('men', 'women', 'unisex')),
  unit TEXT NOT NULL DEFAULT 'cm' CHECK (unit IN ('cm', 'in')),
  height NUMERIC,
  weight NUMERIC,
  age INTEGER,
  chest NUMERIC,
  waist NUMERIC,
  hips NUMERIC,
  shoulders NUMERIC,
  neck NUMERIC,
  sleeve NUMERIC,
  inseam NUMERIC,
  outseam NUMERIC,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.saved_fit_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own fit profiles" ON public.saved_fit_profiles;
CREATE POLICY "Users can read own fit profiles"
  ON public.saved_fit_profiles FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own fit profiles" ON public.saved_fit_profiles;
CREATE POLICY "Users can insert own fit profiles"
  ON public.saved_fit_profiles FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own fit profiles" ON public.saved_fit_profiles;
CREATE POLICY "Users can update own fit profiles"
  ON public.saved_fit_profiles FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own fit profiles" ON public.saved_fit_profiles;
CREATE POLICY "Users can delete own fit profiles"
  ON public.saved_fit_profiles FOR DELETE
  USING (auth.uid() = user_id);


-- ============================================================================
-- 5. Authorized Administrators & Official Size Charts Management
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can check own admin status" ON public.admin_users;
CREATE POLICY "Users can check own admin status"
  ON public.admin_users FOR SELECT
  USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.size_charts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_name TEXT NOT NULL,
  category TEXT NOT NULL,
  gender TEXT NOT NULL CHECK (gender IN ('men', 'women', 'unisex')),
  source_notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  chart_rows JSONB NOT NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.size_charts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view active size charts and admins can view all" ON public.size_charts;
CREATE POLICY "Public can view active size charts and admins can view all"
  ON public.size_charts FOR SELECT
  USING (
    is_active = true
    OR (
      lower(COALESCE(auth.jwt() ->> 'email', '')) = 'shaikjasim412@gmail.com'
      AND EXISTS (
        SELECT 1 FROM public.admin_users a
        WHERE a.user_id = auth.uid() AND lower(a.email) = 'shaikjasim412@gmail.com'
      )
    )
  );

DROP POLICY IF EXISTS "Only authorized admins can insert size charts" ON public.size_charts;
CREATE POLICY "Only authorized admins can insert size charts"
  ON public.size_charts FOR INSERT
  WITH CHECK (
    lower(COALESCE(auth.jwt() ->> 'email', '')) = 'shaikjasim412@gmail.com'
    AND EXISTS (
      SELECT 1 FROM public.admin_users a
      WHERE a.user_id = auth.uid() AND lower(a.email) = 'shaikjasim412@gmail.com'
    )
  );

DROP POLICY IF EXISTS "Only authorized admins can update size charts" ON public.size_charts;
CREATE POLICY "Only authorized admins can update size charts"
  ON public.size_charts FOR UPDATE
  USING (
    lower(COALESCE(auth.jwt() ->> 'email', '')) = 'shaikjasim412@gmail.com'
    AND EXISTS (
      SELECT 1 FROM public.admin_users a
      WHERE a.user_id = auth.uid() AND lower(a.email) = 'shaikjasim412@gmail.com'
    )
  )
  WITH CHECK (
    lower(COALESCE(auth.jwt() ->> 'email', '')) = 'shaikjasim412@gmail.com'
    AND EXISTS (
      SELECT 1 FROM public.admin_users a
      WHERE a.user_id = auth.uid() AND lower(a.email) = 'shaikjasim412@gmail.com'
    )
  );

DROP POLICY IF EXISTS "Only authorized admins can delete size charts" ON public.size_charts;
CREATE POLICY "Only authorized admins can delete size charts"
  ON public.size_charts FOR DELETE
  USING (
    lower(COALESCE(auth.jwt() ->> 'email', '')) = 'shaikjasim412@gmail.com'
    AND EXISTS (
      SELECT 1 FROM public.admin_users a
      WHERE a.user_id = auth.uid() AND lower(a.email) = 'shaikjasim412@gmail.com'
    )
  );

-- Seed admin helper (run after signing up shaikjasim412@gmail.com in Supabase Auth):
-- INSERT INTO public.admin_users (user_id, email)
-- SELECT id, email FROM auth.users WHERE email = 'shaikjasim412@gmail.com'
-- ON CONFLICT (user_id) DO NOTHING;
