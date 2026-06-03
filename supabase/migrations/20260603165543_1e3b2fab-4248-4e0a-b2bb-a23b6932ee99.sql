
-- Drop the permissive "true" public-read policies that leak customer_id/group_id
DROP POLICY IF EXISTS "Reviews public columns viewable" ON public.reviews;
DROP POLICY IF EXISTS "Rider reviews public columns viewable" ON public.rider_reviews;

-- Provide sanitized public read paths via SECURITY DEFINER RPCs (no customer_id/group_id)
CREATE OR REPLACE FUNCTION public.get_reviews_for_chef(_chef_id uuid)
RETURNS TABLE(id uuid, chef_id uuid, rating integer, comment text, created_at timestamptz, display_name text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT r.id, r.chef_id, r.rating, r.comment, r.created_at,
         p.display_name
  FROM public.reviews r
  LEFT JOIN public.profiles p ON p.id = r.customer_id
  WHERE r.chef_id = _chef_id
  ORDER BY r.created_at DESC
$$;

CREATE OR REPLACE FUNCTION public.get_rider_reviews_for_rider(_rider_id uuid)
RETURNS TABLE(id uuid, rider_id uuid, rating integer, comment text, created_at timestamptz, display_name text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT r.id, r.rider_id, r.rating, r.comment, r.created_at,
         p.display_name
  FROM public.rider_reviews r
  LEFT JOIN public.profiles p ON p.id = r.customer_id
  WHERE r.rider_id = _rider_id
  ORDER BY r.created_at DESC
$$;

GRANT EXECUTE ON FUNCTION public.get_reviews_for_chef(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_rider_reviews_for_rider(uuid) TO anon, authenticated;
