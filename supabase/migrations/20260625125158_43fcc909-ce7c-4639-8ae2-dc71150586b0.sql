
-- Catering & Daily Meal Plans foundations

-- ============ ENUMS ============
DO $$ BEGIN
  CREATE TYPE public.catering_request_status AS ENUM ('pending','reviewing','matched','completed','cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.meal_plan_request_status AS ENUM ('pending','reviewing','matched','active','completed','cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.meal_plan_subscription_status AS ENUM ('pending','active','paused','completed','cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.meal_plan_delivery_status AS ENUM ('scheduled','delivered','skipped','cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============ CHEF DISH CONFIGS ============
CREATE TABLE public.chef_catering_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chef_id uuid NOT NULL REFERENCES public.chefs(id) ON DELETE CASCADE,
  dish_id uuid NOT NULL REFERENCES public.dishes(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT true,
  min_guests integer,
  max_guests integer,
  notice_hours integer,
  price_per_person integer,
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (dish_id)
);
GRANT SELECT ON public.chef_catering_config TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.chef_catering_config TO authenticated;
GRANT ALL ON public.chef_catering_config TO service_role;
ALTER TABLE public.chef_catering_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can view enabled catering configs" ON public.chef_catering_config
  FOR SELECT USING (enabled = true OR public.owns_chef(chef_id, auth.uid()) OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Chef manages own catering config" ON public.chef_catering_config
  FOR ALL USING (public.owns_chef(chef_id, auth.uid())) WITH CHECK (public.owns_chef(chef_id, auth.uid()));
CREATE POLICY "Admin manages catering configs" ON public.chef_catering_config
  FOR ALL USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.chef_meal_plan_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chef_id uuid NOT NULL REFERENCES public.chefs(id) ON DELETE CASCADE,
  dish_id uuid NOT NULL REFERENCES public.dishes(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT true,
  meal_types text[] NOT NULL DEFAULT '{}',     -- breakfast/lunch/dinner
  days_of_week int[] NOT NULL DEFAULT '{}',    -- 0=Sun..6=Sat
  delivery_times text[] NOT NULL DEFAULT '{}', -- e.g. "13:00"
  min_duration_days integer DEFAULT 7,
  max_subscribers integer,
  daily_capacity integer,
  delivery_areas text[] NOT NULL DEFAULT '{}',
  price_per_meal integer,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (dish_id)
);
GRANT SELECT ON public.chef_meal_plan_config TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.chef_meal_plan_config TO authenticated;
GRANT ALL ON public.chef_meal_plan_config TO service_role;
ALTER TABLE public.chef_meal_plan_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can view enabled meal plan configs" ON public.chef_meal_plan_config
  FOR SELECT USING (enabled = true OR public.owns_chef(chef_id, auth.uid()) OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Chef manages own plan config" ON public.chef_meal_plan_config
  FOR ALL USING (public.owns_chef(chef_id, auth.uid())) WITH CHECK (public.owns_chef(chef_id, auth.uid()));
CREATE POLICY "Admin manages plan configs" ON public.chef_meal_plan_config
  FOR ALL USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- ============ CATERING REQUESTS ============
CREATE TABLE public.catering_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL,
  event_type text NOT NULL,
  guests_bucket text NOT NULL,
  event_date date NOT NULL,
  location text NOT NULL,
  cuisine text,
  budget_per_person integer,
  notes text,
  status public.catering_request_status NOT NULL DEFAULT 'pending',
  assigned_chef_id uuid REFERENCES public.chefs(id) ON DELETE SET NULL,
  admin_notes text,
  contact_phone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.catering_requests TO authenticated;
GRANT ALL ON public.catering_requests TO service_role;
ALTER TABLE public.catering_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Customer reads own catering requests" ON public.catering_requests
  FOR SELECT USING (customer_id = auth.uid() OR public.has_role(auth.uid(),'admin')
    OR (assigned_chef_id IS NOT NULL AND public.owns_chef(assigned_chef_id, auth.uid())));
CREATE POLICY "Customer creates catering request" ON public.catering_requests
  FOR INSERT WITH CHECK (customer_id = auth.uid());
CREATE POLICY "Customer cancels own catering request" ON public.catering_requests
  FOR UPDATE USING (customer_id = auth.uid()) WITH CHECK (customer_id = auth.uid());
CREATE POLICY "Admin manages catering requests" ON public.catering_requests
  FOR ALL USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- ============ MEAL PLAN REQUESTS (quote-style) ============
CREATE TABLE public.meal_plan_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL,
  people integer NOT NULL,
  meal_type text NOT NULL,
  days_per_week integer NOT NULL,
  start_date date NOT NULL,
  delivery_address text NOT NULL,
  cuisine text,
  monthly_budget integer,
  notes text,
  status public.meal_plan_request_status NOT NULL DEFAULT 'pending',
  assigned_chef_id uuid REFERENCES public.chefs(id) ON DELETE SET NULL,
  admin_notes text,
  contact_phone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.meal_plan_requests TO authenticated;
GRANT ALL ON public.meal_plan_requests TO service_role;
ALTER TABLE public.meal_plan_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Customer reads own plan requests" ON public.meal_plan_requests
  FOR SELECT USING (customer_id = auth.uid() OR public.has_role(auth.uid(),'admin')
    OR (assigned_chef_id IS NOT NULL AND public.owns_chef(assigned_chef_id, auth.uid())));
CREATE POLICY "Customer creates plan request" ON public.meal_plan_requests
  FOR INSERT WITH CHECK (customer_id = auth.uid());
CREATE POLICY "Customer cancels own plan request" ON public.meal_plan_requests
  FOR UPDATE USING (customer_id = auth.uid()) WITH CHECK (customer_id = auth.uid());
CREATE POLICY "Admin manages plan requests" ON public.meal_plan_requests
  FOR ALL USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- ============ MEAL PLAN SUBSCRIPTIONS (first-class recurring orders) ============
CREATE TABLE public.meal_plan_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL,
  chef_id uuid NOT NULL REFERENCES public.chefs(id) ON DELETE RESTRICT,
  dish_id uuid REFERENCES public.dishes(id) ON DELETE SET NULL,
  meal_types text[] NOT NULL DEFAULT '{}',
  people integer NOT NULL DEFAULT 1,
  delivery_time text NOT NULL,
  days_of_week int[] NOT NULL DEFAULT '{}',
  start_date date NOT NULL,
  end_date date NOT NULL,
  delivery_address text NOT NULL,
  delivery_lat numeric,
  delivery_lng numeric,
  price_per_day integer NOT NULL DEFAULT 0,
  status public.meal_plan_subscription_status NOT NULL DEFAULT 'pending',
  paused_at timestamptz,
  resumed_at timestamptz,
  cancelled_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.meal_plan_subscriptions TO authenticated;
GRANT ALL ON public.meal_plan_subscriptions TO service_role;
ALTER TABLE public.meal_plan_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Customer reads own subscription" ON public.meal_plan_subscriptions
  FOR SELECT USING (customer_id = auth.uid() OR public.owns_chef(chef_id, auth.uid()) OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Customer creates subscription" ON public.meal_plan_subscriptions
  FOR INSERT WITH CHECK (customer_id = auth.uid());
CREATE POLICY "Customer updates own subscription" ON public.meal_plan_subscriptions
  FOR UPDATE USING (customer_id = auth.uid()) WITH CHECK (customer_id = auth.uid());
CREATE POLICY "Admin manages subscriptions" ON public.meal_plan_subscriptions
  FOR ALL USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- ============ MEAL PLAN DELIVERIES (per-day rows) ============
CREATE TABLE public.meal_plan_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id uuid NOT NULL REFERENCES public.meal_plan_subscriptions(id) ON DELETE CASCADE,
  scheduled_for date NOT NULL,
  delivery_time text NOT NULL,
  status public.meal_plan_delivery_status NOT NULL DEFAULT 'scheduled',
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (subscription_id, scheduled_for, delivery_time)
);
GRANT SELECT, INSERT, UPDATE ON public.meal_plan_deliveries TO authenticated;
GRANT ALL ON public.meal_plan_deliveries TO service_role;
ALTER TABLE public.meal_plan_deliveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Participants read deliveries" ON public.meal_plan_deliveries
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.meal_plan_subscriptions s
      WHERE s.id = subscription_id
        AND (s.customer_id = auth.uid()
          OR public.owns_chef(s.chef_id, auth.uid())
          OR public.has_role(auth.uid(),'admin'))
    )
  );
CREATE POLICY "Admin manages deliveries" ON public.meal_plan_deliveries
  FOR ALL USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Chef updates own deliveries" ON public.meal_plan_deliveries
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.meal_plan_subscriptions s
            WHERE s.id = subscription_id AND public.owns_chef(s.chef_id, auth.uid()))
  );

-- ============ updated_at triggers ============
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

CREATE TRIGGER trg_chef_catering_touch BEFORE UPDATE ON public.chef_catering_config
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_chef_plan_touch BEFORE UPDATE ON public.chef_meal_plan_config
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_catering_req_touch BEFORE UPDATE ON public.catering_requests
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_plan_req_touch BEFORE UPDATE ON public.meal_plan_requests
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_subs_touch BEFORE UPDATE ON public.meal_plan_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_deliveries_touch BEFORE UPDATE ON public.meal_plan_deliveries
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
