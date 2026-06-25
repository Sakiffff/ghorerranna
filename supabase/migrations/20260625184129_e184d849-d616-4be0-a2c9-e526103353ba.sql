GRANT SELECT ON public.chef_catering_items TO anon, authenticated;
GRANT SELECT ON public.chef_meal_plans TO anon, authenticated;
GRANT ALL ON public.chef_catering_items TO service_role;
GRANT ALL ON public.chef_meal_plans TO service_role;