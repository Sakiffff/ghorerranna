
-- 1) Extend chef self-update restriction with reward/referral/founding columns
CREATE OR REPLACE FUNCTION public.restrict_chef_self_updates()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF has_role(auth.uid(), 'admin'::app_role) THEN RETURN NEW; END IF;
  IF NEW.user_id = auth.uid() THEN
    IF NEW.verified IS DISTINCT FROM OLD.verified
       OR NEW.rating IS DISTINCT FROM OLD.rating
       OR NEW.rating_count IS DISTINCT FROM OLD.rating_count
       OR NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.disabled IS DISTINCT FROM OLD.disabled
       OR NEW.founding_rank IS DISTINCT FROM OLD.founding_rank
       OR NEW.founding_unlocked IS DISTINCT FROM OLD.founding_unlocked
       OR NEW.founding_unlocked_at IS DISTINCT FROM OLD.founding_unlocked_at
       OR NEW.founding_share_code IS DISTINCT FROM OLD.founding_share_code
       OR NEW.founding_shared_at IS DISTINCT FROM OLD.founding_shared_at
       OR NEW.valid_referral_count IS DISTINCT FROM OLD.valid_referral_count
       OR NEW.reward_status IS DISTINCT FROM OLD.reward_status
       OR NEW.reward_marked_at IS DISTINCT FROM OLD.reward_marked_at
       OR NEW.reward_marked_by IS DISTINCT FROM OLD.reward_marked_by
       OR NEW.referred_by IS DISTINCT FROM OLD.referred_by
       OR NEW.referral_code IS DISTINCT FROM OLD.referral_code
       OR NEW.referral_code_used IS DISTINCT FROM OLD.referral_code_used
    THEN
      RAISE EXCEPTION 'Chefs cannot modify verification, rating, reward, referral, or founding fields directly';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_restrict_chef_self_updates ON public.chefs;
CREATE TRIGGER trg_restrict_chef_self_updates
BEFORE UPDATE ON public.chefs
FOR EACH ROW EXECUTE FUNCTION public.restrict_chef_self_updates();

-- 2) Block customers from setting financial / payment-status fields on order INSERT
CREATE OR REPLACE FUNCTION public.restrict_customer_order_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF has_role(auth.uid(), 'admin'::app_role) THEN RETURN NEW; END IF;
  IF auth.uid() IS NOT NULL AND NEW.customer_id = auth.uid() THEN
    IF COALESCE(NEW.payment_status, 'pending') <> 'pending'
       OR NEW.payment_verified_at IS NOT NULL
       OR NEW.payment_verified_by IS NOT NULL
       OR COALESCE(NEW.surge_multiplier, 1) <> 1
       OR COALESCE(NEW.weather_fee, 0) <> 0
    THEN
      RAISE EXCEPTION 'Customers cannot set payment_status, payment verification, surge_multiplier, or weather_fee on insert';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_restrict_customer_order_insert ON public.orders;
CREATE TRIGGER trg_restrict_customer_order_insert
BEFORE INSERT ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.restrict_customer_order_insert();

-- 3) Block riders from writing protected columns on order_groups
CREATE OR REPLACE FUNCTION public.restrict_rider_order_group_updates()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  bypass text;
  is_rider_self boolean;
  is_chef_owner boolean;
BEGIN
  bypass := current_setting('app.bypass_og_trigger', true);
  IF bypass = 'on' THEN RETURN NEW; END IF;
  IF has_role(auth.uid(), 'admin'::app_role) THEN RETURN NEW; END IF;

  SELECT EXISTS (SELECT 1 FROM public.chefs c WHERE c.id = OLD.chef_id AND c.user_id = auth.uid())
    INTO is_chef_owner;
  IF is_chef_owner THEN RETURN NEW; END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.riders r
    WHERE r.user_id = auth.uid()
      AND (r.id = OLD.rider_id OR r.id = NEW.rider_id OR r.id = ANY(COALESCE(OLD.offered_to, '{}'::uuid[])))
  ) INTO is_rider_self;

  IF is_rider_self THEN
    IF NEW.rider_earning IS DISTINCT FROM OLD.rider_earning
       OR NEW.chef_earning IS DISTINCT FROM OLD.chef_earning
       OR NEW.subtotal IS DISTINCT FROM OLD.subtotal
       OR NEW.offered_to IS DISTINCT FROM OLD.offered_to
       OR NEW.offer_round IS DISTINCT FROM OLD.offer_round
       OR NEW.offer_expires_at IS DISTINCT FROM OLD.offer_expires_at
       OR NEW.batch_id IS DISTINCT FROM OLD.batch_id
       OR NEW.selected_rider_type IS DISTINCT FROM OLD.selected_rider_type
       OR NEW.cancelled_by IS DISTINCT FROM OLD.cancelled_by
       OR NEW.cancellation_reason IS DISTINCT FROM OLD.cancellation_reason
       OR NEW.order_id IS DISTINCT FROM OLD.order_id
       OR NEW.chef_id IS DISTINCT FROM OLD.chef_id
    THEN
      RAISE EXCEPTION 'Riders cannot modify earnings, offer routing, batch, courier, or cancellation fields directly';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_restrict_rider_order_group_updates ON public.order_groups;
CREATE TRIGGER trg_restrict_rider_order_group_updates
BEFORE UPDATE ON public.order_groups
FOR EACH ROW EXECUTE FUNCTION public.restrict_rider_order_group_updates();
