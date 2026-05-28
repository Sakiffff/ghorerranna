-- Reuse freed founding-rank slots (lowest unused 1..20)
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
    RETURN QUERY SELECT NULL::integer, false, 0, 'Chef not found'; RETURN;
  END IF;

  IF v_owner <> auth.uid() AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN QUERY SELECT NULL::integer, false, 0, 'Not authorized'; RETURN;
  END IF;

  IF v_unlocked THEN
    RETURN QUERY SELECT v_existing_rank, true, 1, 'Already unlocked'; RETURN;
  END IF;

  IF v_shared_at IS NULL THEN
    RETURN QUERY SELECT NULL::integer, false, 0, 'Share on Facebook first'; RETURN;
  END IF;

  PERFORM pg_advisory_xact_lock(73821);

  -- Find lowest unused rank in 1..20
  SELECT n INTO v_next_rank
  FROM generate_series(1, 20) AS n
  WHERE NOT EXISTS (SELECT 1 FROM public.chefs WHERE founding_rank = n)
  ORDER BY n
  LIMIT 1;

  IF v_next_rank IS NULL THEN
    RETURN QUERY SELECT NULL::integer, false, 1, 'All 20 founding spots are taken'; RETURN;
  END IF;

  UPDATE public.chefs
     SET founding_rank = v_next_rank,
         founding_unlocked = true,
         founding_unlocked_at = now()
   WHERE id = _chef_id;

  RETURN QUERY SELECT v_next_rank, true, 1, 'Unlocked';
END;
$function$;

-- Admin-only: wipe every trace of a user from the public schema
CREATE OR REPLACE FUNCTION public.admin_delete_user(_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_order_ids uuid[];
  v_group_ids uuid[];
  v_chef_ids  uuid[];
  v_rider_ids uuid[];
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF _user_id = auth.uid() THEN
    RAISE EXCEPTION 'Admins cannot delete themselves';
  END IF;

  -- Collect ids
  SELECT array_agg(id) INTO v_chef_ids  FROM public.chefs  WHERE user_id = _user_id;
  SELECT array_agg(id) INTO v_rider_ids FROM public.riders WHERE user_id = _user_id;
  SELECT array_agg(id) INTO v_order_ids FROM public.orders WHERE customer_id = _user_id;

  -- Order groups tied to either this user's orders OR this user's chef kitchens
  SELECT array_agg(og.id) INTO v_group_ids
  FROM public.order_groups og
  WHERE (v_order_ids IS NOT NULL AND og.order_id = ANY(v_order_ids))
     OR (v_chef_ids  IS NOT NULL AND og.chef_id  = ANY(v_chef_ids));

  -- Bypass restrict triggers
  PERFORM set_config('app.bypass_og_trigger', 'on', true);

  -- Children of order_groups
  IF v_group_ids IS NOT NULL THEN
    DELETE FROM public.order_messages WHERE group_id = ANY(v_group_ids);
    DELETE FROM public.order_items    WHERE group_id = ANY(v_group_ids);
    DELETE FROM public.reviews        WHERE group_id = ANY(v_group_ids);
    DELETE FROM public.rider_reviews  WHERE group_id = ANY(v_group_ids);
    DELETE FROM public.chef_payouts   WHERE group_id = ANY(v_group_ids);
    DELETE FROM public.order_groups   WHERE id = ANY(v_group_ids);
  END IF;

  -- If they were a rider, unassign any remaining order_groups they're on
  IF v_rider_ids IS NOT NULL THEN
    UPDATE public.order_groups SET rider_id = NULL WHERE rider_id = ANY(v_rider_ids);
  END IF;

  -- Customer-side reviews / disputes / orders
  DELETE FROM public.reviews        WHERE customer_id = _user_id;
  DELETE FROM public.rider_reviews  WHERE customer_id = _user_id;
  DELETE FROM public.disputes       WHERE customer_id = _user_id;
  IF v_order_ids IS NOT NULL THEN
    DELETE FROM public.orders WHERE id = ANY(v_order_ids);
  END IF;

  -- Chef-owned data
  IF v_chef_ids IS NOT NULL THEN
    DELETE FROM public.dish_offers           WHERE chef_id = ANY(v_chef_ids);
    DELETE FROM public.dishes                WHERE chef_id = ANY(v_chef_ids);
    DELETE FROM public.chef_payout_requests  WHERE chef_id = ANY(v_chef_ids);
    DELETE FROM public.chef_payouts          WHERE chef_id = ANY(v_chef_ids);
    DELETE FROM public.founding_share_visits WHERE chef_id = ANY(v_chef_ids);
    DELETE FROM public.reviews               WHERE chef_id = ANY(v_chef_ids);
    DELETE FROM public.chefs                 WHERE id = ANY(v_chef_ids);
  END IF;

  -- Rider-owned data
  IF v_rider_ids IS NOT NULL THEN
    DELETE FROM public.rider_payouts WHERE rider_id = ANY(v_rider_ids);
    DELETE FROM public.rider_shifts  WHERE rider_id = ANY(v_rider_ids);
    DELETE FROM public.rider_reviews WHERE rider_id = ANY(v_rider_ids);
    DELETE FROM public.riders        WHERE id = ANY(v_rider_ids);
  END IF;

  -- Misc user-owned tables
  DELETE FROM public.favorites           WHERE user_id = _user_id;
  DELETE FROM public.customer_addresses  WHERE user_id = _user_id;
  DELETE FROM public.customer_promos     WHERE user_id = _user_id;
  DELETE FROM public.meal_preferences    WHERE user_id = _user_id;
  DELETE FROM public.push_subscriptions  WHERE user_id = _user_id;
  DELETE FROM public.notifications       WHERE user_id = _user_id;
  DELETE FROM public.user_roles          WHERE user_id = _user_id;
  DELETE FROM public.profiles            WHERE id = _user_id;

  PERFORM set_config('app.bypass_og_trigger', 'off', true);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_delete_user(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_delete_user(uuid) TO authenticated, service_role;