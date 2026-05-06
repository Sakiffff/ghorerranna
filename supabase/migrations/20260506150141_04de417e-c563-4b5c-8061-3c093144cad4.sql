
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS platform_fee integer NOT NULL DEFAULT 9;

CREATE TABLE IF NOT EXISTS public.chef_payout_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chef_id uuid NOT NULL,
  amount integer NOT NULL,
  bkash_number text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  bkash_trx_id text,
  paid_by uuid,
  paid_at timestamptz,
  admin_notes text,
  requested_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.chef_payout_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Chefs create own payout requests"
  ON public.chef_payout_requests FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM public.chefs c WHERE c.id = chef_payout_requests.chef_id AND c.user_id = auth.uid()));

CREATE POLICY "Chefs view own payout requests"
  ON public.chef_payout_requests FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.chefs c WHERE c.id = chef_payout_requests.chef_id AND c.user_id = auth.uid()));

CREATE POLICY "Admins view all chef payout requests"
  ON public.chef_payout_requests FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins update chef payout requests"
  ON public.chef_payout_requests FOR UPDATE
  USING (has_role(auth.uid(), 'admin'::app_role));
