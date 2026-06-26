CREATE TABLE public.custom_avatars (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  image_url text NOT NULL,
  label text NOT NULL DEFAULT 'Avatar',
  min_orders integer NOT NULL DEFAULT 0,
  requires_chef boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.custom_avatars TO authenticated;
GRANT ALL ON public.custom_avatars TO service_role;

ALTER TABLE public.custom_avatars ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view active avatars"
  ON public.custom_avatars FOR SELECT TO authenticated
  USING (active = true OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert avatars"
  ON public.custom_avatars FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update avatars"
  ON public.custom_avatars FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete avatars"
  ON public.custom_avatars FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER trg_custom_avatars_updated
  BEFORE UPDATE ON public.custom_avatars
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();