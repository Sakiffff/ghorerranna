
ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'Cancelled';

ALTER TABLE public.order_groups
  ADD COLUMN IF NOT EXISTS cancellation_reason text,
  ADD COLUMN IF NOT EXISTS cancelled_by text,
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz,
  ADD COLUMN IF NOT EXISTS rider_hidden_at timestamptz;
