
-- Tighten chef-photos and dish-photos storage write policies to require folder ownership

DROP POLICY IF EXISTS "Authenticated can upload chef photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated can upload dish photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated can update chef photos" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated can update dish photos" ON storage.objects;

CREATE POLICY "Chefs upload own chef photos"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'chef-photos'
  AND (auth.uid())::text = (storage.foldername(name))[1]
);

CREATE POLICY "Chefs upload own dish photos"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'dish-photos'
  AND (auth.uid())::text = (storage.foldername(name))[1]
);

CREATE POLICY "Chefs update own chef photos"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'chef-photos'
  AND (auth.uid())::text = (storage.foldername(name))[1]
)
WITH CHECK (
  bucket_id = 'chef-photos'
  AND (auth.uid())::text = (storage.foldername(name))[1]
);

CREATE POLICY "Chefs update own dish photos"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'dish-photos'
  AND (auth.uid())::text = (storage.foldername(name))[1]
)
WITH CHECK (
  bucket_id = 'dish-photos'
  AND (auth.uid())::text = (storage.foldername(name))[1]
);

-- Tighten realtime topic subscription policy:
-- 1. Remove the open public:% clause
-- 2. Allow customers to subscribe to their own order_group:<id> topic
DROP POLICY IF EXISTS "Authenticated users can subscribe to allowed topics" ON realtime.messages;

CREATE POLICY "Authenticated users can subscribe to allowed topics"
ON realtime.messages FOR SELECT TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role)
  OR (
    realtime.topic() LIKE 'user:%'
    AND split_part(realtime.topic(), ':', 2) = (auth.uid())::text
  )
  OR (
    realtime.topic() LIKE 'order:%'
    AND (
      is_customer_of_order((split_part(realtime.topic(), ':', 2))::uuid, auth.uid())
      OR is_chef_for_order((split_part(realtime.topic(), ':', 2))::uuid, auth.uid())
      OR rider_can_access_order((split_part(realtime.topic(), ':', 2))::uuid, auth.uid())
    )
  )
  OR (
    realtime.topic() LIKE 'order_group:%'
    AND (
      rider_can_access_group((split_part(realtime.topic(), ':', 2))::uuid, auth.uid())
      OR EXISTS (
        SELECT 1
        FROM order_groups og
        JOIN chefs c ON c.id = og.chef_id
        WHERE og.id = (split_part(realtime.topic(), ':', 2))::uuid
          AND c.user_id = auth.uid()
      )
      OR EXISTS (
        SELECT 1
        FROM order_groups og
        WHERE og.id = (split_part(realtime.topic(), ':', 2))::uuid
          AND is_customer_of_order(og.order_id, auth.uid())
      )
    )
  )
  OR (
    realtime.topic() LIKE 'rider:%'
    AND EXISTS (
      SELECT 1 FROM riders r
      WHERE r.id = (split_part(realtime.topic(), ':', 2))::uuid
        AND r.user_id = auth.uid()
    )
  )
  OR (
    realtime.topic() LIKE 'chef:%'
    AND EXISTS (
      SELECT 1 FROM chefs c
      WHERE c.id = (split_part(realtime.topic(), ':', 2))::uuid
        AND c.user_id = auth.uid()
    )
  )
);
