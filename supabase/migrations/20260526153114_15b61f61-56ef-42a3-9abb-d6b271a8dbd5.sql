
ALTER TABLE public.chefs ADD COLUMN IF NOT EXISTS founding_shared_at timestamptz;

CREATE OR REPLACE FUNCTION public.claim_founding_rank(_chef_id uuid)
 RETURNS TABLE(rank integer, unlocked boolean, share_count integer, message text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_owner uuid;
  v_existing_rank integer;
  v_unlocked boolean;
  v_shared_at timestamptz;
  v_next_rank integer;
BEGIN
  SELECT c.user_id, c.founding_rank, c.founding_unlocked, c.founding_shared_at
    INTO v_owner, v_existing_rank, v_unlocked, v_shared_at
  FROM public.chefs c
  WHERE c.id = _chef_id;

  IF v_owner IS NULL THEN
    RETURN QUERY SELECT NULL::integer, false, 0, 'Chef not found';
    RETURN;
  END IF;

  IF v_owner <> auth.uid() AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN QUERY SELECT NULL::integer, false, 0, 'Not authorized';
    RETURN;
  END IF;

  IF v_unlocked THEN
    RETURN QUERY SELECT v_existing_rank, true, 1, 'Already unlocked';
    RETURN;
  END IF;

  IF v_shared_at IS NULL THEN
    RETURN QUERY SELECT NULL::integer, false, 0, 'Share on Facebook first';
    RETURN;
  END IF;

  PERFORM pg_advisory_xact_lock(73821);

  SELECT COALESCE(MAX(founding_rank), 0) + 1 INTO v_next_rank
  FROM public.chefs;

  IF v_next_rank > 20 THEN
    RETURN QUERY SELECT NULL::integer, false, 1, 'All 20 founding spots are taken';
    RETURN;
  END IF;

  UPDATE public.chefs
     SET founding_rank = v_next_rank,
         founding_unlocked = true,
         founding_unlocked_at = now()
   WHERE id = _chef_id;

  RETURN QUERY SELECT v_next_rank, true, 1, 'Unlocked';
END;
$function$;

CREATE OR REPLACE FUNCTION public.mark_founding_shared(_chef_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_owner uuid;
BEGIN
  SELECT user_id INTO v_owner FROM public.chefs WHERE id = _chef_id;
  IF v_owner IS NULL THEN RAISE EXCEPTION 'Chef not found'; END IF;
  IF v_owner <> auth.uid() AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  UPDATE public.chefs SET founding_shared_at = COALESCE(founding_shared_at, now()) WHERE id = _chef_id;
END;
$function$;
