
ALTER TABLE public.order_groups
  ADD COLUMN IF NOT EXISTS chef_earning integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rider_earning integer NOT NULL DEFAULT 0;

-- Drop chef_earning/rider_earning from orders (we put them on groups instead)
ALTER TABLE public.orders DROP COLUMN IF EXISTS chef_earning;
ALTER TABLE public.orders DROP COLUMN IF EXISTS rider_earning;

-- Allow admins to update order_groups (to set earnings)
DROP POLICY IF EXISTS "Admins update any order group" ON public.order_groups;
CREATE POLICY "Admins update any order group"
ON public.order_groups FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
