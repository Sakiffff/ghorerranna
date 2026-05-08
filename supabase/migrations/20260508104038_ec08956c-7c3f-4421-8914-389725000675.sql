
-- Singleton config table for delivery pricing
CREATE TABLE public.delivery_pricing_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton boolean NOT NULL DEFAULT true UNIQUE,
  base_bands jsonb NOT NULL DEFAULT '[
    {"max_min": 10, "fee": 20, "label": "Very nearby"},
    {"max_min": 20, "fee": 30, "label": "Nearby"},
    {"max_min": 35, "fee": 38, "label": "Standard"},
    {"max_min": 50, "fee": 48, "label": "Long zone"}
  ]'::jsonb,
  max_service_min integer NOT NULL DEFAULT 50,
  nearby_radius_km numeric NOT NULL DEFAULT 6,
  surge_cap numeric NOT NULL DEFAULT 1.3,
  surge_busy numeric NOT NULL DEFAULT 1.1,
  surge_very_busy numeric NOT NULL DEFAULT 1.2,
  weather_light integer NOT NULL DEFAULT 10,
  weather_medium integer NOT NULL DEFAULT 15,
  weather_heavy integer NOT NULL DEFAULT 20,
  effort_bonus_mid integer NOT NULL DEFAULT 10,
  effort_bonus_long integer NOT NULL DEFAULT 20,
  speed_bonus_max integer NOT NULL DEFAULT 5,
  batch_bonus_per_extra integer NOT NULL DEFAULT 15,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.delivery_pricing_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Pricing config readable by everyone"
  ON public.delivery_pricing_config FOR SELECT USING (true);

CREATE POLICY "Admins manage pricing config"
  ON public.delivery_pricing_config FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

INSERT INTO public.delivery_pricing_config (singleton) VALUES (true);

-- Expected route + applied surge/weather captured at order placement
ALTER TABLE public.orders
  ADD COLUMN expected_duration_min numeric,
  ADD COLUMN expected_distance_km numeric,
  ADD COLUMN surge_multiplier numeric NOT NULL DEFAULT 1.0,
  ADD COLUMN weather_fee integer NOT NULL DEFAULT 0;

-- Batch grouping for nearby same-direction deliveries
ALTER TABLE public.order_groups
  ADD COLUMN batch_id uuid;

CREATE INDEX idx_order_groups_batch ON public.order_groups(batch_id) WHERE batch_id IS NOT NULL;
