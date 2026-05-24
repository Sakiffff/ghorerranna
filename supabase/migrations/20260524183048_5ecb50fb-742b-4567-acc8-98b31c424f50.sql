
CREATE OR REPLACE FUNCTION public.grant_chef_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.user_id, 'chef'::app_role)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS grant_chef_role_on_insert ON public.chefs;
CREATE TRIGGER grant_chef_role_on_insert
AFTER INSERT ON public.chefs
FOR EACH ROW EXECUTE FUNCTION public.grant_chef_role();
