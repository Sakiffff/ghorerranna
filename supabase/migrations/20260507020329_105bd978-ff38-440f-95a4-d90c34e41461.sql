GRANT EXECUTE ON FUNCTION public.is_chef_for_order(uuid, uuid) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.is_customer_of_order(uuid, uuid) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, anon;