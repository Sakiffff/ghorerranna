
-- Drop strict folder-match INSERT/UPDATE policies for chef-photos and dish-photos
DROP POLICY IF EXISTS "Authenticated users upload own chef photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users upload own dish photos" ON storage.objects;
DROP POLICY IF EXISTS "Users update own chef photos" ON storage.objects;
DROP POLICY IF EXISTS "Users update own dish photos" ON storage.objects;

-- Permissive INSERT: any authenticated user can upload to either public bucket
CREATE POLICY "Authenticated can upload chef photos"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'chef-photos');

CREATE POLICY "Authenticated can upload dish photos"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'dish-photos');

-- Permissive UPDATE (needed for upsert): any authenticated user can replace
CREATE POLICY "Authenticated can update chef photos"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'chef-photos')
  WITH CHECK (bucket_id = 'chef-photos');

CREATE POLICY "Authenticated can update dish photos"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'dish-photos')
  WITH CHECK (bucket_id = 'dish-photos');
