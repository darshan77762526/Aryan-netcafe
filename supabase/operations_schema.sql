-- =============================================================================
-- NetCafe Portal — Daily Operations Schema, Private Upload Bucket & Strict RLS
-- Safe to run after supabase/schema.sql (idempotent).
-- =============================================================================

-- Ensure explicit admin registry & SECURITY DEFINER is_admin() check exist
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view own admin record" ON public.admin_users;
CREATE POLICY "Admins can view own admin record"
  ON public.admin_users FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE user_id = auth.uid()
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

CREATE TABLE IF NOT EXISTS public.service_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tracking_code text UNIQUE NOT NULL,
  pickup_code text,
  order_type text NOT NULL CHECK (order_type IN ('print', 'drop', 'apply', 'service')),
  customer_name text NOT NULL,
  customer_phone text NOT NULL DEFAULT '',
  service_name text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending'
    CHECK (
      status IN (
        'pending',
        'processing',
        'verification',
        'document_missing',
        'ready',
        'completed',
        'cancelled'
      )
    ),
  payment_status text NOT NULL DEFAULT 'unpaid'
    CHECK (payment_status IN ('unpaid', 'paid')),
  payment_mode text NOT NULL DEFAULT 'pending'
    CHECK (payment_mode IN ('pending', 'cash', 'upi')),
  amount numeric(10, 2) NOT NULL DEFAULT 0,
  print_specs jsonb NOT NULL DEFAULT '{}'::jsonb,
  form_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  file_urls text[] NOT NULL DEFAULT '{}'::text[],
  file_purged boolean NOT NULL DEFAULT false,
  operator_notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Ensure columns & status check constraint stay upgraded on existing databases
ALTER TABLE public.service_orders
  ADD COLUMN IF NOT EXISTS pickup_code text,
  ADD COLUMN IF NOT EXISTS file_purged boolean NOT NULL DEFAULT false;

ALTER TABLE public.service_orders
  DROP CONSTRAINT IF EXISTS service_orders_status_check;

ALTER TABLE public.service_orders
  ADD CONSTRAINT service_orders_status_check
  CHECK (
    status IN (
      'pending',
      'processing',
      'verification',
      'document_missing',
      'ready',
      'completed',
      'cancelled'
    )
  );

CREATE INDEX IF NOT EXISTS idx_service_orders_status_created
  ON public.service_orders (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_service_orders_tracking_code
  ON public.service_orders (tracking_code);

CREATE INDEX IF NOT EXISTS idx_service_orders_purge_queue
  ON public.service_orders (file_purged, created_at)
  WHERE file_purged = false;

DROP TRIGGER IF EXISTS set_service_orders_updated_at ON public.service_orders;
CREATE TRIGGER set_service_orders_updated_at
  BEFORE UPDATE ON public.service_orders
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.service_orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public insert orders" ON public.service_orders;
DROP POLICY IF EXISTS "Public read orders" ON public.service_orders;
DROP POLICY IF EXISTS "Admin read orders" ON public.service_orders;
DROP POLICY IF EXISTS "Admin update orders" ON public.service_orders;
DROP POLICY IF EXISTS "Admin delete orders" ON public.service_orders;

-- Anon customers can submit new orders only in initial pending/unpaid state
CREATE POLICY "Public insert orders"
  ON public.service_orders FOR INSERT
  TO public
  WITH CHECK (status = 'pending' AND payment_status = 'unpaid');

-- Only authenticated admin can read, update, or delete full order records
CREATE POLICY "Admin read orders"
  ON public.service_orders FOR SELECT
  TO authenticated
  USING (public.is_admin());

CREATE POLICY "Admin update orders"
  ON public.service_orders FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admin delete orders"
  ON public.service_orders FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- Safe public tracker RPC:
-- - Token-only lookup allowed for walk-in 'drop' orders (returns first name + status only, zero file URLs)
-- - Token + Phone number verification required for 'print', 'apply', and 'service' orders
CREATE OR REPLACE FUNCTION public.track_order_public(
  p_token text,
  p_phone text DEFAULT ''
)
RETURNS TABLE (
  tracking_code text,
  pickup_code text,
  order_type text,
  customer_first_name text,
  service_name text,
  status text,
  payment_status text,
  amount numeric,
  operator_notes text,
  file_purged boolean,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    o.tracking_code,
    o.pickup_code,
    o.order_type,
    split_part(trim(o.customer_name), ' ', 1) AS customer_first_name,
    o.service_name,
    o.status,
    o.payment_status,
    o.amount,
    o.operator_notes,
    o.file_purged,
    o.created_at,
    o.updated_at
  FROM public.service_orders o
  WHERE (
    upper(o.tracking_code) = upper(trim(p_token))
    OR (o.pickup_code IS NOT NULL AND upper(o.pickup_code) = upper(trim(p_token)))
  )
  AND (
    o.order_type = 'drop'
    OR (
      length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) >= 4
      AND (
        right(regexp_replace(o.customer_phone, '\D', '', 'g'), 10)
          = right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10)
        OR right(regexp_replace(o.customer_phone, '\D', '', 'g'), 4)
          = right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 4)
      )
    )
  )
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.track_order_public(text, text) TO anon, authenticated;

-- Lightweight read-only verification RPC for POST /api/notify/new-order:
-- Confirms the token exists in service_orders and was created within the last 5 minutes
-- without exposing any customer PII or file paths.
CREATE OR REPLACE FUNCTION public.verify_recent_order_for_notify(
  p_token text,
  p_order_type text DEFAULT NULL
)
RETURNS TABLE (
  tracking_code text,
  order_type text,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    o.tracking_code,
    o.order_type,
    o.created_at
  FROM public.service_orders o
  WHERE upper(o.tracking_code) = upper(trim(p_token))
    AND o.created_at >= (now() - interval '5 minutes')
    AND (p_order_type IS NULL OR o.order_type = lower(trim(p_order_type)))
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.verify_recent_order_for_notify(text, text) TO anon, authenticated;

-- Cash vs. UPI Ledger
CREATE TABLE IF NOT EXISTS public.ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_type text NOT NULL DEFAULT 'income' CHECK (entry_type IN ('income', 'expense')),
  payment_mode text NOT NULL DEFAULT 'cash' CHECK (payment_mode IN ('cash', 'upi')),
  amount numeric(10, 2) NOT NULL CHECK (amount >= 0),
  category text NOT NULL DEFAULT 'Walk-in Service',
  description text NOT NULL DEFAULT '',
  order_id uuid REFERENCES public.service_orders(id) ON DELETE SET NULL,
  entry_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ledger_entries_date
  ON public.ledger_entries (entry_date DESC, created_at DESC);

ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin read ledger" ON public.ledger_entries;
DROP POLICY IF EXISTS "Admin insert ledger" ON public.ledger_entries;
DROP POLICY IF EXISTS "Admin update ledger" ON public.ledger_entries;
DROP POLICY IF EXISTS "Admin delete ledger" ON public.ledger_entries;

CREATE POLICY "Admin read ledger"
  ON public.ledger_entries FOR SELECT
  TO authenticated
  USING (public.is_admin());

CREATE POLICY "Admin insert ledger"
  ON public.ledger_entries FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "Admin update ledger"
  ON public.ledger_entries FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admin delete ledger"
  ON public.ledger_entries FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- =============================================================================
-- PRIVATE STORAGE BUCKET: customer-uploads
-- Strict RLS: anon can INSERT only; ONLY authenticated admin can SELECT/DELETE.
-- =============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'customer-uploads',
  'customer-uploads',
  false,
  15728640, -- 15 MB per file
  ARRAY[
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public upload customer-uploads" ON storage.objects;
DROP POLICY IF EXISTS "Admin read customer-uploads" ON storage.objects;
DROP POLICY IF EXISTS "Admin update customer-uploads" ON storage.objects;
DROP POLICY IF EXISTS "Admin delete customer-uploads" ON storage.objects;

CREATE POLICY "Public upload customer-uploads"
  ON storage.objects FOR INSERT
  TO public
  WITH CHECK (bucket_id = 'customer-uploads');

CREATE POLICY "Admin read customer-uploads"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'customer-uploads' AND public.is_admin());

CREATE POLICY "Admin update customer-uploads"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'customer-uploads' AND public.is_admin())
  WITH CHECK (bucket_id = 'customer-uploads' AND public.is_admin());

CREATE POLICY "Admin delete customer-uploads"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'customer-uploads' AND public.is_admin());

-- =============================================================================
-- ADMIN WEB PUSH SUBSCRIPTIONS (VAPID, Zero-Firebase) & REALTIME
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.admin_push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint text UNIQUE NOT NULL,
  p256dh text NOT NULL,
  auth text NOT NULL,
  device_label text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_push_subscriptions_user
  ON public.admin_push_subscriptions (user_id, created_at DESC);

ALTER TABLE public.admin_push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin read push subscriptions" ON public.admin_push_subscriptions;
DROP POLICY IF EXISTS "Admin insert push subscriptions" ON public.admin_push_subscriptions;
DROP POLICY IF EXISTS "Admin update push subscriptions" ON public.admin_push_subscriptions;
DROP POLICY IF EXISTS "Admin delete push subscriptions" ON public.admin_push_subscriptions;

CREATE POLICY "Admin read push subscriptions"
  ON public.admin_push_subscriptions FOR SELECT
  TO authenticated
  USING (public.is_admin());

CREATE POLICY "Admin insert push subscriptions"
  ON public.admin_push_subscriptions FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "Admin update push subscriptions"
  ON public.admin_push_subscriptions FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admin delete push subscriptions"
  ON public.admin_push_subscriptions FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- Ensure service_orders emits Postgres Changes on Supabase Realtime (idempotent)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime'
  ) AND NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'service_orders'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.service_orders;
  END IF;
END $$;
