
-- Chefs: add disabled flag
ALTER TABLE public.chefs ADD COLUMN IF NOT EXISTS disabled boolean NOT NULL DEFAULT false;

-- Update public-visibility policy: hide disabled chefs from non-admins
DROP POLICY IF EXISTS "Chefs are viewable by everyone" ON public.chefs;
CREATE POLICY "Chefs are viewable by everyone"
ON public.chefs FOR SELECT
USING (disabled = false OR public.has_role(auth.uid(), 'admin') OR auth.uid() = user_id);

-- Admin can update / delete any chef
CREATE POLICY "Admins can update any chef"
ON public.chefs FOR UPDATE
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete any chef"
ON public.chefs FOR DELETE
USING (public.has_role(auth.uid(), 'admin'));

-- Dishes: admin can update/delete any
CREATE POLICY "Admins can manage any dish"
ON public.dishes FOR ALL
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Orders: admin can view all
CREATE POLICY "Admins can view all orders"
ON public.orders FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can view all order_groups"
ON public.order_groups FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can view all order_items"
ON public.order_items FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

-- user_roles: admin can view/insert/delete any role, and existing self-view stays
CREATE POLICY "Admins can view all roles"
ON public.user_roles FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can assign any role"
ON public.user_roles FOR INSERT
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can remove roles"
ON public.user_roles FOR DELETE
USING (public.has_role(auth.uid(), 'admin'));

-- Disputes table
CREATE TABLE public.disputes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL,
  customer_id uuid NOT NULL,
  subject text NOT NULL,
  description text NOT NULL,
  status text NOT NULL DEFAULT 'open',
  admin_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.disputes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Customers create own disputes"
ON public.disputes FOR INSERT
WITH CHECK (auth.uid() = customer_id);

CREATE POLICY "Customers view own disputes"
ON public.disputes FOR SELECT
USING (auth.uid() = customer_id);

CREATE POLICY "Admins view all disputes"
ON public.disputes FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins update disputes"
ON public.disputes FOR UPDATE
USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER touch_disputes
BEFORE UPDATE ON public.disputes
FOR EACH ROW EXECUTE FUNCTION public.touch_order_group();

-- Index
CREATE INDEX idx_disputes_status ON public.disputes(status);
CREATE INDEX idx_disputes_customer ON public.disputes(customer_id);
