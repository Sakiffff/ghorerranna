
-- Rider reviews
CREATE TABLE public.rider_reviews (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  group_id UUID NOT NULL,
  rider_id UUID NOT NULL,
  customer_id UUID NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (group_id, customer_id)
);

ALTER TABLE public.rider_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Rider reviews viewable by everyone"
ON public.rider_reviews FOR SELECT USING (true);

CREATE POLICY "Customers create rider reviews for own delivered orders"
ON public.rider_reviews FOR INSERT
WITH CHECK (
  auth.uid() = customer_id
  AND EXISTS (
    SELECT 1 FROM public.order_groups og
    JOIN public.orders o ON o.id = og.order_id
    WHERE og.id = rider_reviews.group_id
      AND o.customer_id = auth.uid()
      AND og.status = 'Delivered'::order_status
      AND og.rider_id = rider_reviews.rider_id
  )
);

-- Refresh rider rating
CREATE OR REPLACE FUNCTION public.refresh_rider_rating()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.riders SET
    rating = (SELECT COALESCE(AVG(rating)::numeric(3,2), 5) FROM public.rider_reviews WHERE rider_id = NEW.rider_id)
  WHERE id = NEW.rider_id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_refresh_rider_rating
AFTER INSERT ON public.rider_reviews
FOR EACH ROW EXECUTE FUNCTION public.refresh_rider_rating();

-- Auto-assignment columns
ALTER TABLE public.order_groups
  ADD COLUMN IF NOT EXISTS offered_to UUID[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS offer_round INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS offer_expires_at TIMESTAMPTZ;

-- Allow riders to see jobs offered to them in current round
DROP POLICY IF EXISTS "Riders see assignable or own jobs" ON public.order_groups;
CREATE POLICY "Riders see assignable or own jobs"
ON public.order_groups FOR SELECT
USING (
  has_role(auth.uid(), 'rider'::app_role)
  AND (
    (rider_id IS NULL AND status = 'Cooking'::order_status
      AND (
        offered_to = '{}'::uuid[]
        OR EXISTS (SELECT 1 FROM public.riders r WHERE r.user_id = auth.uid() AND r.id = ANY(order_groups.offered_to))
      )
    )
    OR rider_id IN (SELECT id FROM public.riders WHERE user_id = auth.uid())
  )
);

DROP POLICY IF EXISTS "Riders update own assigned or claim free" ON public.order_groups;
CREATE POLICY "Riders update own assigned or claim free"
ON public.order_groups FOR UPDATE
USING (
  has_role(auth.uid(), 'rider'::app_role)
  AND (
    (rider_id IS NULL AND status = 'Cooking'::order_status
      AND (
        offered_to = '{}'::uuid[]
        OR EXISTS (SELECT 1 FROM public.riders r WHERE r.user_id = auth.uid() AND r.id = ANY(order_groups.offered_to))
      )
    )
    OR rider_id IN (SELECT id FROM public.riders WHERE user_id = auth.uid())
  )
);

-- Tier column + trigger
ALTER TABLE public.riders ADD COLUMN IF NOT EXISTS tier TEXT NOT NULL DEFAULT 'Bronze';

CREATE OR REPLACE FUNCTION public.compute_rider_tier()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.tier := CASE
    WHEN NEW.deliveries_done >= 500 THEN 'Platinum'
    WHEN NEW.deliveries_done >= 200 THEN 'Gold'
    WHEN NEW.deliveries_done >= 50  THEN 'Silver'
    ELSE 'Bronze'
  END;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_compute_rider_tier ON public.riders;
CREATE TRIGGER trg_compute_rider_tier
BEFORE INSERT OR UPDATE OF deliveries_done ON public.riders
FOR EACH ROW EXECUTE FUNCTION public.compute_rider_tier();

-- Backfill
UPDATE public.riders SET deliveries_done = deliveries_done;
