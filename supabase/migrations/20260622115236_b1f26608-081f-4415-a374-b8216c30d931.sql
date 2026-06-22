
-- 1) Strengthen restrict_customer_order_insert
CREATE OR REPLACE FUNCTION public.restrict_customer_order_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_platform_fee integer;
  v_promo_ok boolean;
BEGIN
  IF has_role(auth.uid(), 'admin'::app_role) THEN RETURN NEW; END IF;

  IF auth.uid() IS NOT NULL AND NEW.customer_id = auth.uid() THEN
    -- Payment/verification fields are always server-controlled.
    IF COALESCE(NEW.payment_status, 'pending') <> 'pending'
       OR NEW.payment_verified_at IS NOT NULL
       OR NEW.payment_verified_by IS NOT NULL
       OR COALESCE(NEW.surge_multiplier, 1) <> 1
       OR COALESCE(NEW.weather_fee, 0) <> 0
    THEN
      RAISE EXCEPTION 'Customers cannot set payment_status, payment verification, surge_multiplier, or weather_fee on insert';
    END IF;

    -- Total must be non-negative.
    IF COALESCE(NEW.total, 0) < 0 THEN
      RAISE EXCEPTION 'Order total cannot be negative';
    END IF;

    -- Platform fee must match the current admin-configured value (or 0 fallback).
    SELECT platform_fee INTO v_platform_fee
      FROM public.admin_finance_config
      ORDER BY updated_at DESC NULLS LAST
      LIMIT 1;
    v_platform_fee := COALESCE(v_platform_fee, 0);
    IF COALESCE(NEW.platform_fee, 0) <> v_platform_fee THEN
      RAISE EXCEPTION 'platform_fee must equal the configured value (%)', v_platform_fee;
    END IF;

    -- Discount must be 0, or backed by a matching unused promo owned by this customer.
    IF COALESCE(NEW.discount, 0) <> 0 THEN
      IF NEW.promo_code IS NULL OR btrim(NEW.promo_code) = '' THEN
        RAISE EXCEPTION 'discount requires a promo_code';
      END IF;
      SELECT EXISTS (
        SELECT 1
          FROM public.customer_promos cp
         WHERE cp.user_id = NEW.customer_id
           AND upper(cp.code) = upper(NEW.promo_code)
           AND cp.used_at IS NULL
      ) INTO v_promo_ok;
      IF NOT v_promo_ok THEN
        -- Fall back to a globally-active promo_codes entry.
        SELECT EXISTS (
          SELECT 1
            FROM public.promo_codes pc
           WHERE upper(pc.code) = upper(NEW.promo_code)
             AND pc.active = true
             AND (pc.expires_at IS NULL OR pc.expires_at > now())
             AND COALESCE(pc.amount, 0) >= COALESCE(NEW.discount, 0)
        ) INTO v_promo_ok;
      END IF;
      IF NOT v_promo_ok THEN
        RAISE EXCEPTION 'discount does not match a valid promo for this customer';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

-- 2) Tighten chef branch of restrict_order_group_updates: also lock down cancellation columns.
CREATE OR REPLACE FUNCTION public.restrict_order_group_updates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  bypass text;
  is_chef_owner boolean;
BEGIN
  bypass := current_setting('app.bypass_og_trigger', true);
  IF bypass = 'on' THEN RETURN NEW; END IF;
  IF has_role(auth.uid(), 'admin'::app_role) THEN RETURN NEW; END IF;

  IF NEW.delivery_otp IS DISTINCT FROM OLD.delivery_otp THEN
    RAISE EXCEPTION 'delivery_otp is immutable';
  END IF;
  IF NEW.chef_earning IS DISTINCT FROM OLD.chef_earning
     OR NEW.rider_earning IS DISTINCT FROM OLD.rider_earning
     OR NEW.subtotal IS DISTINCT FROM OLD.subtotal
     OR NEW.order_id IS DISTINCT FROM OLD.order_id
     OR NEW.chef_id IS DISTINCT FROM OLD.chef_id THEN
    RAISE EXCEPTION 'Protected column on order_groups cannot be modified';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.chefs c WHERE c.id = OLD.chef_id AND c.user_id = auth.uid()
  ) INTO is_chef_owner;

  IF is_chef_owner THEN
    IF NEW.rider_id IS DISTINCT FROM OLD.rider_id
       OR NEW.batch_id IS DISTINCT FROM OLD.batch_id
       OR NEW.offered_to IS DISTINCT FROM OLD.offered_to
       OR NEW.offer_round IS DISTINCT FROM OLD.offer_round
       OR NEW.offer_expires_at IS DISTINCT FROM OLD.offer_expires_at
       OR NEW.selected_rider_type IS DISTINCT FROM OLD.selected_rider_type
       OR NEW.cancelled_by IS DISTINCT FROM OLD.cancelled_by
       OR NEW.cancellation_reason IS DISTINCT FROM OLD.cancellation_reason
    THEN
      RAISE EXCEPTION 'Chefs cannot modify rider assignment, batch, offer, or cancellation attribution fields';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.status = 'Delivered'::order_status
     AND OLD.status IS DISTINCT FROM 'Delivered'::order_status THEN
    RAISE EXCEPTION 'Use complete_delivery() to mark order delivered';
  END IF;

  RETURN NEW;
END;
$function$;

-- 3) Republish riders to realtime with only non-sensitive columns.
ALTER PUBLICATION supabase_realtime DROP TABLE public.riders;
ALTER PUBLICATION supabase_realtime ADD TABLE public.riders (
  id, user_id, name, vehicle, photo_url, is_online,
  current_area, current_lat, current_lng, rating,
  deliveries_done, gear_fund_collected, gear_unlocked, tier,
  verified, verified_at, bike_type, zone, service_zones,
  created_at, updated_at
);
