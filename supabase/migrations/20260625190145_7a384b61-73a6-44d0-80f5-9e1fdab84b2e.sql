
CREATE OR REPLACE FUNCTION public.restrict_customer_daily_meal_order_updates()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin'::app_role) THEN RETURN NEW; END IF;
  IF public.owns_chef(OLD.chef_id, auth.uid()) THEN RETURN NEW; END IF;

  IF auth.uid() IS NOT NULL AND auth.uid() = OLD.customer_id THEN
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.customer_id IS DISTINCT FROM OLD.customer_id
       OR NEW.chef_id IS DISTINCT FROM OLD.chef_id
       OR NEW.plan_id IS DISTINCT FROM OLD.plan_id
       OR NEW.plan_title IS DISTINCT FROM OLD.plan_title
       OR NEW.plan_description IS DISTINCT FROM OLD.plan_description
       OR NEW.price_total IS DISTINCT FROM OLD.price_total
       OR NEW.duration_days IS DISTINCT FROM OLD.duration_days
       OR NEW.start_date IS DISTINCT FROM OLD.start_date
       OR NEW.end_date IS DISTINCT FROM OLD.end_date
       OR NEW.status IS DISTINCT FROM OLD.status
       OR NEW.payment_status IS DISTINCT FROM OLD.payment_status
       OR NEW.payment_verified_at IS DISTINCT FROM OLD.payment_verified_at
       OR NEW.payment_verified_by IS DISTINCT FROM OLD.payment_verified_by
       OR NEW.released_at IS DISTINCT FROM OLD.released_at
       OR NEW.renew_notified_at IS DISTINCT FROM OLD.renew_notified_at
       OR NEW.created_at IS DISTINCT FROM OLD.created_at
    THEN
      RAISE EXCEPTION 'Customers can only update contact and payment-submission fields on daily meal orders';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_restrict_customer_daily_meal_order_updates ON public.daily_meal_orders;
CREATE TRIGGER trg_restrict_customer_daily_meal_order_updates
BEFORE UPDATE ON public.daily_meal_orders
FOR EACH ROW EXECUTE FUNCTION public.restrict_customer_daily_meal_order_updates();


CREATE OR REPLACE FUNCTION public.restrict_customer_meal_plan_subscription_updates()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin'::app_role) THEN RETURN NEW; END IF;
  IF public.owns_chef(OLD.chef_id, auth.uid()) THEN RETURN NEW; END IF;

  IF auth.uid() IS NOT NULL AND auth.uid() = OLD.customer_id THEN
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.customer_id IS DISTINCT FROM OLD.customer_id
       OR NEW.chef_id IS DISTINCT FROM OLD.chef_id
       OR NEW.dish_id IS DISTINCT FROM OLD.dish_id
       OR NEW.meal_types IS DISTINCT FROM OLD.meal_types
       OR NEW.people IS DISTINCT FROM OLD.people
       OR NEW.delivery_time IS DISTINCT FROM OLD.delivery_time
       OR NEW.days_of_week IS DISTINCT FROM OLD.days_of_week
       OR NEW.start_date IS DISTINCT FROM OLD.start_date
       OR NEW.end_date IS DISTINCT FROM OLD.end_date
       OR NEW.delivery_address IS DISTINCT FROM OLD.delivery_address
       OR NEW.delivery_lat IS DISTINCT FROM OLD.delivery_lat
       OR NEW.delivery_lng IS DISTINCT FROM OLD.delivery_lng
       OR NEW.price_per_day IS DISTINCT FROM OLD.price_per_day
       OR NEW.created_at IS DISTINCT FROM OLD.created_at
       OR (NEW.status IS DISTINCT FROM OLD.status
           AND NEW.status NOT IN ('cancelled'::meal_plan_subscription_status,
                                  'paused'::meal_plan_subscription_status,
                                  'active'::meal_plan_subscription_status))
    THEN
      RAISE EXCEPTION 'Customers can only pause, resume, cancel, or annotate their meal plan subscriptions';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_restrict_customer_meal_plan_subscription_updates ON public.meal_plan_subscriptions;
CREATE TRIGGER trg_restrict_customer_meal_plan_subscription_updates
BEFORE UPDATE ON public.meal_plan_subscriptions
FOR EACH ROW EXECUTE FUNCTION public.restrict_customer_meal_plan_subscription_updates();
