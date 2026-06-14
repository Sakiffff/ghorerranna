-- Replace permissive authenticated-read policy with admin-only read.
DROP POLICY IF EXISTS "Pricing config readable by authenticated" ON public.delivery_pricing_config;
DROP POLICY IF EXISTS "Pricing config readable by everyone" ON public.delivery_pricing_config;

CREATE POLICY "Pricing config readable by admins"
  ON public.delivery_pricing_config
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));
