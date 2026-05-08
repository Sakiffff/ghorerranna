
-- Pending orders: snapshot of cart/order intent before payment is verified
CREATE TABLE public.pending_orders (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tran_id TEXT NOT NULL UNIQUE,
  customer_id UUID NOT NULL,
  amount INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'BDT',
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  order_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.pending_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Customers view own pending orders"
  ON public.pending_orders FOR SELECT
  USING (auth.uid() = customer_id);
CREATE POLICY "Admins view all pending orders"
  ON public.pending_orders FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));
CREATE INDEX idx_pending_orders_customer ON public.pending_orders(customer_id);
CREATE INDEX idx_pending_orders_status ON public.pending_orders(status);

-- Payments ledger: every SSLCommerz attempt
CREATE TABLE public.payments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tran_id TEXT NOT NULL,
  val_id TEXT,
  bank_tran_id TEXT,
  customer_id UUID NOT NULL,
  order_id UUID,
  pending_order_id UUID,
  amount NUMERIC NOT NULL,
  store_amount NUMERIC,
  currency TEXT NOT NULL DEFAULT 'BDT',
  card_type TEXT,
  card_brand TEXT,
  status TEXT NOT NULL,
  raw JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Customers view own payments"
  ON public.payments FOR SELECT
  USING (auth.uid() = customer_id);
CREATE POLICY "Admins view all payments"
  ON public.payments FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));
CREATE INDEX idx_payments_tran ON public.payments(tran_id);
CREATE INDEX idx_payments_order ON public.payments(order_id);

-- Allow 'ssl' as a delivery_method value (stored as text already)
-- No schema change needed; existing column accepts any text.
