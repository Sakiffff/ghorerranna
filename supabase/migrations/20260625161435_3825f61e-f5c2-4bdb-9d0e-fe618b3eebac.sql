
ALTER TABLE public.daily_meal_orders
  ADD COLUMN IF NOT EXISTS bkash_sender_number text,
  ADD COLUMN IF NOT EXISTS bkash_trx_id text,
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS payment_submitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS payment_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS payment_verified_by uuid,
  ADD COLUMN IF NOT EXISTS released_at date;

CREATE INDEX IF NOT EXISTS idx_dmo_payment_status ON public.daily_meal_orders(payment_status);
CREATE INDEX IF NOT EXISTS idx_dmo_chef_released ON public.daily_meal_orders(chef_id, released_at);
