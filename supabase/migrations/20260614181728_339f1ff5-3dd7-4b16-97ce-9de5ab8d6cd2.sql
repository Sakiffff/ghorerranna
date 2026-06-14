
CREATE OR REPLACE FUNCTION public.rider_can_access_group(_group_id uuid, _user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM order_groups og
    LEFT JOIN riders r_owner ON r_owner.id = og.rider_id
    WHERE og.id = _group_id
      AND (
        r_owner.user_id = _user_id
        OR (
          og.rider_id IS NULL
          AND og.status = 'Cooking'::order_status
          AND EXISTS (
            SELECT 1 FROM riders r2
            WHERE r2.user_id = _user_id AND r2.id = ANY(og.offered_to)
          )
        )
      )
  )
$function$;

CREATE OR REPLACE FUNCTION public.rider_can_access_order(_order_id uuid, _user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM order_groups og
    LEFT JOIN riders r_owner ON r_owner.id = og.rider_id
    WHERE og.order_id = _order_id
      AND (
        r_owner.user_id = _user_id
        OR (
          og.rider_id IS NULL
          AND og.status = 'Cooking'::order_status
          AND EXISTS (
            SELECT 1 FROM riders r2
            WHERE r2.user_id = _user_id AND r2.id = ANY(og.offered_to)
          )
        )
      )
  )
$function$;
