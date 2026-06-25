ALTER TABLE public.daily_meal_orders
  ADD COLUMN IF NOT EXISTS preferred_time text,
  ADD COLUMN IF NOT EXISTS preferred_days text[] NOT NULL DEFAULT '{}';