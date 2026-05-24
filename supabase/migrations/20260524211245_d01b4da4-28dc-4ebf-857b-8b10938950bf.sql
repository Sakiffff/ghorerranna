
CREATE OR REPLACE FUNCTION public.restrict_chef_self_updates()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF has_role(auth.uid(), 'admin'::app_role) THEN RETURN NEW; END IF;
  IF NEW.user_id = auth.uid() THEN
    IF NEW.verified IS DISTINCT FROM OLD.verified
       OR NEW.rating IS DISTINCT FROM OLD.rating
       OR NEW.rating_count IS DISTINCT FROM OLD.rating_count
       OR NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.disabled IS DISTINCT FROM OLD.disabled
    THEN
      RAISE EXCEPTION 'Chefs cannot modify verified, rating, rating_count, user_id, or disabled fields';
    END IF;
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS trg_restrict_chef_self_updates ON public.chefs;
CREATE TRIGGER trg_restrict_chef_self_updates
BEFORE UPDATE ON public.chefs
FOR EACH ROW EXECUTE FUNCTION public.restrict_chef_self_updates();

CREATE OR REPLACE FUNCTION public.restrict_rider_self_updates()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF has_role(auth.uid(), 'admin'::app_role) THEN RETURN NEW; END IF;
  IF NEW.user_id = auth.uid() THEN
    IF NEW.verified IS DISTINCT FROM OLD.verified
       OR NEW.verified_at IS DISTINCT FROM OLD.verified_at
       OR NEW.tier IS DISTINCT FROM OLD.tier
       OR NEW.deliveries_done IS DISTINCT FROM OLD.deliveries_done
       OR NEW.gear_fund_collected IS DISTINCT FROM OLD.gear_fund_collected
       OR NEW.gear_unlocked IS DISTINCT FROM OLD.gear_unlocked
       OR NEW.rating IS DISTINCT FROM OLD.rating
       OR NEW.user_id IS DISTINCT FROM OLD.user_id
    THEN
      RAISE EXCEPTION 'Riders cannot modify verification, tier, deliveries_done, gear, rating, or user_id fields';
    END IF;
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS trg_restrict_rider_self_updates ON public.riders;
CREATE TRIGGER trg_restrict_rider_self_updates
BEFORE UPDATE ON public.riders
FOR EACH ROW EXECUTE FUNCTION public.restrict_rider_self_updates();

CREATE OR REPLACE FUNCTION public.restrict_order_group_updates()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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
       OR NEW.picked_up_at IS DISTINCT FROM OLD.picked_up_at
       OR NEW.delivered_at IS DISTINCT FROM OLD.delivered_at
       OR NEW.selected_rider_type IS DISTINCT FROM OLD.selected_rider_type
    THEN
      RAISE EXCEPTION 'Chefs cannot modify rider assignment, batch, or delivery lifecycle fields';
    END IF;
  END IF;

  IF NEW.status = 'Delivered'::order_status
     AND OLD.status IS DISTINCT FROM 'Delivered'::order_status THEN
    RAISE EXCEPTION 'Use complete_delivery() to mark order delivered';
  END IF;

  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public.user_can_see_rider(_rider_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM order_groups og
    LEFT JOIN orders o ON o.id = og.order_id
    LEFT JOIN chefs c ON c.id = og.chef_id
    WHERE og.rider_id = _rider_id
      AND og.status IN ('Cooking'::order_status, 'On the way'::order_status)
      AND (o.customer_id = _user_id OR c.user_id = _user_id)
  )
$$;
