
CREATE OR REPLACE FUNCTION public.chefs_force_insert_defaults()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF current_setting('app.allow_protected_update', true) = 'on' THEN RETURN NEW; END IF;
  IF current_setting('request.jwt.claims', true)::jsonb->>'role' = 'service_role' THEN RETURN NEW; END IF;
  IF public.has_role(auth.uid(), 'admin'::app_role) THEN RETURN NEW; END IF;

  NEW.verified := false;
  NEW.rating := 0;
  NEW.rating_count := 0;
  NEW.disabled := false;
  NEW.founding_rank := NULL;
  NEW.founding_unlocked := false;
  NEW.founding_unlocked_at := NULL;
  NEW.founding_shared_at := NULL;
  NEW.valid_referral_count := 0;
  NEW.reward_status := 'pending';
  NEW.reward_marked_at := NULL;
  NEW.reward_marked_by := NULL;
  RETURN NEW;
END;
$$;

-- Run after referral assignment so referred_by stays intact.
DROP TRIGGER IF EXISTS trg_chefs_force_insert_defaults ON public.chefs;
CREATE TRIGGER zz_chefs_force_insert_defaults
BEFORE INSERT ON public.chefs
FOR EACH ROW EXECUTE FUNCTION public.chefs_force_insert_defaults();
