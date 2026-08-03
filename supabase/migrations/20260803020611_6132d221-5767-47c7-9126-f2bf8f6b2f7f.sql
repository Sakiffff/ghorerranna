CREATE OR REPLACE FUNCTION public.auth_email_status(_email text)
RETURNS TABLE(user_exists boolean, confirmed boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT true, u.email_confirmed_at IS NOT NULL
  FROM auth.users u
  WHERE lower(u.email) = lower(trim(_email))
  LIMIT 1
$$;

REVOKE ALL ON FUNCTION public.auth_email_status(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.auth_email_status(text) FROM anon;
REVOKE ALL ON FUNCTION public.auth_email_status(text) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.auth_email_status(text) TO service_role;