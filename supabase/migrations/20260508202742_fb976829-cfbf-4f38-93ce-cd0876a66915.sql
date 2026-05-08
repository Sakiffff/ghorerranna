
-- 1. Drop ledger triggers/functions and tables
DROP FUNCTION IF EXISTS public.on_payment_paid() CASCADE;
DROP FUNCTION IF EXISTS public.on_group_delivered() CASCADE;
DROP FUNCTION IF EXISTS public.on_chef_payout_paid() CASCADE;
DROP FUNCTION IF EXISTS public.on_rider_payout_paid() CASCADE;
DROP FUNCTION IF EXISTS public.post_group_earnings(uuid, uuid, text) CASCADE;
DROP FUNCTION IF EXISTS public.wallet_balance(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.get_or_create_wallet(wallet_owner_type, uuid) CASCADE;
DROP FUNCTION IF EXISTS public.ensure_chef_wallet() CASCADE;
DROP FUNCTION IF EXISTS public.ensure_rider_wallet() CASCADE;

DROP TABLE IF EXISTS public.wallet_ledger CASCADE;
DROP TABLE IF EXISTS public.wallets CASCADE;
DROP TABLE IF EXISTS public.payments CASCADE;
DROP TABLE IF EXISTS public.pending_orders CASCADE;

DROP TYPE IF EXISTS public.ledger_status CASCADE;
DROP TYPE IF EXISTS public.wallet_owner_type CASCADE;
DROP TYPE IF EXISTS public.ledger_type CASCADE;
DROP TYPE IF EXISTS public.ledger_category CASCADE;

-- 2. Add manual bKash columns to orders
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS bkash_sender_number text,
  ADD COLUMN IF NOT EXISTS bkash_trx_id text,
  ADD COLUMN IF NOT EXISTS payment_submitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS payment_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS payment_verified_by uuid,
  ADD COLUMN IF NOT EXISTS chef_earning integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rider_earning integer NOT NULL DEFAULT 0;

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_payment_status_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_payment_status_check
  CHECK (payment_status IN ('pending','paid','rejected'));

CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON public.orders(payment_status);

-- 3. Add platform bKash number to finance config
ALTER TABLE public.admin_finance_config
  ADD COLUMN IF NOT EXISTS platform_bkash_number text NOT NULL DEFAULT '01700000000';

-- Make sure singleton row exists
INSERT INTO public.admin_finance_config (id) VALUES (true) ON CONFLICT DO NOTHING;

-- 4. RLS: customers update their own order payment fields; admins update all
DROP POLICY IF EXISTS "Customers update own order payment" ON public.orders;
CREATE POLICY "Customers update own order payment"
ON public.orders FOR UPDATE
USING (auth.uid() = customer_id)
WITH CHECK (auth.uid() = customer_id);

DROP POLICY IF EXISTS "Admins update any order" ON public.orders;
CREATE POLICY "Admins update any order"
ON public.orders FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
