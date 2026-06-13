
-- Tighten chefs SELECT: owner + admin only
DROP POLICY IF EXISTS "Chefs are viewable by everyone" ON public.chefs;

CREATE POLICY "Chefs viewable by owner or admin"
  ON public.chefs FOR SELECT
  USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'::app_role));

-- Public-safe view (runs with definer rights so it bypasses chefs RLS)
DROP VIEW IF EXISTS public.chefs_public;
CREATE VIEW public.chefs_public AS
SELECT
  id, user_id, name, bio, area, bkash_number, photo_url,
  verified, rating, rating_count, created_at, disabled,
  open_time, close_time, order_cutoff_time,
  lat, lng,
  founding_rank, founding_unlocked, founding_unlocked_at, founding_shared_at,
  delivery_mode, own_delivery_fee, own_free_delivery_above
FROM public.chefs
WHERE disabled = false;

GRANT SELECT ON public.chefs_public TO anon, authenticated;
