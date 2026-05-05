
REVOKE EXECUTE ON FUNCTION public.is_chef_for_order(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_customer_of_order(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_chef_for_order(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_customer_of_order(uuid, uuid) TO authenticated;
