
CREATE TABLE public.dish_messages (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  dish_id uuid NOT NULL REFERENCES public.dishes(id) ON DELETE CASCADE,
  chef_id uuid NOT NULL REFERENCES public.chefs(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL,
  sender_id uuid NOT NULL,
  sender_role text NOT NULL CHECK (sender_role IN ('customer','chef')),
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_dish_messages_thread ON public.dish_messages (chef_id, customer_id, dish_id, created_at);
CREATE INDEX idx_dish_messages_customer ON public.dish_messages (customer_id, created_at DESC);

GRANT SELECT, INSERT ON public.dish_messages TO authenticated;
GRANT ALL ON public.dish_messages TO service_role;

ALTER TABLE public.dish_messages ENABLE ROW LEVEL SECURITY;

-- Customer can read their own threads
CREATE POLICY "Customer reads own dish messages"
  ON public.dish_messages FOR SELECT
  TO authenticated
  USING (auth.uid() = customer_id);

-- Chef (owner of chef row) can read messages addressed to them
CREATE POLICY "Chef reads own dish messages"
  ON public.dish_messages FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.chefs c WHERE c.id = chef_id AND c.user_id = auth.uid()));

-- Customer can insert as themselves
CREATE POLICY "Customer sends dish messages"
  ON public.dish_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = customer_id
    AND sender_id = auth.uid()
    AND sender_role = 'customer'
  );

-- Chef can insert as themselves on threads addressed to them
CREATE POLICY "Chef sends dish messages"
  ON public.dish_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND sender_role = 'chef'
    AND EXISTS (SELECT 1 FROM public.chefs c WHERE c.id = chef_id AND c.user_id = auth.uid())
  );

ALTER PUBLICATION supabase_realtime ADD TABLE public.dish_messages;
