
CREATE OR REPLACE FUNCTION public.chefs_block_protected_updates()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF current_setting('request.jwt.claims', true)::jsonb->>'role' = 'service_role' THEN
    RETURN NEW;
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin') THEN
    RETURN NEW;
  END IF;

  IF NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.verified IS DISTINCT FROM OLD.verified
     OR NEW.rating IS DISTINCT FROM OLD.rating
     OR NEW.rating_count IS DISTINCT FROM OLD.rating_count
     OR NEW.disabled IS DISTINCT FROM OLD.disabled
     OR NEW.founding_rank IS DISTINCT FROM OLD.founding_rank
     OR NEW.founding_unlocked IS DISTINCT FROM OLD.founding_unlocked
     OR NEW.founding_unlocked_at IS DISTINCT FROM OLD.founding_unlocked_at
     OR NEW.founding_share_code IS DISTINCT FROM OLD.founding_share_code
     OR NEW.founding_shared_at IS DISTINCT FROM OLD.founding_shared_at
     OR NEW.valid_referral_count IS DISTINCT FROM OLD.valid_referral_count
     OR NEW.reward_status IS DISTINCT FROM OLD.reward_status
     OR NEW.reward_marked_at IS DISTINCT FROM OLD.reward_marked_at
     OR NEW.reward_marked_by IS DISTINCT FROM OLD.reward_marked_by
     OR NEW.referred_by IS DISTINCT FROM OLD.referred_by
     OR NEW.referral_code IS DISTINCT FROM OLD.referral_code
     OR NEW.referral_code_used IS DISTINCT FROM OLD.referral_code_used
  THEN
    RAISE EXCEPTION 'Not allowed: protected columns on chefs can only be modified by admin or security-definer RPCs';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS chefs_block_protected_updates ON public.chefs;
CREATE TRIGGER chefs_block_protected_updates
BEFORE UPDATE ON public.chefs
FOR EACH ROW EXECUTE FUNCTION public.chefs_block_protected_updates();


CREATE OR REPLACE FUNCTION public.riders_block_protected_updates()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF current_setting('request.jwt.claims', true)::jsonb->>'role' = 'service_role' THEN
    RETURN NEW;
  END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin') THEN
    RETURN NEW;
  END IF;

  IF NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.verified IS DISTINCT FROM OLD.verified
     OR NEW.verified_at IS DISTINCT FROM OLD.verified_at
     OR NEW.tier IS DISTINCT FROM OLD.tier
     OR NEW.deliveries_done IS DISTINCT FROM OLD.deliveries_done
     OR NEW.gear_fund_collected IS DISTINCT FROM OLD.gear_fund_collected
     OR NEW.gear_unlocked IS DISTINCT FROM OLD.gear_unlocked
     OR NEW.rating IS DISTINCT FROM OLD.rating
  THEN
    RAISE EXCEPTION 'Not allowed: protected columns on riders can only be modified by admin or security-definer RPCs';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS riders_block_protected_updates ON public.riders;
CREATE TRIGGER riders_block_protected_updates
BEFORE UPDATE ON public.riders
FOR EACH ROW EXECUTE FUNCTION public.riders_block_protected_updates();


ALTER FUNCTION public.enqueue_email(text, jsonb)                       SET search_path = public;
ALTER FUNCTION public.read_email_batch(text, integer, integer)         SET search_path = public;
ALTER FUNCTION public.delete_email(text, bigint)                       SET search_path = public;
ALTER FUNCTION public.move_to_dlq(text, text, bigint, jsonb)           SET search_path = public;
