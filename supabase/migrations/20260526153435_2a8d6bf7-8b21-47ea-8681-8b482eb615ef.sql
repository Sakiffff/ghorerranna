
-- Replace the broad ALL policy with operation-specific policies so riders cannot
-- delete shifts that have already started.
DROP POLICY IF EXISTS "Riders manage own shifts" ON public.rider_shifts;

CREATE POLICY "Riders view own shifts"
ON public.rider_shifts
FOR SELECT
USING (EXISTS (SELECT 1 FROM public.riders r WHERE r.id = rider_shifts.rider_id AND r.user_id = auth.uid()));

CREATE POLICY "Riders insert own shifts"
ON public.rider_shifts
FOR INSERT
WITH CHECK (EXISTS (SELECT 1 FROM public.riders r WHERE r.id = rider_shifts.rider_id AND r.user_id = auth.uid()));

CREATE POLICY "Riders update own shifts"
ON public.rider_shifts
FOR UPDATE
USING (EXISTS (SELECT 1 FROM public.riders r WHERE r.id = rider_shifts.rider_id AND r.user_id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM public.riders r WHERE r.id = rider_shifts.rider_id AND r.user_id = auth.uid()));

CREATE POLICY "Riders delete only future shifts"
ON public.rider_shifts
FOR DELETE
USING (
  EXISTS (SELECT 1 FROM public.riders r WHERE r.id = rider_shifts.rider_id AND r.user_id = auth.uid())
  AND start_at > now()
);
