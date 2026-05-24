
-- Remove the broad authenticated read so phone/referral_code stay hidden
DROP POLICY IF EXISTS "Authenticated read display via view" ON public.profiles;

-- Recreate the public view as a SECURITY DEFINER-style view (security_invoker=off)
-- so it can serve only the safe columns regardless of base-table RLS.
DROP VIEW IF EXISTS public.profiles_public;
CREATE VIEW public.profiles_public
WITH (security_invoker = off) AS
  SELECT id, display_name, avatar_url
  FROM public.profiles;

GRANT SELECT ON public.profiles_public TO anon, authenticated;
