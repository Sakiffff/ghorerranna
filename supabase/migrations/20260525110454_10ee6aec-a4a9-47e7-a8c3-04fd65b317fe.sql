
-- 1) Hide delivery_otp from clients. Server-side complete_delivery() (SECURITY DEFINER)
--    still validates the OTP entered by the rider; clients never need to read it.
REVOKE SELECT (delivery_otp) ON public.order_groups FROM anon, authenticated;

-- 2) Restrict delivery pricing config to authenticated users.
DROP POLICY IF EXISTS "Pricing config readable by everyone" ON public.delivery_pricing_config;
CREATE POLICY "Pricing config readable by authenticated"
ON public.delivery_pricing_config
FOR SELECT
TO authenticated
USING (true);

-- 3) Defense-in-depth: column-level UPDATE restriction on chefs.
--    Trigger restrict_chef_self_updates is the primary guard; this ensures
--    privileged columns cannot be updated by ordinary clients even if the
--    trigger is dropped. Admins use the service role (which bypasses these
--    GRANTs) via server functions.
REVOKE UPDATE (verified, rating, rating_count, disabled, user_id) ON public.chefs FROM anon, authenticated;
