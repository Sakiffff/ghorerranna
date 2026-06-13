
-- 1. Columns
ALTER TABLE public.chefs
  ADD COLUMN IF NOT EXISTS referral_code text,
  ADD COLUMN IF NOT EXISTS referred_by uuid REFERENCES public.chefs(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS referral_code_used text,
  ADD COLUMN IF NOT EXISTS valid_referral_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS reward_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS reward_marked_at timestamptz,
  ADD COLUMN IF NOT EXISTS reward_marked_by uuid;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chefs_reward_status_check'
  ) THEN
    ALTER TABLE public.chefs
      ADD CONSTRAINT chefs_reward_status_check
      CHECK (reward_status IN ('pending','eligible','rewarded'));
  END IF;
END $$;

-- 2. Generator
CREATE OR REPLACE FUNCTION public.generate_chef_referral_code(_name text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  prefix text;
  cleaned text;
  n int := 1;
  candidate text;
BEGIN
  cleaned := upper(regexp_replace(coalesce(_name,''), '[^A-Za-z]', '', 'g'));
  IF length(cleaned) >= 2 THEN
    prefix := substr(cleaned, 1, 2);
  ELSIF length(cleaned) = 1 THEN
    prefix := cleaned || 'X';
  ELSE
    prefix := 'CH';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('chef_ref_' || prefix));

  SELECT COALESCE(MAX(
    NULLIF(regexp_replace(substring(referral_code from length(prefix)+1), '\D', '', 'g'), '')::int
  ), 0) + 1 INTO n
  FROM public.chefs
  WHERE referral_code LIKE prefix || '%';

  LOOP
    candidate := prefix || n::text;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.chefs WHERE referral_code = candidate);
    n := n + 1;
  END LOOP;
  RETURN candidate;
END;
$$;

-- 3. BEFORE INSERT trigger to assign code + resolve referred_by
CREATE OR REPLACE FUNCTION public.chef_assign_referral_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  ref_chef_id uuid;
BEGIN
  IF NEW.referral_code IS NULL OR NEW.referral_code = '' THEN
    NEW.referral_code := public.generate_chef_referral_code(NEW.name);
  END IF;
  IF NEW.referred_by IS NULL AND NEW.referral_code_used IS NOT NULL AND NEW.referral_code_used <> '' THEN
    SELECT id INTO ref_chef_id
    FROM public.chefs
    WHERE upper(referral_code) = upper(NEW.referral_code_used)
      AND user_id <> NEW.user_id
    LIMIT 1;
    IF ref_chef_id IS NOT NULL THEN
      NEW.referred_by := ref_chef_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_chef_assign_referral_code ON public.chefs;
CREATE TRIGGER trg_chef_assign_referral_code
BEFORE INSERT ON public.chefs
FOR EACH ROW EXECUTE FUNCTION public.chef_assign_referral_code();

-- 4. Recompute referrer count + reward eligibility
CREATE OR REPLACE FUNCTION public.recompute_referrer_counts(_referrer_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count int;
  v_status text;
  v_name text;
  v_code text;
BEGIN
  IF _referrer_id IS NULL THEN RETURN; END IF;
  SELECT COUNT(*) INTO v_count
  FROM public.chefs c
  WHERE c.referred_by = _referrer_id
    AND c.verified = true
    AND c.user_id <> (SELECT user_id FROM public.chefs WHERE id = _referrer_id);

  UPDATE public.chefs
     SET valid_referral_count = v_count
   WHERE id = _referrer_id;

  SELECT reward_status, name, referral_code
    INTO v_status, v_name, v_code
  FROM public.chefs WHERE id = _referrer_id;

  IF v_count >= 5 AND v_status = 'pending' THEN
    UPDATE public.chefs
       SET reward_status = 'eligible'
     WHERE id = _referrer_id;

    INSERT INTO public.notifications (user_id, title, body, link)
    SELECT ur.user_id,
           'Referral reward eligible',
           v_name || ' (' || v_code || ') reached 5 valid referrals — eligible for Aarong gift',
           '/admin'
    FROM public.user_roles ur
    WHERE ur.role = 'admin'::app_role;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.chef_referral_recompute_trigger()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.recompute_referrer_counts(NEW.referred_by);
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.referred_by IS DISTINCT FROM OLD.referred_by THEN
      PERFORM public.recompute_referrer_counts(OLD.referred_by);
      PERFORM public.recompute_referrer_counts(NEW.referred_by);
    ELSIF NEW.verified IS DISTINCT FROM OLD.verified THEN
      PERFORM public.recompute_referrer_counts(NEW.referred_by);
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public.recompute_referrer_counts(OLD.referred_by);
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_chef_referral_recompute ON public.chefs;
CREATE TRIGGER trg_chef_referral_recompute
AFTER INSERT OR UPDATE OF verified, referred_by OR DELETE ON public.chefs
FOR EACH ROW EXECUTE FUNCTION public.chef_referral_recompute_trigger();

-- 5. Backfill referral codes for existing chefs
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT id, name FROM public.chefs WHERE referral_code IS NULL ORDER BY created_at LOOP
    UPDATE public.chefs
       SET referral_code = public.generate_chef_referral_code(r.name)
     WHERE id = r.id;
  END LOOP;
END $$;

-- Unique constraint after backfill
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chefs_referral_code_key'
  ) THEN
    ALTER TABLE public.chefs ADD CONSTRAINT chefs_referral_code_key UNIQUE (referral_code);
  END IF;
END $$;
