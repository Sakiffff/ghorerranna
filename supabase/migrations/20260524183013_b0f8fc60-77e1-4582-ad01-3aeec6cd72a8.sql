
-- 1. Remove self-assign chef role (privilege escalation)
DROP POLICY IF EXISTS "Users can insert own chef role" ON public.user_roles;

-- 2. Make chef-photos and dish-photos truly public (drop auth requirement on SELECT)
DROP POLICY IF EXISTS "Authenticated can view chef photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated can view dish photos" ON storage.objects;

CREATE POLICY "Public can view chef photos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'chef-photos');

CREATE POLICY "Public can view dish photos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'dish-photos');

-- 3. Restrict rider_reviews SELECT to authenticated users (hide customer_id from anon enumeration)
DROP POLICY IF EXISTS "Rider reviews viewable by everyone" ON public.rider_reviews;

CREATE POLICY "Rider reviews viewable by authenticated"
  ON public.rider_reviews FOR SELECT
  TO authenticated
  USING (true);
