ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS address_lat numeric,
  ADD COLUMN IF NOT EXISTS address_lng numeric;

ALTER TABLE public.chefs
  ADD COLUMN IF NOT EXISTS lat numeric,
  ADD COLUMN IF NOT EXISTS lng numeric;

ALTER TABLE public.customer_addresses
  ADD COLUMN IF NOT EXISTS lat numeric,
  ADD COLUMN IF NOT EXISTS lng numeric;