-- Restrict realtime channel subscriptions to authenticated users only.
-- Underlying tables (orders, order_groups, riders, notifications, order_messages)
-- already enforce per-user RLS on their own SELECT policies.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_class WHERE oid = 'realtime.messages'::regclass) THEN
    EXECUTE 'ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY';

    IF NOT EXISTS (
      SELECT 1 FROM pg_policy
      WHERE polrelid = 'realtime.messages'::regclass
        AND polname = 'Authenticated users can receive realtime'
    ) THEN
      EXECUTE $p$
        CREATE POLICY "Authenticated users can receive realtime"
        ON realtime.messages
        FOR SELECT
        TO authenticated
        USING (true)
      $p$;
    END IF;
  END IF;
END $$;