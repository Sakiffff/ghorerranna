
-- 1) Trigger to restrict which columns chefs/riders can modify on order_groups
CREATE OR REPLACE FUNCTION public.restrict_order_group_updates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  bypass text;
BEGIN
  -- Allow internal RPCs (complete_delivery) to bypass
  bypass := current_setting('app.bypass_og_trigger', true);
  IF bypass = 'on' THEN
    RETURN NEW;
  END IF;

  -- Admins may do anything
  IF has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;

  -- Protect financial / identity columns from non-admin writes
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

  -- Status -> Delivered must go through complete_delivery() RPC (which sets bypass flag)
  IF NEW.status = 'Delivered'::order_status
     AND OLD.status IS DISTINCT FROM 'Delivered'::order_status THEN
    RAISE EXCEPTION 'Use complete_delivery() to mark order delivered';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_restrict_order_group_updates ON public.order_groups;
CREATE TRIGGER trg_restrict_order_group_updates
BEFORE UPDATE ON public.order_groups
FOR EACH ROW
EXECUTE FUNCTION public.restrict_order_group_updates();

-- 2) Server-side OTP-checked delivery completion
CREATE OR REPLACE FUNCTION public.complete_delivery(_group_id uuid, _otp text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  expected text;
  rider_user uuid;
  cur_status order_status;
BEGIN
  SELECT og.delivery_otp, r.user_id, og.status
    INTO expected, rider_user, cur_status
  FROM public.order_groups og
  LEFT JOIN public.riders r ON r.id = og.rider_id
  WHERE og.id = _group_id;

  IF expected IS NULL THEN
    RAISE EXCEPTION 'Order group not found';
  END IF;

  IF NOT has_role(auth.uid(), 'admin'::app_role)
     AND (rider_user IS NULL OR rider_user <> auth.uid()) THEN
    RAISE EXCEPTION 'Not authorized to complete this delivery';
  END IF;

  IF btrim(coalesce(_otp, '')) <> expected THEN
    RAISE EXCEPTION 'OTP does not match';
  END IF;

  IF cur_status = 'Delivered'::order_status THEN
    RETURN;
  END IF;

  PERFORM set_config('app.bypass_og_trigger', 'on', true);
  UPDATE public.order_groups
     SET status = 'Delivered'::order_status,
         delivered_at = now(),
         updated_at = now()
   WHERE id = _group_id;
  PERFORM set_config('app.bypass_og_trigger', 'off', true);
END;
$$;

REVOKE ALL ON FUNCTION public.complete_delivery(uuid, text) FROM public;
GRANT EXECUTE ON FUNCTION public.complete_delivery(uuid, text) TO authenticated;
