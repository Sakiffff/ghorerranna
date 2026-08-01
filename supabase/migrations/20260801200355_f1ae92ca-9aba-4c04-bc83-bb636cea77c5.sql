-- 1) Chef type + Discover profile fields on the existing chefs table
ALTER TABLE public.chefs
  ADD COLUMN IF NOT EXISTS chef_type text NOT NULL DEFAULT 'partner',
  ADD COLUMN IF NOT EXISTS banner_url text,
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS categories text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS contact_phone text,
  ADD COLUMN IF NOT EXISTS created_by uuid,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.chefs DROP CONSTRAINT IF EXISTS chefs_chef_type_chk;
ALTER TABLE public.chefs ADD CONSTRAINT chefs_chef_type_chk CHECK (chef_type IN ('partner','discover'));

-- Discover kitchens have no owner account until claimed
ALTER TABLE public.chefs ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE public.chefs ALTER COLUMN bkash_number DROP DEFAULT;
ALTER TABLE public.chefs ALTER COLUMN bkash_number DROP NOT NULL;

CREATE INDEX IF NOT EXISTS chefs_chef_type_idx ON public.chefs (chef_type);

-- grant_chef_role must tolerate ownerless (discover) kitchens
CREATE OR REPLACE FUNCTION public.grant_chef_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.user_id IS NULL THEN RETURN NEW; END IF;
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.user_id, 'chef'::app_role)
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;

-- chef_type is admin-only (claim approval flips discover -> partner)
CREATE OR REPLACE FUNCTION public.chefs_block_protected_updates()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF current_setting('app.allow_protected_update', true) = 'on' THEN
    RETURN NEW;
  END IF;
  IF current_setting('request.jwt.claims', true)::jsonb->>'role' = 'service_role' THEN
    RETURN NEW;
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin') THEN
    RETURN NEW;
  END IF;

  IF NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.chef_type IS DISTINCT FROM OLD.chef_type
     OR NEW.verified IS DISTINCT FROM OLD.verified
     OR NEW.rating IS DISTINCT FROM OLD.rating
     OR NEW.rating_count IS DISTINCT FROM OLD.rating_count
     OR NEW.disabled IS DISTINCT FROM OLD.disabled
     OR NEW.founding_rank IS DISTINCT FROM OLD.founding_rank
     OR NEW.founding_unlocked IS DISTINCT FROM OLD.founding_unlocked
     OR NEW.founding_unlocked_at IS DISTINCT FROM OLD.founding_unlocked_at
     OR NEW.founding_share_code IS DISTINCT FROM OLD.founding_share_code
     OR NEW.founding_shared_at IS DISTINCT FROM OLD.founding_shared_at
     OR NEW.valid_referral_count IS DISTINCT FROM OLD.valid_referral_count
     OR NEW.reward_status IS DISTINCT FROM OLD.reward_status
     OR NEW.reward_marked_at IS DISTINCT FROM OLD.reward_marked_at
     OR NEW.reward_marked_by IS DISTINCT FROM OLD.reward_marked_by
     OR NEW.referred_by IS DISTINCT FROM OLD.referred_by
     OR NEW.referral_code IS DISTINCT FROM OLD.referral_code
     OR NEW.referral_code_used IS DISTINCT FROM OLD.referral_code_used
  THEN
    RAISE EXCEPTION 'Not allowed: protected columns on chefs can only be modified by admin or security-definer RPCs';
  END IF;

  RETURN NEW;
END;
$$;

-- Self-signup must never create a discover listing
CREATE OR REPLACE FUNCTION public.chefs_force_insert_defaults()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF current_setting('app.allow_protected_update', true) = 'on' THEN RETURN NEW; END IF;
  IF current_setting('request.jwt.claims', true)::jsonb->>'role' = 'service_role' THEN RETURN NEW; END IF;
  IF public.has_role(auth.uid(), 'admin'::app_role) THEN RETURN NEW; END IF;

  NEW.chef_type := 'partner';
  NEW.verified := false;
  NEW.rating := 0;
  NEW.rating_count := 0;
  NEW.disabled := false;
  NEW.founding_rank := NULL;
  NEW.founding_unlocked := false;
  NEW.founding_unlocked_at := NULL;
  NEW.founding_shared_at := NULL;
  NEW.valid_referral_count := 0;
  NEW.reward_status := 'pending';
  NEW.reward_marked_at := NULL;
  NEW.reward_marked_by := NULL;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS chefs_touch_updated_at ON public.chefs;
CREATE TRIGGER chefs_touch_updated_at
  BEFORE UPDATE ON public.chefs
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Admins can create kitchens on a chef's behalf
DROP POLICY IF EXISTS "Admins can create chefs" ON public.chefs;
CREATE POLICY "Admins can create chefs" ON public.chefs
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- 2) Public catalog view gains the discover fields
DROP VIEW IF EXISTS public.chefs_public;
CREATE VIEW public.chefs_public
WITH (security_invoker = false) AS
SELECT id, user_id, name, bio, area, bkash_number, photo_url, verified, rating,
       rating_count, created_at, disabled, open_time, close_time, order_cutoff_time,
       lat, lng, founding_rank, founding_unlocked, founding_unlocked_at,
       founding_shared_at, delivery_mode, own_delivery_fee, own_free_delivery_above,
       chef_type, banner_url, address, categories, updated_at
FROM public.chefs
WHERE disabled = false;

GRANT SELECT ON public.chefs_public TO anon, authenticated;

-- 3) Discover order requests
CREATE TABLE IF NOT EXISTS public.discover_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL,
  chef_id uuid NOT NULL REFERENCES public.chefs(id) ON DELETE CASCADE,
  dish_id uuid REFERENCES public.dishes(id) ON DELETE SET NULL,
  dish_name text NOT NULL,
  unit_price integer,
  qty integer NOT NULL DEFAULT 1,
  customer_name text NOT NULL,
  phone text NOT NULL,
  address text NOT NULL,
  notes text,
  preferred_time text,
  status text NOT NULL DEFAULT 'Requested',
  food_total integer,
  delivery_charge integer,
  eta_text text,
  admin_note text,
  confirmed_at timestamptz,
  delivered_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT discover_orders_status_chk CHECK (status IN ('Requested','Confirmed','Preparing','Out for Delivery','Delivered','Cancelled')),
  CONSTRAINT discover_orders_qty_chk CHECK (qty > 0 AND qty <= 100)
);

GRANT SELECT, INSERT, UPDATE ON public.discover_orders TO authenticated;
GRANT ALL ON public.discover_orders TO service_role;

ALTER TABLE public.discover_orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Customers see own discover orders" ON public.discover_orders;
CREATE POLICY "Customers see own discover orders" ON public.discover_orders
  FOR SELECT TO authenticated
  USING (customer_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Customers create own discover orders" ON public.discover_orders;
CREATE POLICY "Customers create own discover orders" ON public.discover_orders
  FOR INSERT TO authenticated
  WITH CHECK (customer_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Customers update own discover orders" ON public.discover_orders;
CREATE POLICY "Customers update own discover orders" ON public.discover_orders
  FOR UPDATE TO authenticated
  USING (customer_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (customer_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins delete discover orders" ON public.discover_orders;
CREATE POLICY "Admins delete discover orders" ON public.discover_orders
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE OR REPLACE FUNCTION public.discover_orders_guard_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF current_setting('request.jwt.claims', true)::jsonb->>'role' = 'service_role' THEN RETURN NEW; END IF;
  IF public.has_role(auth.uid(), 'admin'::app_role) THEN RETURN NEW; END IF;

  NEW.status := 'Requested';
  NEW.food_total := NULL;
  NEW.delivery_charge := NULL;
  NEW.eta_text := NULL;
  NEW.admin_note := NULL;
  NEW.confirmed_at := NULL;
  NEW.delivered_at := NULL;
  NEW.cancelled_at := NULL;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS discover_orders_guard_insert ON public.discover_orders;
CREATE TRIGGER discover_orders_guard_insert
  BEFORE INSERT ON public.discover_orders
  FOR EACH ROW EXECUTE FUNCTION public.discover_orders_guard_insert();

CREATE OR REPLACE FUNCTION public.discover_orders_guard_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF current_setting('request.jwt.claims', true)::jsonb->>'role' = 'service_role' THEN RETURN NEW; END IF;
  IF public.has_role(auth.uid(), 'admin'::app_role) THEN RETURN NEW; END IF;

  -- Customers may only cancel their own pending request; nothing else changes.
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status <> 'Cancelled' THEN
    RAISE EXCEPTION 'Customers can only cancel a discover request';
  END IF;
  IF NEW.food_total IS DISTINCT FROM OLD.food_total
     OR NEW.delivery_charge IS DISTINCT FROM OLD.delivery_charge
     OR NEW.unit_price IS DISTINCT FROM OLD.unit_price
     OR NEW.eta_text IS DISTINCT FROM OLD.eta_text
     OR NEW.admin_note IS DISTINCT FROM OLD.admin_note
     OR NEW.chef_id IS DISTINCT FROM OLD.chef_id
     OR NEW.dish_id IS DISTINCT FROM OLD.dish_id
     OR NEW.customer_id IS DISTINCT FROM OLD.customer_id
     OR NEW.confirmed_at IS DISTINCT FROM OLD.confirmed_at
     OR NEW.delivered_at IS DISTINCT FROM OLD.delivered_at
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
  THEN
    RAISE EXCEPTION 'Only admins can change pricing or fulfilment fields on a discover request';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS discover_orders_guard_update ON public.discover_orders;
CREATE TRIGGER discover_orders_guard_update
  BEFORE UPDATE ON public.discover_orders
  FOR EACH ROW EXECUTE FUNCTION public.discover_orders_guard_update();

DROP TRIGGER IF EXISTS discover_orders_touch ON public.discover_orders;
CREATE TRIGGER discover_orders_touch
  BEFORE UPDATE ON public.discover_orders
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX IF NOT EXISTS discover_orders_customer_idx ON public.discover_orders (customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS discover_orders_chef_idx ON public.discover_orders (chef_id, created_at DESC);

-- 4) Claim kitchen requests
CREATE TABLE IF NOT EXISTS public.discover_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chef_id uuid NOT NULL REFERENCES public.chefs(id) ON DELETE CASCADE,
  user_id uuid,
  name text NOT NULL,
  phone text NOT NULL,
  email text NOT NULL,
  proof_url text,
  proof_note text,
  status text NOT NULL DEFAULT 'pending',
  admin_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT discover_claims_status_chk CHECK (status IN ('pending','approved','rejected'))
);

GRANT SELECT, INSERT ON public.discover_claims TO authenticated;
GRANT UPDATE ON public.discover_claims TO authenticated;
GRANT ALL ON public.discover_claims TO service_role;

ALTER TABLE public.discover_claims ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Claimants see own claims" ON public.discover_claims;
CREATE POLICY "Claimants see own claims" ON public.discover_claims
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Anyone signed in can claim" ON public.discover_claims;
CREATE POLICY "Anyone signed in can claim" ON public.discover_claims
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins manage claims" ON public.discover_claims;
CREATE POLICY "Admins manage claims" ON public.discover_claims
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

DROP TRIGGER IF EXISTS discover_claims_touch ON public.discover_claims;
CREATE TRIGGER discover_claims_touch
  BEFORE UPDATE ON public.discover_claims
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 5) Discover analytics events
CREATE TABLE IF NOT EXISTS public.discover_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chef_id uuid REFERENCES public.chefs(id) ON DELETE CASCADE,
  dish_id uuid REFERENCES public.dishes(id) ON DELETE SET NULL,
  user_id uuid,
  event text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT discover_events_event_chk CHECK (event IN ('profile_view','request_click','request_submitted','request_confirmed','request_cancelled','order_completed'))
);

GRANT INSERT ON public.discover_events TO anon, authenticated;
GRANT SELECT ON public.discover_events TO authenticated;
GRANT ALL ON public.discover_events TO service_role;

ALTER TABLE public.discover_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can log discover events" ON public.discover_events;
CREATE POLICY "Anyone can log discover events" ON public.discover_events
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admins read discover events" ON public.discover_events;
CREATE POLICY "Admins read discover events" ON public.discover_events
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX IF NOT EXISTS discover_events_chef_idx ON public.discover_events (chef_id, event);

-- 6) Live updates for discover requests
ALTER PUBLICATION supabase_realtime ADD TABLE public.discover_orders;