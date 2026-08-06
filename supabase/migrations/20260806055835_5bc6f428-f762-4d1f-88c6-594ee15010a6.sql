-- Harden riders: scope every policy to authenticated only (anon can never match auth.uid()).
DROP POLICY IF EXISTS "Riders view own row" ON public.riders;
DROP POLICY IF EXISTS "Riders update own profile" ON public.riders;
DROP POLICY IF EXISTS "Users create own rider profile" ON public.riders;
DROP POLICY IF EXISTS "Admins manage any rider" ON public.riders;

CREATE POLICY "Riders view own row"
  ON public.riders FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Riders update own profile"
  ON public.riders FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users create own rider profile"
  ON public.riders FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins manage any rider"
  ON public.riders FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

REVOKE ALL ON public.riders FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.riders TO authenticated;
GRANT ALL ON public.riders TO service_role;

-- Harden chef_catering_config public read: anonymous/storefront browsing only needs enabled rows.
DROP POLICY IF EXISTS "Public can view enabled catering configs" ON public.chef_catering_config;
CREATE POLICY "Public can view enabled catering configs"
  ON public.chef_catering_config FOR SELECT
  TO anon, authenticated
  USING (
    enabled = true
    OR public.owns_chef(chef_id, auth.uid())
    OR public.has_role(auth.uid(), 'admin'::app_role)
  );