ALTER TABLE public.dishes ADD COLUMN IF NOT EXISTS meal_type TEXT;
CREATE INDEX IF NOT EXISTS idx_dishes_meal_type ON public.dishes(meal_type);