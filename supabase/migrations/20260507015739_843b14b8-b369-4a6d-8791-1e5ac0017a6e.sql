CREATE POLICY "Riders see orders for assignable or own jobs"
ON public.orders FOR SELECT TO authenticated
USING (
  has_role(auth.uid(), 'rider'::app_role) AND EXISTS (
    SELECT 1 FROM public.order_groups og
    WHERE og.order_id = orders.id
      AND (
        og.rider_id IN (SELECT id FROM public.riders WHERE user_id = auth.uid())
        OR (
          og.rider_id IS NULL
          AND og.status = 'Cooking'::order_status
          AND (
            og.offered_to = '{}'::uuid[]
            OR EXISTS (
              SELECT 1 FROM public.riders r
              WHERE r.user_id = auth.uid() AND r.id = ANY(og.offered_to)
            )
          )
        )
      )
  )
);