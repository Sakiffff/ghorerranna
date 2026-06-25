
ALTER TABLE public.daily_meal_orders
  ADD COLUMN IF NOT EXISTS contact_bkash text,
  ADD COLUMN IF NOT EXISTS address_lat numeric,
  ADD COLUMN IF NOT EXISTS address_lng numeric,
  ADD COLUMN IF NOT EXISTS renew_notified_at timestamptz;
