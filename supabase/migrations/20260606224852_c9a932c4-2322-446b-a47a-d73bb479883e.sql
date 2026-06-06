
CREATE OR REPLACE FUNCTION public.enforce_customer_order_update_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;

  IF auth.uid() IS NOT NULL AND auth.uid() = OLD.customer_id THEN
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.customer_id IS DISTINCT FROM OLD.customer_id
       OR NEW.payment_status IS DISTINCT FROM OLD.payment_status
       OR NEW.payment_verified_at IS DISTINCT FROM OLD.payment_verified_at
       OR NEW.payment_verified_by IS DISTINCT FROM OLD.payment_verified_by
       OR NEW.total IS DISTINCT FROM OLD.total
       OR NEW.delivery_fee IS DISTINCT FROM OLD.delivery_fee
       OR NEW.platform_fee IS DISTINCT FROM OLD.platform_fee
       OR NEW.discount IS DISTINCT FROM OLD.discount
       OR NEW.surge_multiplier IS DISTINCT FROM OLD.surge_multiplier
       OR NEW.weather_fee IS DISTINCT FROM OLD.weather_fee
       OR NEW.promo_code IS DISTINCT FROM OLD.promo_code
       OR NEW.trx_id IS DISTINCT FROM OLD.trx_id
       OR NEW.delivery_method IS DISTINCT FROM OLD.delivery_method
       OR NEW.delivery_mode IS DISTINCT FROM OLD.delivery_mode
       OR NEW.created_at IS DISTINCT FROM OLD.created_at
    THEN
      RAISE EXCEPTION 'Customers may only update payment-submission fields on their orders';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_customer_order_update_columns ON public.orders;
CREATE TRIGGER trg_enforce_customer_order_update_columns
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.enforce_customer_order_update_columns();

DROP POLICY IF EXISTS "Order participants view assigned rider" ON public.riders;

CREATE OR REPLACE VIEW public.assigned_rider_public
WITH (security_invoker = false, security_barrier = true)
AS
SELECT
  r.id,
  r.user_id,
  r.name,
  r.phone,
  r.photo_url,
  r.vehicle,
  r.bike_type,
  r.zone,
  r.tier,
  r.rating,
  r.deliveries_done,
  r.is_online,
  r.current_lat,
  r.current_lng
FROM public.riders r
WHERE public.user_can_see_rider(
  (SELECT o.id FROM public.orders o
    JOIN public.order_groups g ON g.order_id = o.id
   WHERE g.rider_id = r.id
     AND (o.customer_id = auth.uid() OR public.is_chef_for_order(o.id, auth.uid()))
   LIMIT 1),
  auth.uid()
);

GRANT SELECT ON public.assigned_rider_public TO authenticated;
