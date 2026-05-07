
-- Helper: is this group assignable to or owned by the current rider user?
CREATE OR REPLACE FUNCTION public.rider_can_access_group(_group_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM order_groups og
    LEFT JOIN riders r_owner ON r_owner.id = og.rider_id
    WHERE og.id = _group_id
      AND (
        r_owner.user_id = _user_id
        OR (
          og.rider_id IS NULL
          AND og.status = 'Cooking'::order_status
          AND (
            og.offered_to = '{}'::uuid[]
            OR EXISTS (
              SELECT 1 FROM riders r2
              WHERE r2.user_id = _user_id AND r2.id = ANY(og.offered_to)
            )
          )
        )
      )
  )
$$;

GRANT EXECUTE ON FUNCTION public.rider_can_access_group(uuid, uuid) TO authenticated, anon;

-- Helper: does this order have any group accessible by the current rider?
CREATE OR REPLACE FUNCTION public.rider_can_access_order(_order_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM order_groups og
    LEFT JOIN riders r_owner ON r_owner.id = og.rider_id
    WHERE og.order_id = _order_id
      AND (
        r_owner.user_id = _user_id
        OR (
          og.rider_id IS NULL
          AND og.status = 'Cooking'::order_status
          AND (
            og.offered_to = '{}'::uuid[]
            OR EXISTS (
              SELECT 1 FROM riders r2
              WHERE r2.user_id = _user_id AND r2.id = ANY(og.offered_to)
            )
          )
        )
      )
  )
$$;

GRANT EXECUTE ON FUNCTION public.rider_can_access_order(uuid, uuid) TO authenticated, anon;

-- Replace heavy rider policies with simple helper calls
DROP POLICY IF EXISTS "Riders see assignable or own jobs" ON public.order_groups;
DROP POLICY IF EXISTS "Riders update own assigned or claim free" ON public.order_groups;
DROP POLICY IF EXISTS "Riders see orders for assignable or own jobs" ON public.orders;

CREATE POLICY "Riders see assignable or own jobs"
ON public.order_groups FOR SELECT TO authenticated
USING (
  has_role(auth.uid(), 'rider'::app_role)
  AND rider_can_access_group(id, auth.uid())
);

CREATE POLICY "Riders update own assigned or claim free"
ON public.order_groups FOR UPDATE TO authenticated
USING (
  has_role(auth.uid(), 'rider'::app_role)
  AND rider_can_access_group(id, auth.uid())
);

CREATE POLICY "Riders see orders for assignable or own jobs"
ON public.orders FOR SELECT TO authenticated
USING (
  has_role(auth.uid(), 'rider'::app_role)
  AND rider_can_access_order(id, auth.uid())
);
