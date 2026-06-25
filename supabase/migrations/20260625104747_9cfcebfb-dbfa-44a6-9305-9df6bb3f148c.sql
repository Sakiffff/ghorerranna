
CREATE OR REPLACE FUNCTION public.enforce_chef_payout_bkash_match()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  profile_bkash text;
BEGIN
  SELECT bkash_number INTO profile_bkash FROM public.chefs WHERE id = NEW.chef_id;
  IF profile_bkash IS NULL OR length(trim(profile_bkash)) = 0 THEN
    RAISE EXCEPTION 'Chef profile has no verified bKash number on file';
  END IF;
  IF NEW.bkash_number IS DISTINCT FROM profile_bkash THEN
    RAISE EXCEPTION 'Payout bKash number must match the bKash number on your chef profile';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_chef_payout_bkash_match_trg ON public.chef_payout_requests;
CREATE TRIGGER enforce_chef_payout_bkash_match_trg
BEFORE INSERT OR UPDATE OF bkash_number, chef_id ON public.chef_payout_requests
FOR EACH ROW EXECUTE FUNCTION public.enforce_chef_payout_bkash_match();
