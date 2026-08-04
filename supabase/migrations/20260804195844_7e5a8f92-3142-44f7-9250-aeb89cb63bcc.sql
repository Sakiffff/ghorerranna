ALTER TABLE public.discover_orders
  ADD COLUMN IF NOT EXISTS request_group_id uuid,
  ADD COLUMN IF NOT EXISTS photo_url text;

CREATE INDEX IF NOT EXISTS discover_orders_request_group_idx ON public.discover_orders (request_group_id);