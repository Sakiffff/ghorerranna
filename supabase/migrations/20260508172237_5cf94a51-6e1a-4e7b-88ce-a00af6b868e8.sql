DROP POLICY IF EXISTS "Chefs are viewable by everyone" ON public.chefs;
CREATE POLICY "Chefs are viewable by everyone" ON public.chefs FOR SELECT USING (
  (disabled = false) OR has_role(auth.uid(), 'admin'::app_role) OR (auth.uid() = user_id)
);