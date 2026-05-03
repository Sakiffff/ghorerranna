
CREATE TABLE IF NOT EXISTS public.order_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL,
  sender_id uuid NOT NULL,
  sender_role text NOT NULL CHECK (sender_role IN ('customer','rider','admin')),
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_order_messages_group ON public.order_messages(group_id, created_at);

ALTER TABLE public.order_messages ENABLE ROW LEVEL SECURITY;

-- Customers on their own order
CREATE POLICY "Customers read own order chat"
  ON public.order_messages FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.order_groups og
    JOIN public.orders o ON o.id = og.order_id
    WHERE og.id = order_messages.group_id AND o.customer_id = auth.uid()
  ));

CREATE POLICY "Customers send on own order"
  ON public.order_messages FOR INSERT
  WITH CHECK (
    sender_id = auth.uid() AND sender_role = 'customer'
    AND EXISTS (
      SELECT 1 FROM public.order_groups og
      JOIN public.orders o ON o.id = og.order_id
      WHERE og.id = order_messages.group_id AND o.customer_id = auth.uid()
    )
  );

-- Riders on assigned group
CREATE POLICY "Riders read assigned chat"
  ON public.order_messages FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.order_groups og
    JOIN public.riders r ON r.id = og.rider_id
    WHERE og.id = order_messages.group_id AND r.user_id = auth.uid()
  ));

CREATE POLICY "Riders send on assigned"
  ON public.order_messages FOR INSERT
  WITH CHECK (
    sender_id = auth.uid() AND sender_role = 'rider'
    AND EXISTS (
      SELECT 1 FROM public.order_groups og
      JOIN public.riders r ON r.id = og.rider_id
      WHERE og.id = order_messages.group_id AND r.user_id = auth.uid()
    )
  );

-- Admins
CREATE POLICY "Admins read all chat"
  ON public.order_messages FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins send chat"
  ON public.order_messages FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) AND sender_id = auth.uid() AND sender_role = 'admin');

ALTER PUBLICATION supabase_realtime ADD TABLE public.order_messages;
