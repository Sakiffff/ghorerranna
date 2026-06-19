CREATE OR REPLACE FUNCTION public.customer_mark_received(_group_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_customer uuid;
  v_status order_status;
BEGIN
  SELECT o.customer_id, og.status
    INTO v_customer, v_status
  FROM public.order_groups og
  JOIN public.orders o ON o.id = og.order_id
  WHERE og.id = _group_id;

  IF v_customer IS NULL THEN
    RAISE EXCEPTION 'Order not found';
  END IF;

  IF v_customer <> auth.uid() AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF v_status = 'Delivered'::order_status THEN
    RETURN;
  END IF;

  IF v_status <> 'On the way'::order_status THEN
    RAISE EXCEPTION 'Order is not out for delivery yet';
  END IF;

  PERFORM set_config('app.bypass_og_trigger', 'on', true);
  UPDATE public.order_groups
     SET status = 'Delivered'::order_status,
         delivered_at = now(),
         updated_at = now()
   WHERE id = _group_id;
  PERFORM set_config('app.bypass_og_trigger', 'off', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.customer_mark_received(uuid) TO authenticated;
