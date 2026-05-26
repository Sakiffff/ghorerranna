-- 1) Restrict chef lat/lng from anonymous users (column-level)
REVOKE SELECT (lat, lng) ON public.chefs FROM anon;

-- 2) Remove client-side INSERT path on customer_promos.
-- Issuance is handled server-side via handle_new_user (SECURITY DEFINER) and admin code paths.
DROP POLICY IF EXISTS "Users insert own promos" ON public.customer_promos;
REVOKE INSERT ON public.customer_promos FROM authenticated, anon;