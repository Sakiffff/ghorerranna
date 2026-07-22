
CREATE OR REPLACE FUNCTION public.restrict_customer_catering_request_updates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin'::app_role) THEN RETURN NEW; END IF;
  IF OLD.assigned_chef_id IS NOT NULL AND public.owns_chef(OLD.assigned_chef_id, auth.uid()) THEN RETURN NEW; END IF;

  IF auth.uid() IS NOT NULL AND auth.uid() = OLD.customer_id THEN
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.customer_id IS DISTINCT FROM OLD.customer_id
       OR NEW.event_type IS DISTINCT FROM OLD.event_type
       OR NEW.guests_bucket IS DISTINCT FROM OLD.guests_bucket
       OR NEW.event_date IS DISTINCT FROM OLD.event_date
       OR NEW.location IS DISTINCT FROM OLD.location
       OR NEW.cuisine IS DISTINCT FROM OLD.cuisine
       OR NEW.budget_per_person IS DISTINCT FROM OLD.budget_per_person
       OR NEW.assigned_chef_id IS DISTINCT FROM OLD.assigned_chef_id
       OR NEW.admin_notes IS DISTINCT FROM OLD.admin_notes
       OR NEW.created_at IS DISTINCT FROM OLD.created_at
       OR (NEW.status IS DISTINCT FROM OLD.status
           AND NEW.status <> 'cancelled'::catering_request_status)
    THEN
      RAISE EXCEPTION 'Customers can only cancel their catering request or update contact/notes';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_restrict_customer_catering_request_updates ON public.catering_requests;
CREATE TRIGGER trg_restrict_customer_catering_request_updates
BEFORE UPDATE ON public.catering_requests
FOR EACH ROW EXECUTE FUNCTION public.restrict_customer_catering_request_updates();


CREATE OR REPLACE FUNCTION public.restrict_customer_meal_plan_request_updates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin'::app_role) THEN RETURN NEW; END IF;
  IF OLD.assigned_chef_id IS NOT NULL AND public.owns_chef(OLD.assigned_chef_id, auth.uid()) THEN RETURN NEW; END IF;

  IF auth.uid() IS NOT NULL AND auth.uid() = OLD.customer_id THEN
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.customer_id IS DISTINCT FROM OLD.customer_id
       OR NEW.people IS DISTINCT FROM OLD.people
       OR NEW.meal_type IS DISTINCT FROM OLD.meal_type
       OR NEW.days_per_week IS DISTINCT FROM OLD.days_per_week
       OR NEW.start_date IS DISTINCT FROM OLD.start_date
       OR NEW.delivery_address IS DISTINCT FROM OLD.delivery_address
       OR NEW.cuisine IS DISTINCT FROM OLD.cuisine
       OR NEW.monthly_budget IS DISTINCT FROM OLD.monthly_budget
       OR NEW.assigned_chef_id IS DISTINCT FROM OLD.assigned_chef_id
       OR NEW.admin_notes IS DISTINCT FROM OLD.admin_notes
       OR NEW.created_at IS DISTINCT FROM OLD.created_at
       OR (NEW.status IS DISTINCT FROM OLD.status
           AND NEW.status <> 'cancelled'::meal_plan_request_status)
    THEN
      RAISE EXCEPTION 'Customers can only cancel their meal plan request or update contact/notes';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_restrict_customer_meal_plan_request_updates ON public.meal_plan_requests;
CREATE TRIGGER trg_restrict_customer_meal_plan_request_updates
BEFORE UPDATE ON public.meal_plan_requests
FOR EACH ROW EXECUTE FUNCTION public.restrict_customer_meal_plan_request_updates();
