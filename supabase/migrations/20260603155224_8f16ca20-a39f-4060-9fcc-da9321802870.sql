-- Add RLS policies on realtime.messages to scope channel subscriptions by user
-- Topics follow patterns like:
--   order:<order_id>        - customer + chef + rider
--   order_group:<group_id>  - chef + rider
--   user:<user_id>          - that user only (notifications)
--   rider:<rider_id>        - rider owner + admin
--   chef:<chef_id>          - chef owner + admin

ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can subscribe to allowed topics" ON realtime.messages;

CREATE POLICY "Authenticated users can subscribe to allowed topics"
ON realtime.messages
FOR SELECT
TO authenticated
USING (
  -- Admins can see all
  public.has_role(auth.uid(), 'admin'::public.app_role)
  OR
  -- user:<uid> topic - only that user
  (
    realtime.topic() LIKE 'user:%'
    AND split_part(realtime.topic(), ':', 2) = auth.uid()::text
  )
  OR
  -- order:<order_id> - customer or chef or rider
  (
    realtime.topic() LIKE 'order:%'
    AND (
      public.is_customer_of_order(split_part(realtime.topic(), ':', 2)::uuid, auth.uid())
      OR public.is_chef_for_order(split_part(realtime.topic(), ':', 2)::uuid, auth.uid())
      OR public.rider_can_access_order(split_part(realtime.topic(), ':', 2)::uuid, auth.uid())
    )
  )
  OR
  -- order_group:<group_id> - chef owner or rider
  (
    realtime.topic() LIKE 'order_group:%'
    AND (
      public.rider_can_access_group(split_part(realtime.topic(), ':', 2)::uuid, auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.order_groups og
        JOIN public.chefs c ON c.id = og.chef_id
        WHERE og.id = split_part(realtime.topic(), ':', 2)::uuid
          AND c.user_id = auth.uid()
      )
    )
  )
  OR
  -- rider:<rider_id> - rider owner
  (
    realtime.topic() LIKE 'rider:%'
    AND EXISTS (
      SELECT 1 FROM public.riders r
      WHERE r.id = split_part(realtime.topic(), ':', 2)::uuid
        AND r.user_id = auth.uid()
    )
  )
  OR
  -- chef:<chef_id> - chef owner
  (
    realtime.topic() LIKE 'chef:%'
    AND EXISTS (
      SELECT 1 FROM public.chefs c
      WHERE c.id = split_part(realtime.topic(), ':', 2)::uuid
        AND c.user_id = auth.uid()
    )
  )
  OR
  -- broadcast:public:* - public broadcast topics (e.g. live order ticker for riders)
  realtime.topic() LIKE 'public:%'
);