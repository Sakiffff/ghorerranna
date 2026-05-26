
-- 1. Extend chefs table
ALTER TABLE public.chefs
  ADD COLUMN IF NOT EXISTS founding_rank integer UNIQUE,
  ADD COLUMN IF NOT EXISTS founding_unlocked boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS founding_unlocked_at timestamptz,
  ADD COLUMN IF NOT EXISTS founding_share_code text UNIQUE;

-- 2. Helper to generate a short uppercase code
CREATE OR REPLACE FUNCTION public.gen_founding_share_code()
RETURNS text
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  candidate text;
BEGIN
  LOOP
    candidate := upper(substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 8));
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.chefs WHERE founding_share_code = candidate);
  END LOOP;
  RETURN candidate;
END;
$$;

-- 3. Trigger: ensure every chef row has a share code
CREATE OR REPLACE FUNCTION public.ensure_founding_share_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.founding_share_code IS NULL THEN
    NEW.founding_share_code := public.gen_founding_share_code();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS chefs_ensure_share_code ON public.chefs;
CREATE TRIGGER chefs_ensure_share_code
  BEFORE INSERT ON public.chefs
  FOR EACH ROW EXECUTE FUNCTION public.ensure_founding_share_code();

-- 4. Backfill share codes for existing chefs
UPDATE public.chefs
SET founding_share_code = public.gen_founding_share_code()
WHERE founding_share_code IS NULL;

-- 5. Grandfather the first 20 non-demo chefs (by created_at)
WITH ranked AS (
  SELECT id,
         row_number() OVER (ORDER BY created_at ASC) AS rn
  FROM public.chefs
  WHERE upper(name) NOT LIKE 'DEMO%'
)
UPDATE public.chefs c
SET founding_rank = r.rn,
    founding_unlocked = true,
    founding_unlocked_at = COALESCE(c.founding_unlocked_at, now())
FROM ranked r
WHERE c.id = r.id
  AND r.rn <= 20
  AND c.founding_rank IS NULL;

-- 6. New table for tracking unique share-link visits
CREATE TABLE IF NOT EXISTS public.founding_share_visits (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  chef_id uuid NOT NULL REFERENCES public.chefs(id) ON DELETE CASCADE,
  fingerprint text NOT NULL,
  user_agent text,
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (chef_id, fingerprint)
);

CREATE INDEX IF NOT EXISTS idx_founding_share_visits_chef
  ON public.founding_share_visits (chef_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.founding_share_visits TO service_role;
GRANT ALL ON public.founding_share_visits TO service_role;

ALTER TABLE public.founding_share_visits ENABLE ROW LEVEL SECURITY;

-- Only admins (and the chef themselves) can see the raw visit log.
CREATE POLICY "Admins view all founding visits"
  ON public.founding_share_visits
  FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Chefs view own founding visits"
  ON public.founding_share_visits
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.chefs c
      WHERE c.id = founding_share_visits.chef_id
        AND c.user_id = auth.uid()
    )
  );

-- 7. Atomic claim function — assigns the next available rank.
CREATE OR REPLACE FUNCTION public.claim_founding_rank(_chef_id uuid)
RETURNS TABLE(rank integer, unlocked boolean, share_count integer, message text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner uuid;
  v_existing_rank integer;
  v_unlocked boolean;
  v_share_count integer;
  v_next_rank integer;
BEGIN
  SELECT c.user_id, c.founding_rank, c.founding_unlocked
    INTO v_owner, v_existing_rank, v_unlocked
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

  SELECT count(*)::integer INTO v_share_count
  FROM public.founding_share_visits WHERE chef_id = _chef_id;

  IF v_unlocked THEN
    RETURN QUERY SELECT v_existing_rank, true, v_share_count, 'Already unlocked';
    RETURN;
  END IF;

  IF v_share_count < 4 THEN
    RETURN QUERY SELECT NULL::integer, false, v_share_count, 'Not enough shares yet';
    RETURN;
  END IF;

  -- Serialize concurrent claims so rank numbers are never skipped or duplicated.
  PERFORM pg_advisory_xact_lock(73821);

  SELECT COALESCE(MAX(founding_rank), 0) + 1 INTO v_next_rank
  FROM public.chefs;

  IF v_next_rank > 20 THEN
    RETURN QUERY SELECT NULL::integer, false, v_share_count, 'All 20 founding spots are taken';
    RETURN;
  END IF;

  UPDATE public.chefs
     SET founding_rank = v_next_rank,
         founding_unlocked = true,
         founding_unlocked_at = now()
   WHERE id = _chef_id;

  RETURN QUERY SELECT v_next_rank, true, v_share_count, 'Unlocked';
END;
$$;

GRANT EXECUTE ON FUNCTION public.claim_founding_rank(uuid) TO authenticated;
