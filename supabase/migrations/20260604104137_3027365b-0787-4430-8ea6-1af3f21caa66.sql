CREATE OR REPLACE FUNCTION public.owns_chef(_chef_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.chefs
    WHERE id = _chef_id
      AND user_id = _user_id
  );
$$;

GRANT EXECUTE ON FUNCTION public.owns_chef(uuid, uuid) TO anon, authenticated;

DROP POLICY IF EXISTS "Chefs can manage own dishes" ON public.dishes;

CREATE POLICY "Chefs can add own dishes"
  ON public.dishes
  FOR INSERT
  TO authenticated
  WITH CHECK (public.owns_chef(chef_id, auth.uid()));

CREATE POLICY "Chefs can update own dishes"
  ON public.dishes
  FOR UPDATE
  TO authenticated
  USING (public.owns_chef(chef_id, auth.uid()))
  WITH CHECK (public.owns_chef(chef_id, auth.uid()));

CREATE POLICY "Chefs can delete own dishes"
  ON public.dishes
  FOR DELETE
  TO authenticated
  USING (public.owns_chef(chef_id, auth.uid()));