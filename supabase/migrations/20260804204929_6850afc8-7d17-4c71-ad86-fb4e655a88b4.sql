DROP POLICY IF EXISTS "Customer cancels own catering request" ON public.catering_requests;
CREATE POLICY "Customer cancels own catering request"
ON public.catering_requests
FOR UPDATE
TO authenticated
USING (customer_id = auth.uid())
WITH CHECK (
  customer_id = auth.uid()
  AND status = 'cancelled'::catering_request_status
);

DROP POLICY IF EXISTS "Customer cancels own plan request" ON public.meal_plan_requests;
CREATE POLICY "Customer cancels own plan request"
ON public.meal_plan_requests
FOR UPDATE
TO authenticated
USING (customer_id = auth.uid())
WITH CHECK (
  customer_id = auth.uid()
  AND status = 'cancelled'::meal_plan_request_status
);