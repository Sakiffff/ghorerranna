DROP POLICY IF EXISTS "Anyone can log discover events" ON public.discover_events;

CREATE POLICY "Log discover events with validated payload"
ON public.discover_events
FOR INSERT
TO anon, authenticated
WITH CHECK (
  event IN ('profile_view','request_click','request_submitted','request_confirmed','request_cancelled','order_completed')
  AND (user_id IS NULL OR user_id = auth.uid())
  AND (chef_id IS NOT NULL OR dish_id IS NOT NULL)
);