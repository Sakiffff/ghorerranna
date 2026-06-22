DROP FUNCTION IF EXISTS public.get_reviews_for_chef(uuid);

CREATE OR REPLACE FUNCTION public.get_reviews_for_chef(_chef_id uuid)
RETURNS TABLE(id uuid, chef_id uuid, rating integer, comment text, created_at timestamptz, display_name text, avatar_url text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT r.id, r.chef_id, r.rating, r.comment, r.created_at,
         p.display_name, p.avatar_url
  FROM public.reviews r
  LEFT JOIN public.profiles p ON p.id = r.customer_id
  WHERE r.chef_id = _chef_id
  ORDER BY r.created_at DESC
$$;

GRANT EXECUTE ON FUNCTION public.get_reviews_for_chef(uuid) TO anon, authenticated;