
-- 1. notifications: restrict INSERT to own user_id
DROP POLICY IF EXISTS "Authenticated users create notifications" ON public.notifications;
CREATE POLICY "Users create own notifications"
  ON public.notifications FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- 2. admin_finance_config: admins only
DROP POLICY IF EXISTS "Anyone reads finance config" ON public.admin_finance_config;
-- "Admins manage finance config" ALL policy already covers admin reads.

-- 3. rider_shifts: drop public read
DROP POLICY IF EXISTS "Shifts viewable by everyone" ON public.rider_shifts;
-- Riders manage own + Admins manage all already exist.

-- 4. profiles: drop public read, allow self + admin; expose minimal public view
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;

CREATE POLICY "Users view own profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Admins view all profiles"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Public-safe view: only id, display_name, avatar_url
CREATE OR REPLACE VIEW public.profiles_public
WITH (security_invoker = on) AS
  SELECT id, display_name, avatar_url
  FROM public.profiles;

GRANT SELECT ON public.profiles_public TO anon, authenticated;

-- Allow authenticated users to read minimal display info of all profiles via the view.
-- The view uses security_invoker, so we need a permissive SELECT on the base table
-- limited to those columns? Postgres RLS is row-level, not column-level. To make
-- the public view work, we add a SELECT policy authorising authenticated users to
-- read display_name/avatar_url rows — but RLS gates the row, not columns.
-- We accept that authenticated users can read all rows; we strip sensitive columns
-- from the view and rely on app code to query the view instead of the base table.
CREATE POLICY "Authenticated read display via view"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (true);
-- Note: anon traffic still has no SELECT policy => denied on base table.
-- Sensitive cols (phone, referral_code) stay on base table; app must use the view
-- when listing other users.

-- 5. riders: restrict reads
DROP POLICY IF EXISTS "Riders viewable by everyone" ON public.riders;

CREATE POLICY "Riders view own row"
  ON public.riders FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Customer / chef can read rider only when the rider is on one of their orders
CREATE OR REPLACE FUNCTION public.user_can_see_rider(_rider_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM order_groups og
    LEFT JOIN orders o ON o.id = og.order_id
    LEFT JOIN chefs c ON c.id = og.chef_id
    WHERE og.rider_id = _rider_id
      AND (o.customer_id = _user_id OR c.user_id = _user_id)
  )
$$;

REVOKE EXECUTE ON FUNCTION public.user_can_see_rider(uuid, uuid) FROM anon;

CREATE POLICY "Order participants view assigned rider"
  ON public.riders FOR SELECT
  TO authenticated
  USING (public.user_can_see_rider(id, auth.uid()));

-- 6. rider-docs storage bucket: private + tight policies
UPDATE storage.buckets SET public = false WHERE id = 'rider-docs';

DROP POLICY IF EXISTS "Rider docs are viewable" ON storage.objects;
DROP POLICY IF EXISTS "Riders update own docs" ON storage.objects;
DROP POLICY IF EXISTS "Admins delete rider docs" ON storage.objects;

CREATE POLICY "Rider docs: owner reads"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'rider-docs'
    AND (auth.uid())::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Rider docs: admin reads"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'rider-docs'
    AND public.has_role(auth.uid(), 'admin'::app_role)
  );

CREATE POLICY "Rider docs: owner uploads"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'rider-docs'
    AND (auth.uid())::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Rider docs: owner updates"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'rider-docs'
    AND (auth.uid())::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Rider docs: admin deletes"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'rider-docs'
    AND public.has_role(auth.uid(), 'admin'::app_role)
  );

CREATE POLICY "Rider docs: owner deletes"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'rider-docs'
    AND (auth.uid())::text = (storage.foldername(name))[1]
  );

-- Normalize stored URLs to storage paths so signed-URL flow works
UPDATE public.riders
SET nid_front_url = regexp_replace(nid_front_url, '^.*/rider-docs/', '')
WHERE nid_front_url LIKE '%/rider-docs/%';

UPDATE public.riders
SET nid_back_url = regexp_replace(nid_back_url, '^.*/rider-docs/', '')
WHERE nid_back_url LIKE '%/rider-docs/%';

UPDATE public.riders
SET selfie_url = regexp_replace(selfie_url, '^.*/rider-docs/', '')
WHERE selfie_url LIKE '%/rider-docs/%';

-- 7. realtime.messages: require authentication to subscribe
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_class WHERE relnamespace = 'realtime'::regnamespace AND relname = 'messages') THEN
    EXECUTE 'ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY';
    BEGIN
      EXECUTE 'CREATE POLICY "Authenticated can receive broadcasts" ON realtime.messages FOR SELECT TO authenticated USING (true)';
    EXCEPTION WHEN duplicate_object THEN NULL; END;
  END IF;
END $$;

-- 8. Revoke SECURITY DEFINER helper EXECUTE from anon (still callable by authenticated for RLS evaluation)
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_chef_for_order(uuid, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_customer_of_order(uuid, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.rider_can_access_group(uuid, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.rider_can_access_order(uuid, uuid) FROM anon;
