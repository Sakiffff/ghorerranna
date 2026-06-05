
ALTER TABLE public.order_groups
  ADD COLUMN IF NOT EXISTS pandago_order_id text,
  ADD COLUMN IF NOT EXISTS pandago_status text,
  ADD COLUMN IF NOT EXISTS pandago_tracking_link text,
  ADD COLUMN IF NOT EXISTS courier_name text,
  ADD COLUMN IF NOT EXISTS courier_phone text,
  ADD COLUMN IF NOT EXISTS courier_vehicle text,
  ADD COLUMN IF NOT EXISTS courier_lat numeric,
  ADD COLUMN IF NOT EXISTS courier_lng numeric,
  ADD COLUMN IF NOT EXISTS courier_updated_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_order_groups_pandago_order_id
  ON public.order_groups(pandago_order_id) WHERE pandago_order_id IS NOT NULL;
