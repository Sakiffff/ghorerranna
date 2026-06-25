
-- chef_catering_items
CREATE TABLE public.chef_catering_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chef_id uuid NOT NULL REFERENCES public.chefs(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  photo_url text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.chef_catering_items TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.chef_catering_items TO authenticated;
GRANT ALL ON public.chef_catering_items TO service_role;
ALTER TABLE public.chef_catering_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "catering_items_public_read" ON public.chef_catering_items FOR SELECT USING (true);
CREATE POLICY "catering_items_chef_manage" ON public.chef_catering_items FOR ALL
  USING (public.owns_chef(chef_id, auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (public.owns_chef(chef_id, auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role));
CREATE TRIGGER trg_chef_catering_items_updated BEFORE UPDATE ON public.chef_catering_items
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- chef_meal_plans
CREATE TABLE public.chef_meal_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chef_id uuid NOT NULL REFERENCES public.chefs(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL,
  price_total integer NOT NULL CHECK (price_total >= 0),
  duration_days integer NOT NULL DEFAULT 30,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.chef_meal_plans TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.chef_meal_plans TO authenticated;
GRANT ALL ON public.chef_meal_plans TO service_role;
ALTER TABLE public.chef_meal_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "meal_plans_public_read" ON public.chef_meal_plans FOR SELECT USING (true);
CREATE POLICY "meal_plans_chef_manage" ON public.chef_meal_plans FOR ALL
  USING (public.owns_chef(chef_id, auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (public.owns_chef(chef_id, auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role));
CREATE TRIGGER trg_chef_meal_plans_updated BEFORE UPDATE ON public.chef_meal_plans
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- daily_meal_orders
CREATE TABLE public.daily_meal_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL,
  chef_id uuid NOT NULL REFERENCES public.chefs(id) ON DELETE RESTRICT,
  plan_id uuid REFERENCES public.chef_meal_plans(id) ON DELETE SET NULL,
  plan_title text NOT NULL,
  plan_description text NOT NULL,
  price_total integer NOT NULL,
  duration_days integer NOT NULL DEFAULT 30,
  start_date date NOT NULL DEFAULT (now()::date),
  end_date date NOT NULL,
  delivery_address text NOT NULL,
  contact_phone text NOT NULL,
  auto_renew boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'pending',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_meal_orders TO authenticated;
GRANT ALL ON public.daily_meal_orders TO service_role;
ALTER TABLE public.daily_meal_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "dmo_customer_read" ON public.daily_meal_orders FOR SELECT
  USING (auth.uid() = customer_id OR public.owns_chef(chef_id, auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "dmo_customer_insert" ON public.daily_meal_orders FOR INSERT
  WITH CHECK (auth.uid() = customer_id);
CREATE POLICY "dmo_customer_update" ON public.daily_meal_orders FOR UPDATE
  USING (auth.uid() = customer_id OR public.owns_chef(chef_id, auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (auth.uid() = customer_id OR public.owns_chef(chef_id, auth.uid()) OR public.has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "dmo_admin_delete" ON public.daily_meal_orders FOR DELETE
  USING (public.has_role(auth.uid(),'admin'::app_role));
CREATE TRIGGER trg_daily_meal_orders_updated BEFORE UPDATE ON public.daily_meal_orders
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
