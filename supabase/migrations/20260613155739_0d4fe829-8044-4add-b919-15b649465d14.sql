
-- 1. Orders: drop unused customer-update policy. Customers create orders with payment fields server-side; they never update orders from the client.
DROP POLICY IF EXISTS "Customers update own order payment" ON public.orders;

-- 2. Order groups: defense-in-depth column-level revokes.
--    The trigger restrict_order_group_updates already blocks these, but we add
--    column-level grant restrictions so the role itself cannot touch them.
--    Admin writes to chef_earning / rider_earning now go through the
--    adminSaveOrderGroupEarningsFn server function which uses the service role.
REVOKE UPDATE (chef_earning, rider_earning, delivery_otp, subtotal, order_id, chef_id)
  ON public.order_groups FROM authenticated;

-- 3. founding_share_visits: chefs no longer read raw tracking identifiers.
DROP POLICY IF EXISTS "Chefs view own founding visits" ON public.founding_share_visits;
