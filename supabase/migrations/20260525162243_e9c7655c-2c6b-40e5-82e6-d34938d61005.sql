-- 1) Revoke column-level SELECT on sensitive earnings columns from anon/authenticated.
-- Admin reads use the service role which bypasses column GRANTs.
REVOKE SELECT (rider_earning, chef_earning, subtotal) ON public.order_groups FROM anon, authenticated;

-- 2) Block non-admin INSERTs into user_roles via an explicit restrictive policy.
-- The handle_new_user / grant_chef_role / grant_rider_role triggers run as
-- SECURITY DEFINER and bypass RLS, so legitimate role assignment still works.
CREATE POLICY "Block non-admin role self-insert"
ON public.user_roles
AS RESTRICTIVE
FOR INSERT
TO authenticated, anon
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
