-- order_groups: revoke UPDATE on sensitive columns from authenticated role.
-- Admin/server operations use the service_role client (supabaseAdmin) and are unaffected.
REVOKE UPDATE (
  chef_earning,
  rider_earning,
  delivery_otp,
  subtotal,
  order_id,
  chef_id,
  offered_to,
  offer_round,
  offer_expires_at,
  batch_id,
  selected_rider_type,
  cancelled_by,
  cancellation_reason
) ON public.order_groups FROM authenticated;

-- orders: add restrictive RLS so non-admin roles can never UPDATE through the Data API,
-- regardless of any permissive policy that might be added later.
DROP POLICY IF EXISTS "Only admins can update orders" ON public.orders;
CREATE POLICY "Only admins can update orders"
  ON public.orders
  AS RESTRICTIVE
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));
