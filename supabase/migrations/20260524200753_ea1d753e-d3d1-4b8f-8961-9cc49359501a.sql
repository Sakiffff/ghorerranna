
-- 1) Restrict customer UPDATE on orders to safe payment-submission columns only
CREATE OR REPLACE FUNCTION public.restrict_customer_order_updates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Admins bypass entirely
  IF has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;

  -- Only the owning customer reaches this branch via RLS
  IF NEW.customer_id = auth.uid() THEN
    -- These columns are immutable from the customer side
    IF NEW.payment_status      IS DISTINCT FROM OLD.payment_status
       OR NEW.payment_verified_at IS DISTINCT FROM OLD.payment_verified_at
       OR NEW.payment_verified_by IS DISTINCT FROM OLD.payment_verified_by
       OR NEW.discount         IS DISTINCT FROM OLD.discount
       OR NEW.total            IS DISTINCT FROM OLD.total
       OR NEW.delivery_fee     IS DISTINCT FROM OLD.delivery_fee
       OR NEW.platform_fee     IS DISTINCT FROM OLD.platform_fee
       OR NEW.surge_multiplier IS DISTINCT FROM OLD.surge_multiplier
       OR NEW.weather_fee      IS DISTINCT FROM OLD.weather_fee
       OR NEW.customer_id      IS DISTINCT FROM OLD.customer_id
       OR NEW.promo_code       IS DISTINCT FROM OLD.promo_code
       OR NEW.trx_id           IS DISTINCT FROM OLD.trx_id
       OR NEW.delivery_method  IS DISTINCT FROM OLD.delivery_method
       OR NEW.expected_distance_km IS DISTINCT FROM OLD.expected_distance_km
       OR NEW.expected_duration_min IS DISTINCT FROM OLD.expected_duration_min
       OR NEW.address_area  IS DISTINCT FROM OLD.address_area
       OR NEW.address_road  IS DISTINCT FROM OLD.address_road
       OR NEW.address_house IS DISTINCT FROM OLD.address_house
       OR NEW.address_landmark IS DISTINCT FROM OLD.address_landmark
       OR NEW.address_lat   IS DISTINCT FROM OLD.address_lat
       OR NEW.address_lng   IS DISTINCT FROM OLD.address_lng
       OR NEW.customer_name IS DISTINCT FROM OLD.customer_name
       OR NEW.location      IS DISTINCT FROM OLD.location
    THEN
      RAISE EXCEPTION 'Only payment submission fields (bkash_sender_number, bkash_trx_id, payment_submitted_at, phone) can be updated by customers';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_restrict_customer_order_updates ON public.orders;
CREATE TRIGGER trg_restrict_customer_order_updates
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.restrict_customer_order_updates();

-- 2) Owner DELETE policies for chef-photos and dish-photos storage buckets
DROP POLICY IF EXISTS "Chefs delete own chef photos" ON storage.objects;
CREATE POLICY "Chefs delete own chef photos"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'chef-photos'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

DROP POLICY IF EXISTS "Chefs delete own dish photos" ON storage.objects;
CREATE POLICY "Chefs delete own dish photos"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'dish-photos'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- 3) Remove overly broad Realtime broadcast/presence SELECT policies.
-- This app uses postgres_changes only, which is gated by the underlying
-- table RLS, not by realtime.messages policies.
DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'realtime' AND tablename = 'messages' AND cmd = 'SELECT'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON realtime.messages', pol.policyname);
  END LOOP;
END $$;
