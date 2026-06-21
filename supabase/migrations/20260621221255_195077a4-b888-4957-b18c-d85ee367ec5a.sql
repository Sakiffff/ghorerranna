ALTER TABLE public.disputes ADD COLUMN IF NOT EXISTS admin_reply text;
ALTER TABLE public.disputes ADD COLUMN IF NOT EXISTS admin_replied_at timestamptz;
ALTER TABLE public.disputes ADD COLUMN IF NOT EXISTS contact_phone text;