
-- Chef delivery mode
ALTER TABLE public.chefs
  ADD COLUMN IF NOT EXISTS delivery_mode text NOT NULL DEFAULT 'pathao'
    CHECK (delivery_mode IN ('own','pathao')),
  ADD COLUMN IF NOT EXISTS own_delivery_fee integer NOT NULL DEFAULT 0
    CHECK (own_delivery_fee >= 0 AND own_delivery_fee <= 1000),
  ADD COLUMN IF NOT EXISTS own_free_delivery_above integer
    CHECK (own_free_delivery_above IS NULL OR own_free_delivery_above >= 0);

-- Snapshot on orders
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_mode text;

-- Allow chefs to update these fields on their own row (the restrict trigger
-- already permits everything except verified/rating/user_id/disabled, so no
-- trigger change needed — these new columns are free to edit).
