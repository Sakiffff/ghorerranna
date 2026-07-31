
-- 1) chefs: force protected fields on INSERT
CREATE OR REPLACE FUNCTION public.chefs_force_insert_defaults()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF current_setting('app.allow_protected_update', true) = 'on' THEN RETURN NEW; END IF;
  IF current_setting('request.jwt.claims', true)::jsonb->>'role' = 'service_role' THEN RETURN NEW; END IF;
  IF public.has_role(auth.uid(), 'admin'::app_role) THEN RETURN NEW; END IF;

  NEW.verified := false;
  NEW.rating := 0;
  NEW.rating_count := 0;
  NEW.disabled := false;
  NEW.founding_rank := NULL;
  NEW.founding_unlocked := false;
  NEW.founding_unlocked_at := NULL;
  NEW.founding_shared_at := NULL;
  NEW.valid_referral_count := 0;
  NEW.reward_status := 'none';
  NEW.reward_marked_at := NULL;
  NEW.reward_marked_by := NULL;
  NEW.referred_by := NULL;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_chefs_force_insert_defaults ON public.chefs;
CREATE TRIGGER trg_chefs_force_insert_defaults
BEFORE INSERT ON public.chefs
FOR EACH ROW EXECUTE FUNCTION public.chefs_force_insert_defaults();

-- 2) orders: force payment/financial control fields on INSERT
CREATE OR REPLACE FUNCTION public.orders_force_insert_defaults()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF current_setting('request.jwt.claims', true)::jsonb->>'role' = 'service_role' THEN RETURN NEW; END IF;
  IF public.has_role(auth.uid(), 'admin'::app_role) THEN RETURN NEW; END IF;

  IF COALESCE(NEW.payment_status, 'pending') NOT IN ('pending', 'submitted') THEN
    NEW.payment_status := 'pending';
  END IF;
  NEW.payment_verified_at := NULL;
  NEW.payment_verified_by := NULL;
  NEW.surge_multiplier := 1;
  NEW.weather_fee := 0;

  IF COALESCE(NEW.total, 0) < 0 OR COALESCE(NEW.delivery_fee, 0) < 0
     OR COALESCE(NEW.platform_fee, 0) < 0 OR COALESCE(NEW.discount, 0) < 0 THEN
    RAISE EXCEPTION 'Order amounts cannot be negative';
  END IF;
  IF COALESCE(NEW.platform_fee, 0) > 100 THEN
    RAISE EXCEPTION 'Invalid platform fee';
  END IF;
  IF COALESCE(NEW.discount, 0) > COALESCE(NEW.total, 0) THEN
    RAISE EXCEPTION 'Discount cannot exceed order total';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_force_insert_defaults ON public.orders;
CREATE TRIGGER trg_orders_force_insert_defaults
BEFORE INSERT ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.orders_force_insert_defaults();

-- 3) order_items: price must match the real dish price
CREATE OR REPLACE FUNCTION public.order_items_validate_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_price integer;
BEGIN
  IF current_setting('request.jwt.claims', true)::jsonb->>'role' = 'service_role' THEN RETURN NEW; END IF;
  IF public.has_role(auth.uid(), 'admin'::app_role) THEN RETURN NEW; END IF;

  IF NEW.qty IS NULL OR NEW.qty <= 0 OR NEW.qty > 100 THEN
    RAISE EXCEPTION 'Invalid item quantity';
  END IF;

  IF NEW.dish_id IS NOT NULL THEN
    SELECT price INTO v_price FROM public.dishes WHERE id = NEW.dish_id;
    IF v_price IS NULL THEN
      RAISE EXCEPTION 'Unknown dish for order item';
    END IF;
    NEW.price := v_price;
  ELSIF COALESCE(NEW.price, 0) < 0 THEN
    RAISE EXCEPTION 'Item price cannot be negative';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_order_items_validate_insert ON public.order_items;
CREATE TRIGGER trg_order_items_validate_insert
BEFORE INSERT ON public.order_items
FOR EACH ROW EXECUTE FUNCTION public.order_items_validate_insert();

-- 4) order_groups: no client-set earnings / rider / advanced status
CREATE OR REPLACE FUNCTION public.order_groups_force_insert_defaults()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF current_setting('app.bypass_og_trigger', true) = 'on' THEN RETURN NEW; END IF;
  IF current_setting('request.jwt.claims', true)::jsonb->>'role' = 'service_role' THEN RETURN NEW; END IF;
  IF public.has_role(auth.uid(), 'admin'::app_role) THEN RETURN NEW; END IF;

  NEW.chef_earning := 0;
  NEW.rider_earning := 0;
  NEW.rider_id := NULL;
  NEW.batch_id := NULL;
  NEW.offered_to := '{}'::uuid[];
  NEW.offer_round := 0;
  NEW.offer_expires_at := NULL;
  NEW.picked_up_at := NULL;
  NEW.delivered_at := NULL;
  NEW.status := 'Placed'::order_status;

  IF COALESCE(NEW.subtotal, 0) < 0 THEN
    RAISE EXCEPTION 'Order group subtotal cannot be negative';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_order_groups_force_insert_defaults ON public.order_groups;
CREATE TRIGGER trg_order_groups_force_insert_defaults
BEFORE INSERT ON public.order_groups
FOR EACH ROW EXECUTE FUNCTION public.order_groups_force_insert_defaults();

-- 5) daily_meal_orders: force payment state + validate plan price
CREATE OR REPLACE FUNCTION public.daily_meal_orders_validate_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_plan_price integer;
  v_plan_chef uuid;
  v_plan_days integer;
BEGIN
  IF current_setting('request.jwt.claims', true)::jsonb->>'role' = 'service_role' THEN RETURN NEW; END IF;
  IF public.has_role(auth.uid(), 'admin'::app_role) THEN RETURN NEW; END IF;
  IF public.owns_chef(NEW.chef_id, auth.uid()) THEN RETURN NEW; END IF;

  IF COALESCE(NEW.payment_status, 'pending') NOT IN ('pending', 'submitted') THEN
    NEW.payment_status := 'submitted';
  END IF;
  NEW.payment_verified_at := NULL;
  NEW.payment_verified_by := NULL;
  NEW.released_at := NULL;
  NEW.renew_notified_at := NULL;
  NEW.status := 'pending';

  IF COALESCE(NEW.price_total, 0) < 0 THEN
    RAISE EXCEPTION 'Price cannot be negative';
  END IF;

  IF NEW.plan_id IS NOT NULL THEN
    SELECT price_total, chef_id, duration_days
      INTO v_plan_price, v_plan_chef, v_plan_days
    FROM public.chef_meal_plans WHERE id = NEW.plan_id;
    IF v_plan_price IS NULL THEN
      RAISE EXCEPTION 'Unknown meal plan';
    END IF;
    IF v_plan_chef IS DISTINCT FROM NEW.chef_id THEN
      RAISE EXCEPTION 'Meal plan does not belong to this chef';
    END IF;
    NEW.price_total := v_plan_price;
    NEW.duration_days := v_plan_days;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_daily_meal_orders_validate_insert ON public.daily_meal_orders;
CREATE TRIGGER trg_daily_meal_orders_validate_insert
BEFORE INSERT ON public.daily_meal_orders
FOR EACH ROW EXECUTE FUNCTION public.daily_meal_orders_validate_insert();

-- 6) meal_plan_subscriptions: force status + server-side price
CREATE OR REPLACE FUNCTION public.meal_plan_subscriptions_validate_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_price integer;
BEGIN
  IF current_setting('request.jwt.claims', true)::jsonb->>'role' = 'service_role' THEN RETURN NEW; END IF;
  IF public.has_role(auth.uid(), 'admin'::app_role) THEN RETURN NEW; END IF;
  IF public.owns_chef(NEW.chef_id, auth.uid()) THEN RETURN NEW; END IF;

  NEW.status := 'pending'::meal_plan_subscription_status;
  NEW.paused_at := NULL;
  NEW.resumed_at := NULL;
  NEW.cancelled_at := NULL;

  IF NEW.dish_id IS NOT NULL THEN
    SELECT price_per_meal INTO v_price
    FROM public.chef_meal_plan_config
    WHERE chef_id = NEW.chef_id AND dish_id = NEW.dish_id AND enabled = true
    LIMIT 1;
    IF v_price IS NULL THEN
      SELECT price INTO v_price FROM public.dishes WHERE id = NEW.dish_id AND chef_id = NEW.chef_id;
    END IF;
    IF v_price IS NULL THEN
      RAISE EXCEPTION 'No published price for this meal plan';
    END IF;
    NEW.price_per_day := v_price * GREATEST(1, COALESCE(NEW.people, 1))
                         * GREATEST(1, COALESCE(array_length(NEW.meal_types, 1), 1));
  ELSIF COALESCE(NEW.price_per_day, 0) < 0 THEN
    RAISE EXCEPTION 'Price cannot be negative';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_meal_plan_subscriptions_validate_insert ON public.meal_plan_subscriptions;
CREATE TRIGGER trg_meal_plan_subscriptions_validate_insert
BEFORE INSERT ON public.meal_plan_subscriptions
FOR EACH ROW EXECUTE FUNCTION public.meal_plan_subscriptions_validate_insert();
