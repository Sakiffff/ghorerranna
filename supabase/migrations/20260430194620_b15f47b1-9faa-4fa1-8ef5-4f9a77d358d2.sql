-- Track which delivered order_groups have been paid out to chefs
CREATE TABLE public.chef_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chef_id uuid NOT NULL,
  group_id uuid NOT NULL UNIQUE,
  gross_amount integer NOT NULL,
  platform_fee integer NOT NULL,
  net_amount integer NOT NULL,
  paid_at timestamptz NOT NULL DEFAULT now(),
  paid_by uuid NOT NULL,
  bkash_trx_id text,
  notes text
);

ALTER TABLE public.chef_payouts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage payouts" ON public.chef_payouts
  FOR ALL USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Chefs view own payouts" ON public.chef_payouts
  FOR SELECT USING (EXISTS (
    SELECT 1 FROM public.chefs c WHERE c.id = chef_payouts.chef_id AND c.user_id = auth.uid()
  ));

CREATE INDEX idx_chef_payouts_chef ON public.chef_payouts(chef_id);
CREATE INDEX idx_chef_payouts_paid_at ON public.chef_payouts(paid_at DESC);