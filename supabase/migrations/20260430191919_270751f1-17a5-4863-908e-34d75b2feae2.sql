
CREATE TABLE public.riders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  name text NOT NULL,
  phone text NOT NULL,
  vehicle text NOT NULL DEFAULT 'bike',
  photo_url text,
  is_online boolean NOT NULL DEFAULT false,
  current_area text,
  current_lat numeric,
  current_lng numeric,
  rating numeric NOT NULL DEFAULT 5,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.riders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Riders viewable by everyone" ON public.riders FOR SELECT USING (true);
CREATE POLICY "Users create own rider profile" ON public.riders FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Riders update own profile" ON public.riders FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Admins manage any rider" ON public.riders FOR ALL USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

ALTER TABLE public.order_groups
  ADD COLUMN IF NOT EXISTS rider_id uuid,
  ADD COLUMN IF NOT EXISTS picked_up_at timestamptz,
  ADD COLUMN IF NOT EXISTS delivered_at timestamptz,
  ADD COLUMN IF NOT EXISTS delivery_otp text NOT NULL DEFAULT lpad(floor(random()*10000)::text, 4, '0');

CREATE POLICY "Riders see assignable or own jobs" ON public.order_groups
  FOR SELECT USING (
    public.has_role(auth.uid(), 'rider')
    AND (
      (rider_id IS NULL AND status = 'Cooking')
      OR rider_id IN (SELECT id FROM public.riders WHERE user_id = auth.uid())
    )
  );

CREATE POLICY "Riders update own assigned or claim free" ON public.order_groups
  FOR UPDATE USING (
    public.has_role(auth.uid(), 'rider')
    AND (
      (rider_id IS NULL AND status = 'Cooking')
      OR rider_id IN (SELECT id FROM public.riders WHERE user_id = auth.uid())
    )
  );

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_method text NOT NULL DEFAULT 'cod',
  ADD COLUMN IF NOT EXISTS address_area text,
  ADD COLUMN IF NOT EXISTS address_road text,
  ADD COLUMN IF NOT EXISTS address_house text,
  ADD COLUMN IF NOT EXISTS address_landmark text,
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS promo_code text,
  ADD COLUMN IF NOT EXISTS discount integer NOT NULL DEFAULT 0;

CREATE TABLE public.customer_addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  label text NOT NULL DEFAULT 'Home',
  area text NOT NULL,
  road text,
  house text,
  landmark text,
  phone text,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own addresses" ON public.customer_addresses FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.promo_codes (
  code text PRIMARY KEY,
  description text,
  amount integer NOT NULL,
  min_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.promo_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Promo codes viewable by everyone" ON public.promo_codes FOR SELECT USING (active = true);
CREATE POLICY "Admins manage promo codes" ON public.promo_codes FOR ALL USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.promo_codes (code, description, amount, min_order) VALUES
  ('WELCOME100', '৳100 off your first order', 100, 200),
  ('REFER100', '৳100 referral credit', 100, 200)
ON CONFLICT DO NOTHING;

CREATE TABLE public.customer_promos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  code text NOT NULL REFERENCES public.promo_codes(code),
  used_at timestamptz,
  used_order_id uuid,
  issued_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, code)
);
ALTER TABLE public.customer_promos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users see own promos" ON public.customer_promos FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users insert own promos" ON public.customer_promos FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users mark own promos used" ON public.customer_promos FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Admins view all promos" ON public.customer_promos FOR SELECT USING (public.has_role(auth.uid(), 'admin'));

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS referral_code text UNIQUE,
  ADD COLUMN IF NOT EXISTS referred_by uuid;

UPDATE public.profiles SET referral_code = upper(substring(md5(id::text || random()::text) from 1 for 6)) WHERE referral_code IS NULL;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  ref_code text;
BEGIN
  ref_code := upper(substring(md5(new.id::text || random()::text) from 1 for 6));
  INSERT INTO public.profiles (id, display_name, avatar_url, referral_code)
  VALUES (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url',
    ref_code
  );
  INSERT INTO public.user_roles (user_id, role) VALUES (new.id, 'customer');
  INSERT INTO public.customer_promos (user_id, code) VALUES (new.id, 'WELCOME100')
    ON CONFLICT DO NOTHING;
  RETURN new;
END;
$function$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

ALTER PUBLICATION supabase_realtime ADD TABLE public.riders;

DROP POLICY IF EXISTS "Chefs are viewable by everyone" ON public.chefs;
CREATE POLICY "Chefs are viewable by everyone" ON public.chefs FOR SELECT
USING (
  (verified = true AND disabled = false)
  OR public.has_role(auth.uid(), 'admin')
  OR auth.uid() = user_id
);
