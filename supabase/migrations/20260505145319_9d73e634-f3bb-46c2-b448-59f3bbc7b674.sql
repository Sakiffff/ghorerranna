
-- Break circular RLS between orders and order_groups using SECURITY DEFINER helpers

CREATE OR REPLACE FUNCTION public.is_chef_for_order(_order_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM order_groups og
    JOIN chefs c ON c.id = og.chef_id
    WHERE og.order_id = _order_id AND c.user_id = _user_id
  )
$$;

CREATE OR REPLACE FUNCTION public.is_customer_of_order(_order_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM orders o
    WHERE o.id = _order_id AND o.customer_id = _user_id
  )
$$;

-- Replace the recursive policy on orders
DROP POLICY IF EXISTS "Chefs see orders for their dishes" ON public.orders;
CREATE POLICY "Chefs see orders for their dishes"
ON public.orders
FOR SELECT
USING (public.is_chef_for_order(id, auth.uid()));

-- Replace recursive policies on order_groups that subquery orders
DROP POLICY IF EXISTS "Customers see own order groups" ON public.order_groups;
CREATE POLICY "Customers see own order groups"
ON public.order_groups
FOR SELECT
USING (public.is_customer_of_order(order_id, auth.uid()));

DROP POLICY IF EXISTS "Customers create order groups for own orders" ON public.order_groups;
CREATE POLICY "Customers create order groups for own orders"
ON public.order_groups
FOR INSERT
WITH CHECK (public.is_customer_of_order(order_id, auth.uid()));

-- Same fix for order_items which also crosses orders <-> order_groups
DROP POLICY IF EXISTS "Customers see own order items" ON public.order_items;
CREATE POLICY "Customers see own order items"
ON public.order_items
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM order_groups og
    WHERE og.id = order_items.group_id
      AND public.is_customer_of_order(og.order_id, auth.uid())
  )
);

DROP POLICY IF EXISTS "Customers create order items for own orders" ON public.order_items;
CREATE POLICY "Customers create order items for own orders"
ON public.order_items
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM order_groups og
    WHERE og.id = order_items.group_id
      AND public.is_customer_of_order(og.order_id, auth.uid())
  )
);
