DROP POLICY IF EXISTS "Riders update own profile" ON public.riders;
CREATE POLICY "Riders update own profile"
ON public.riders
FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);