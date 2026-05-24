-- 1) Restrict reviews SELECT to authenticated users only (still public among signed-in users).
DROP POLICY IF EXISTS "Reviews viewable by everyone" ON public.reviews;
CREATE POLICY "Reviews viewable by authenticated"
  ON public.reviews
  FOR SELECT
  TO authenticated
  USING (true);

-- 2) Chefs can read chat for their own order groups.
CREATE POLICY "Chefs read own order chat"
  ON public.order_messages
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.order_groups og
      JOIN public.chefs c ON c.id = og.chef_id
      WHERE og.id = order_messages.group_id
        AND c.user_id = auth.uid()
    )
  );

-- 3) Chefs can send chat on their own order groups.
CREATE POLICY "Chefs send on own order"
  ON public.order_messages
  FOR INSERT
  TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND sender_role = 'chef'
    AND EXISTS (
      SELECT 1
      FROM public.order_groups og
      JOIN public.chefs c ON c.id = og.chef_id
      WHERE og.id = order_messages.group_id
        AND c.user_id = auth.uid()
    )
  );
