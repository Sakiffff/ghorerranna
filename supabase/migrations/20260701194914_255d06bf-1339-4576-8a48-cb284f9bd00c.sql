
-- Attach the customer-update restriction trigger to daily_meal_orders
DROP TRIGGER IF EXISTS trg_restrict_customer_daily_meal_order_updates ON public.daily_meal_orders;
CREATE TRIGGER trg_restrict_customer_daily_meal_order_updates
BEFORE UPDATE ON public.daily_meal_orders
FOR EACH ROW EXECUTE FUNCTION public.restrict_customer_daily_meal_order_updates();

-- Allow customers and chefs to view rider row during active deliveries
DROP POLICY IF EXISTS "Customers and chefs view rider on active delivery" ON public.riders;
CREATE POLICY "Customers and chefs view rider on active delivery"
ON public.riders
FOR SELECT
TO authenticated
USING (public.user_can_see_rider(id, auth.uid()));
