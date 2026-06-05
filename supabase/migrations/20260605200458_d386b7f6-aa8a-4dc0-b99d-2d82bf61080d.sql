-- 1. Strip rider role from every user — riders become normal customers
DELETE FROM public.user_roles WHERE role = 'rider'::app_role;

-- 2. Allow chefs to advance their own order_groups all the way to Delivered
--    (Pathao confirms drop-off; the old delivery_otp flow is no longer used).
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
    -- Chef can no longer touch legacy rider assignment / batching / offers
    IF NEW.rider_id IS DISTINCT FROM OLD.rider_id
       OR NEW.batch_id IS DISTINCT FROM OLD.batch_id
       OR NEW.offered_to IS DISTINCT FROM OLD.offered_to
       OR NEW.offer_round IS DISTINCT FROM OLD.offer_round
       OR NEW.offer_expires_at IS DISTINCT FROM OLD.offer_expires_at
       OR NEW.selected_rider_type IS DISTINCT FROM OLD.selected_rider_type
    THEN
      RAISE EXCEPTION 'Chefs cannot modify rider assignment, batch, or offer fields';
    END IF;
    -- Chef IS now allowed to set picked_up_at / delivered_at and to advance
    -- straight to Delivered (Pathao replaces our in-house OTP flow).
    RETURN NEW;
  END IF;

  -- Non-chef, non-admin (e.g. riders) still cannot self-deliver without RPC
  IF NEW.status = 'Delivered'::order_status
     AND OLD.status IS DISTINCT FROM 'Delivered'::order_status THEN
    RAISE EXCEPTION 'Use complete_delivery() to mark order delivered';
  END IF;

  RETURN NEW;
END; $function$;