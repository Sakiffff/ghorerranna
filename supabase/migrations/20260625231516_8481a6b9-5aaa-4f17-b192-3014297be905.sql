
ALTER TABLE public.chef_catering_items
  ADD COLUMN IF NOT EXISTS dish_id uuid REFERENCES public.dishes(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS price_per_person integer,
  ADD COLUMN IF NOT EXISTS min_people integer NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS min_days_notice integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS side_items jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS idx_chef_catering_items_dish ON public.chef_catering_items(dish_id);
