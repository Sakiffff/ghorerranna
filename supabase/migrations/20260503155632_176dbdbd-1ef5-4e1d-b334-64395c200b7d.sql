
-- Rider verification fields
ALTER TABLE public.riders
  ADD COLUMN IF NOT EXISTS nid_front_url text,
  ADD COLUMN IF NOT EXISTS nid_back_url text,
  ADD COLUMN IF NOT EXISTS selfie_url text,
  ADD COLUMN IF NOT EXISTS verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS verified_at timestamptz;

-- Rider payouts (withdrawals)
CREATE TABLE IF NOT EXISTS public.rider_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rider_id uuid NOT NULL,
  amount integer NOT NULL CHECK (amount > 0),
  bkash_number text NOT NULL,
  status text NOT NULL DEFAULT 'pending', -- pending | paid | rejected
  admin_notes text,
  bkash_trx_id text,
  paid_by uuid,
  paid_at timestamptz,
  requested_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.rider_payouts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Riders create own payout requests"
  ON public.rider_payouts FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM public.riders r WHERE r.id = rider_id AND r.user_id = auth.uid()));

CREATE POLICY "Riders view own payout requests"
  ON public.rider_payouts FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.riders r WHERE r.id = rider_id AND r.user_id = auth.uid()));

CREATE POLICY "Admins view all rider payouts"
  ON public.rider_payouts FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins update rider payouts"
  ON public.rider_payouts FOR UPDATE
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Storage bucket for rider documents (public read so admin UI can preview)
INSERT INTO storage.buckets (id, name, public)
VALUES ('rider-docs', 'rider-docs', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Riders upload own docs"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'rider-docs' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Riders update own docs"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'rider-docs' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Rider docs are viewable"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'rider-docs');

CREATE POLICY "Admins delete rider docs"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'rider-docs' AND has_role(auth.uid(), 'admin'::app_role));
