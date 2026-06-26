DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime'
  ) AND NOT EXISTS (
    SELECT 1
    FROM pg_publication_rel pr
    JOIN pg_publication p ON p.oid = pr.prpubid
    WHERE p.pubname = 'supabase_realtime'
      AND pr.prrelid = 'public.daily_meal_orders'::regclass
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.daily_meal_orders;
  END IF;
END $$;