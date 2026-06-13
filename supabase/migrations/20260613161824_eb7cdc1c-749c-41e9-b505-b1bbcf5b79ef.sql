
-- 1. Replace permissive SELECT policy on order_groups for riders with a strict one (assigned only)
DROP POLICY IF EXISTS "Riders see assignable or own jobs" ON public.order_groups;

CREATE POLICY "Riders see only their assigned jobs"
ON public.order_groups
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'rider'::app_role)
  AND EXISTS (
    SELECT 1 FROM public.riders r
    WHERE r.id = order_groups.rider_id
      AND r.user_id = auth.uid()
  )
);

-- Keep the existing rider UPDATE policy (claim flow needs rider_can_access_group permissive).
-- The trigger restrict_order_group_updates still constrains what columns can change.

-- 2. Replace permissive SELECT policy on orders for riders with a strict one (assigned only)
DROP POLICY IF EXISTS "Riders see orders for assignable or own jobs" ON public.orders;

CREATE POLICY "Riders see only orders for their assigned jobs"
ON public.orders
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'rider'::app_role)
  AND EXISTS (
    SELECT 1 FROM public.order_groups og
    JOIN public.riders r ON r.id = og.rider_id
    WHERE og.order_id = orders.id
      AND r.user_id = auth.uid()
  )
);

-- 3. Secure RPC: returns ONLY safe columns for riders to browse offered jobs.
-- Excludes: delivery_otp, customer phone, customer_name, street/house/landmark,
-- bkash_sender_number, bkash_trx_id.
CREATE OR REPLACE FUNCTION public.rider_available_jobs(_rider_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller uuid;
  v_online boolean;
  v_result jsonb;
BEGIN
  -- Authorize: caller must own this rider row
  SELECT user_id, is_online INTO v_caller, v_online
  FROM public.riders WHERE id = _rider_id;

  IF v_caller IS NULL OR v_caller <> auth.uid() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF NOT COALESCE(v_online, false) THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT COALESCE(jsonb_agg(row), '[]'::jsonb) INTO v_result
  FROM (
    SELECT jsonb_build_object(
      'id', og.id,
      'chef_id', og.chef_id,
      'order_id', og.order_id,
      'status', og.status,
      'offer_round', og.offer_round,
      'offered_to', og.offered_to,
      'updated_at', og.updated_at,
      'created_at', og.created_at,
      'subtotal', og.subtotal,
      'rider_id', NULL,
      'rider_earning', og.rider_earning,
      'chef_earning', og.chef_earning,
      'picked_up_at', og.picked_up_at,
      'delivered_at', og.delivered_at,
      'batch_id', og.batch_id,
      'offer_expires_at', og.offer_expires_at,
      'selected_rider_type', og.selected_rider_type,
      'delivery_otp', NULL,
      'chef', jsonb_build_object(
        'name', c.name,
        'area', c.area,
        'bkash_number', NULL,
        'user_id', c.user_id,
        'lat', c.lat,
        'lng', c.lng
      ),
      'order', jsonb_build_object(
        'id', o.id,
        'customer_name', NULL,
        'phone', NULL,
        'location', o.location,
        'address_area', o.address_area,
        'address_road', NULL,
        'address_house', NULL,
        'address_landmark', NULL,
        'address_lat', o.address_lat,
        'address_lng', o.address_lng,
        'delivery_fee', o.delivery_fee,
        'delivery_method', o.delivery_method,
        'total', o.total
      ),
      'order_items', COALESCE((
        SELECT jsonb_agg(jsonb_build_object('id', oi.id, 'qty', oi.qty, 'dish_name', oi.dish_name))
        FROM public.order_items oi WHERE oi.group_id = og.id
      ), '[]'::jsonb)
    ) AS row
    FROM public.order_groups og
    JOIN public.orders o ON o.id = og.order_id
    JOIN public.chefs c ON c.id = og.chef_id
    WHERE og.rider_id IS NULL
      AND og.status = 'Cooking'::order_status
      AND og.offer_round > 0
      AND (og.offered_to = '{}'::uuid[] OR _rider_id = ANY(og.offered_to))
    ORDER BY og.updated_at ASC
  ) sub;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.rider_available_jobs(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.rider_available_jobs(uuid) TO authenticated;
