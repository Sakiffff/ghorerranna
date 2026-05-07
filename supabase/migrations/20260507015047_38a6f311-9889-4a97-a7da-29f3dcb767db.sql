-- Backfill rider role for existing riders
INSERT INTO public.user_roles (user_id, role)
SELECT r.user_id, 'rider'::app_role
FROM public.riders r
ON CONFLICT DO NOTHING;

-- Trigger to auto-assign rider role on rider profile creation
CREATE OR REPLACE FUNCTION public.grant_rider_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.user_id, 'rider'::app_role)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_rider_created_grant_role ON public.riders;
CREATE TRIGGER on_rider_created_grant_role
AFTER INSERT ON public.riders
FOR EACH ROW EXECUTE FUNCTION public.grant_rider_role();