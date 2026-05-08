
-- =========================================================
-- 1. Wallets (no balance column — derived from ledger only)
-- =========================================================
CREATE TYPE public.wallet_owner_type AS ENUM ('chef', 'rider', 'platform');

CREATE TABLE public.wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_type public.wallet_owner_type NOT NULL,
  owner_id uuid,  -- NULL for platform wallet (singleton)
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_type, owner_id)
);

-- Singleton platform wallet
INSERT INTO public.wallets (owner_type, owner_id) VALUES ('platform', NULL);

-- Backfill chef and rider wallets
INSERT INTO public.wallets (owner_type, owner_id)
  SELECT 'chef', id FROM public.chefs ON CONFLICT DO NOTHING;
INSERT INTO public.wallets (owner_type, owner_id)
  SELECT 'rider', id FROM public.riders ON CONFLICT DO NOTHING;

ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view all wallets" ON public.wallets FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Chefs view own wallet" ON public.wallets FOR SELECT
  USING (owner_type = 'chef' AND EXISTS (SELECT 1 FROM public.chefs c WHERE c.id = owner_id AND c.user_id = auth.uid()));
CREATE POLICY "Riders view own wallet" ON public.wallets FOR SELECT
  USING (owner_type = 'rider' AND EXISTS (SELECT 1 FROM public.riders r WHERE r.id = owner_id AND r.user_id = auth.uid()));

-- =========================================================
-- 2. Wallet ledger (immutable, append-only)
-- =========================================================
CREATE TYPE public.ledger_entry_type AS ENUM ('credit', 'debit');
CREATE TYPE public.ledger_category AS ENUM (
  'chef_earning', 'rider_earning', 'platform_commission', 'platform_fee',
  'refund', 'withdrawal', 'cod_collection', 'cod_settlement', 'adjustment'
);
CREATE TYPE public.ledger_status AS ENUM ('pending', 'confirmed', 'reversed');

CREATE TABLE public.wallet_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id uuid NOT NULL REFERENCES public.wallets(id),
  type public.ledger_entry_type NOT NULL,
  amount integer NOT NULL CHECK (amount > 0),
  category public.ledger_category NOT NULL,
  reference_id text NOT NULL,
  order_id uuid,
  group_id uuid,
  payment_id uuid,
  payout_id uuid,
  status public.ledger_status NOT NULL DEFAULT 'confirmed',
  memo text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (reference_id)
);

CREATE INDEX idx_ledger_wallet ON public.wallet_ledger(wallet_id);
CREATE INDEX idx_ledger_order ON public.wallet_ledger(order_id);
CREATE INDEX idx_ledger_category ON public.wallet_ledger(category);

ALTER TABLE public.wallet_ledger ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view all ledger" ON public.wallet_ledger FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Chefs view own ledger" ON public.wallet_ledger FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.wallets w JOIN public.chefs c ON c.id = w.owner_id
    WHERE w.id = wallet_ledger.wallet_id AND w.owner_type = 'chef' AND c.user_id = auth.uid()
  ));
CREATE POLICY "Riders view own ledger" ON public.wallet_ledger FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.wallets w JOIN public.riders r ON r.id = w.owner_id
    WHERE w.id = wallet_ledger.wallet_id AND w.owner_type = 'rider' AND r.user_id = auth.uid()
  ));
-- No INSERT/UPDATE/DELETE policies → only SECURITY DEFINER functions write entries.

-- =========================================================
-- 3. Finance config (admin-tunable commission)
-- =========================================================
CREATE TABLE public.admin_finance_config (
  id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
  commission_pct numeric(5,2) NOT NULL DEFAULT 15.00,
  platform_fee integer NOT NULL DEFAULT 9,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.admin_finance_config (id) VALUES (true);

ALTER TABLE public.admin_finance_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads finance config" ON public.admin_finance_config FOR SELECT USING (true);
CREATE POLICY "Admins manage finance config" ON public.admin_finance_config FOR ALL
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- =========================================================
-- 4. Helpers
-- =========================================================
CREATE OR REPLACE FUNCTION public.wallet_balance(_wallet_id uuid)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(SUM(CASE WHEN type = 'credit' THEN amount ELSE -amount END), 0)::integer
  FROM public.wallet_ledger
  WHERE wallet_id = _wallet_id AND status = 'confirmed';
$$;

CREATE OR REPLACE FUNCTION public.get_or_create_wallet(_owner_type wallet_owner_type, _owner_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE wid uuid;
BEGIN
  SELECT id INTO wid FROM public.wallets
   WHERE owner_type = _owner_type
     AND ((_owner_id IS NULL AND owner_id IS NULL) OR owner_id = _owner_id);
  IF wid IS NULL THEN
    INSERT INTO public.wallets (owner_type, owner_id) VALUES (_owner_type, _owner_id) RETURNING id INTO wid;
  END IF;
  RETURN wid;
END $$;

-- Auto-create wallets on chef/rider signup
CREATE OR REPLACE FUNCTION public.ensure_chef_wallet() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.get_or_create_wallet('chef'::wallet_owner_type, NEW.id);
  RETURN NEW;
END $$;
CREATE TRIGGER trg_chef_wallet AFTER INSERT ON public.chefs
  FOR EACH ROW EXECUTE FUNCTION public.ensure_chef_wallet();

CREATE OR REPLACE FUNCTION public.ensure_rider_wallet() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.get_or_create_wallet('rider'::wallet_owner_type, NEW.id);
  RETURN NEW;
END $$;
CREATE TRIGGER trg_rider_wallet AFTER INSERT ON public.riders
  FOR EACH ROW EXECUTE FUNCTION public.ensure_rider_wallet();

-- =========================================================
-- 5. Splitter — credits all parties for one order_group
-- =========================================================
CREATE OR REPLACE FUNCTION public.post_group_earnings(_group_id uuid, _payment_id uuid, _ref_prefix text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  g RECORD;
  o RECORD;
  cfg RECORD;
  commission_amt integer;
  chef_net integer;
  rider_share integer;
  chef_w uuid;
  rider_w uuid;
  platform_w uuid;
  group_count integer;
BEGIN
  SELECT * INTO g FROM public.order_groups WHERE id = _group_id;
  IF NOT FOUND THEN RETURN; END IF;
  SELECT * INTO o FROM public.orders WHERE id = g.order_id;
  IF NOT FOUND THEN RETURN; END IF;
  SELECT * INTO cfg FROM public.admin_finance_config WHERE id = true;

  commission_amt := ROUND(g.subtotal * cfg.commission_pct / 100.0)::integer;
  chef_net := g.subtotal - commission_amt;

  -- Split delivery fee + platform fee across multiple groups in same order
  SELECT COUNT(*) INTO group_count FROM public.order_groups WHERE order_id = o.id;
  IF group_count < 1 THEN group_count := 1; END IF;
  rider_share := ROUND(o.delivery_fee::numeric / group_count)::integer;

  chef_w := public.get_or_create_wallet('chef'::wallet_owner_type, g.chef_id);
  platform_w := public.get_or_create_wallet('platform'::wallet_owner_type, NULL);

  -- Chef earning
  IF chef_net > 0 THEN
    INSERT INTO public.wallet_ledger (wallet_id, type, amount, category, reference_id, order_id, group_id, payment_id, memo)
    VALUES (chef_w, 'credit', chef_net, 'chef_earning', _ref_prefix || ':chef:' || _group_id, o.id, _group_id, _payment_id,
      'Order earning (subtotal − ' || cfg.commission_pct || '% commission)')
    ON CONFLICT (reference_id) DO NOTHING;
  END IF;

  -- Platform commission
  IF commission_amt > 0 THEN
    INSERT INTO public.wallet_ledger (wallet_id, type, amount, category, reference_id, order_id, group_id, payment_id, memo)
    VALUES (platform_w, 'credit', commission_amt, 'platform_commission', _ref_prefix || ':comm:' || _group_id, o.id, _group_id, _payment_id,
      cfg.commission_pct || '% commission on group')
    ON CONFLICT (reference_id) DO NOTHING;
  END IF;

  -- Rider earning (only if rider assigned)
  IF g.rider_id IS NOT NULL AND rider_share > 0 THEN
    rider_w := public.get_or_create_wallet('rider'::wallet_owner_type, g.rider_id);
    INSERT INTO public.wallet_ledger (wallet_id, type, amount, category, reference_id, order_id, group_id, payment_id, memo)
    VALUES (rider_w, 'credit', rider_share, 'rider_earning', _ref_prefix || ':rider:' || _group_id, o.id, _group_id, _payment_id,
      'Delivery fee')
    ON CONFLICT (reference_id) DO NOTHING;
  END IF;
END $$;

-- =========================================================
-- 6. Trigger: payment paid → post earnings for every group in the order
-- =========================================================
CREATE OR REPLACE FUNCTION public.on_payment_paid() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  g RECORD;
  cfg RECORD;
  platform_w uuid;
  o RECORD;
BEGIN
  IF NEW.status <> 'paid' OR NEW.order_id IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.status = 'paid' THEN RETURN NEW; END IF;

  SELECT * INTO o FROM public.orders WHERE id = NEW.order_id;
  IF NOT FOUND THEN RETURN NEW; END IF;
  SELECT * INTO cfg FROM public.admin_finance_config WHERE id = true;
  platform_w := public.get_or_create_wallet('platform'::wallet_owner_type, NULL);

  -- Per-group splits
  FOR g IN SELECT id FROM public.order_groups WHERE order_id = NEW.order_id LOOP
    PERFORM public.post_group_earnings(g.id, NEW.id, 'pay:' || NEW.id);
  END LOOP;

  -- Platform fee (single, per order)
  IF COALESCE(o.platform_fee, 0) > 0 THEN
    INSERT INTO public.wallet_ledger (wallet_id, type, amount, category, reference_id, order_id, payment_id, memo)
    VALUES (platform_w, 'credit', o.platform_fee, 'platform_fee', 'pay:' || NEW.id || ':pfee', o.id, NEW.id, 'Platform fee')
    ON CONFLICT (reference_id) DO NOTHING;
  END IF;

  RETURN NEW;
END $$;

CREATE TRIGGER trg_payment_paid_to_ledger
  AFTER INSERT OR UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.on_payment_paid();

-- =========================================================
-- 7. Trigger: COD order delivered → post earnings (no payment row)
-- =========================================================
CREATE OR REPLACE FUNCTION public.on_group_delivered() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  o RECORD;
  cfg RECORD;
  platform_w uuid;
  pfee_already boolean;
BEGIN
  IF NEW.status <> 'Delivered'::order_status THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.status = 'Delivered'::order_status THEN RETURN NEW; END IF;

  SELECT * INTO o FROM public.orders WHERE id = NEW.order_id;
  IF NOT FOUND THEN RETURN NEW; END IF;

  -- Only auto-post for COD; online payments are posted by on_payment_paid
  IF o.delivery_method <> 'cod' THEN RETURN NEW; END IF;

  SELECT * INTO cfg FROM public.admin_finance_config WHERE id = true;
  platform_w := public.get_or_create_wallet('platform'::wallet_owner_type, NULL);

  PERFORM public.post_group_earnings(NEW.id, NULL, 'cod:' || o.id);

  -- Platform fee once per order
  SELECT EXISTS (SELECT 1 FROM public.wallet_ledger WHERE reference_id = 'cod:' || o.id || ':pfee') INTO pfee_already;
  IF NOT pfee_already AND COALESCE(o.platform_fee, 0) > 0 THEN
    INSERT INTO public.wallet_ledger (wallet_id, type, amount, category, reference_id, order_id, memo)
    VALUES (platform_w, 'credit', o.platform_fee, 'platform_fee', 'cod:' || o.id || ':pfee', o.id, 'Platform fee (COD)')
    ON CONFLICT (reference_id) DO NOTHING;
  END IF;

  RETURN NEW;
END $$;

CREATE TRIGGER trg_group_delivered_to_ledger
  AFTER UPDATE ON public.order_groups
  FOR EACH ROW EXECUTE FUNCTION public.on_group_delivered();

-- =========================================================
-- 8. Trigger: payout paid → debit wallet
-- =========================================================
CREATE OR REPLACE FUNCTION public.on_chef_payout_paid() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE w uuid;
BEGIN
  IF NEW.status <> 'paid' THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.status = 'paid' THEN RETURN NEW; END IF;
  w := public.get_or_create_wallet('chef'::wallet_owner_type, NEW.chef_id);
  INSERT INTO public.wallet_ledger (wallet_id, type, amount, category, reference_id, payout_id, memo)
  VALUES (w, 'debit', NEW.amount, 'withdrawal', 'chef-payout:' || NEW.id, NEW.id,
    'Withdrawal to ' || NEW.bkash_number || COALESCE(' (TrxID ' || NEW.bkash_trx_id || ')', ''))
  ON CONFLICT (reference_id) DO NOTHING;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_chef_payout_paid AFTER INSERT OR UPDATE ON public.chef_payout_requests
  FOR EACH ROW EXECUTE FUNCTION public.on_chef_payout_paid();

CREATE OR REPLACE FUNCTION public.on_rider_payout_paid() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE w uuid;
BEGIN
  IF NEW.status <> 'paid' THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.status = 'paid' THEN RETURN NEW; END IF;
  w := public.get_or_create_wallet('rider'::wallet_owner_type, NEW.rider_id);
  INSERT INTO public.wallet_ledger (wallet_id, type, amount, category, reference_id, payout_id, memo)
  VALUES (w, 'debit', NEW.amount, 'withdrawal', 'rider-payout:' || NEW.id, NEW.id,
    'Withdrawal to ' || NEW.bkash_number || COALESCE(' (TrxID ' || NEW.bkash_trx_id || ')', ''))
  ON CONFLICT (reference_id) DO NOTHING;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_rider_payout_paid AFTER INSERT OR UPDATE ON public.rider_payouts
  FOR EACH ROW EXECUTE FUNCTION public.on_rider_payout_paid();

-- =========================================================
-- 9. Backfill: post earnings for already-delivered orders
-- =========================================================
DO $$
DECLARE g RECORD; pay RECORD;
BEGIN
  -- Online (paid via SSL) — use existing payments rows
  FOR pay IN SELECT * FROM public.payments WHERE status = 'paid' AND order_id IS NOT NULL LOOP
    FOR g IN SELECT id FROM public.order_groups WHERE order_id = pay.order_id LOOP
      PERFORM public.post_group_earnings(g.id, pay.id, 'backfill-pay:' || pay.id);
    END LOOP;
    INSERT INTO public.wallet_ledger (wallet_id, type, amount, category, reference_id, order_id, payment_id, memo)
      SELECT public.get_or_create_wallet('platform'::wallet_owner_type, NULL),
             'credit', o.platform_fee, 'platform_fee',
             'backfill-pay:' || pay.id || ':pfee', o.id, pay.id, 'Platform fee (backfill)'
      FROM public.orders o WHERE o.id = pay.order_id AND o.platform_fee > 0
    ON CONFLICT (reference_id) DO NOTHING;
  END LOOP;

  -- COD delivered orders
  FOR g IN
    SELECT og.id, og.order_id FROM public.order_groups og
    JOIN public.orders o ON o.id = og.order_id
    WHERE og.status = 'Delivered'::order_status AND o.delivery_method = 'cod'
  LOOP
    PERFORM public.post_group_earnings(g.id, NULL, 'backfill-cod:' || g.order_id);
  END LOOP;

  INSERT INTO public.wallet_ledger (wallet_id, type, amount, category, reference_id, order_id, memo)
    SELECT public.get_or_create_wallet('platform'::wallet_owner_type, NULL),
           'credit', o.platform_fee, 'platform_fee',
           'backfill-cod:' || o.id || ':pfee', o.id, 'Platform fee (backfill COD)'
    FROM public.orders o
    WHERE o.delivery_method = 'cod' AND o.platform_fee > 0
      AND EXISTS (SELECT 1 FROM public.order_groups og WHERE og.order_id = o.id AND og.status = 'Delivered'::order_status)
  ON CONFLICT (reference_id) DO NOTHING;

  -- Existing paid payouts → debit
  INSERT INTO public.wallet_ledger (wallet_id, type, amount, category, reference_id, payout_id, memo)
    SELECT public.get_or_create_wallet('chef'::wallet_owner_type, cpr.chef_id),
           'debit', cpr.amount, 'withdrawal', 'chef-payout:' || cpr.id, cpr.id, 'Backfill withdrawal'
    FROM public.chef_payout_requests cpr WHERE cpr.status = 'paid'
  ON CONFLICT (reference_id) DO NOTHING;

  INSERT INTO public.wallet_ledger (wallet_id, type, amount, category, reference_id, payout_id, memo)
    SELECT public.get_or_create_wallet('rider'::wallet_owner_type, rp.rider_id),
           'debit', rp.amount, 'withdrawal', 'rider-payout:' || rp.id, rp.id, 'Backfill withdrawal'
    FROM public.rider_payouts rp WHERE rp.status = 'paid'
  ON CONFLICT (reference_id) DO NOTHING;
END $$;
