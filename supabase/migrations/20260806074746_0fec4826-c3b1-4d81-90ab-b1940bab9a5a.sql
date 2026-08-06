ALTER TABLE public.dishes
  ADD COLUMN IF NOT EXISTS meal_collection text,
  ADD COLUMN IF NOT EXISTS meal_collection_confidence numeric,
  ADD COLUMN IF NOT EXISTS meal_collection_source text;

ALTER TABLE public.dishes
  DROP CONSTRAINT IF EXISTS dishes_meal_collection_check;

ALTER TABLE public.dishes
  ADD CONSTRAINT dishes_meal_collection_check
  CHECK (meal_collection IS NULL OR meal_collection IN ('Breakfast','Lunch & Dinner','Snacks','Desserts'));

CREATE INDEX IF NOT EXISTS dishes_meal_collection_idx ON public.dishes (meal_collection);