
ALTER TABLE public.riders
  ADD COLUMN IF NOT EXISTS nid_number text,
  ADD COLUMN IF NOT EXISTS bike_type text,
  ADD COLUMN IF NOT EXISTS zone text,
  ADD COLUMN IF NOT EXISTS deliveries_done integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS gear_fund_collected integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS gear_unlocked boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.bump_rider_on_delivery()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  fee integer;
  new_total integer;
BEGIN
  IF NEW.status = 'Delivered'::order_status
     AND (OLD.status IS DISTINCT FROM NEW.status)
     AND NEW.rider_id IS NOT NULL THEN

    SELECT delivery_fee INTO fee FROM public.orders WHERE id = NEW.order_id;
    IF fee IS NULL THEN fee := 0; END IF;

    UPDATE public.riders
       SET deliveries_done = deliveries_done + 1,
           gear_fund_collected = LEAST(300, gear_fund_collected + LEAST(10, GREATEST(0, fee))),
           gear_unlocked = (LEAST(300, gear_fund_collected + LEAST(10, GREATEST(0, fee))) >= 300),
           updated_at = now()
     WHERE id = NEW.rider_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_bump_rider_on_delivery ON public.order_groups;
CREATE TRIGGER trg_bump_rider_on_delivery
AFTER UPDATE ON public.order_groups
FOR EACH ROW
EXECUTE FUNCTION public.bump_rider_on_delivery();
