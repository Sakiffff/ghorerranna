-- Admin SELECT on suppressed_emails
CREATE POLICY "Admins can read suppressed emails"
ON public.suppressed_emails FOR SELECT
USING (public.has_role(auth.uid(), 'admin'::app_role));
GRANT SELECT ON public.suppressed_emails TO authenticated;

-- Strong default for unsubscribe tokens (128-bit entropy via gen_random_uuid)
ALTER TABLE public.email_unsubscribe_tokens
  ALTER COLUMN token SET DEFAULT replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');