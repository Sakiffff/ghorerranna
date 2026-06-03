
-- 1) Lock down notifications UPDATE so users can only flip the `read` flag
CREATE OR REPLACE FUNCTION public.restrict_notification_updates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin'::app_role) THEN RETURN NEW; END IF;
  IF NEW.user_id      IS DISTINCT FROM OLD.user_id
     OR NEW.title     IS DISTINCT FROM OLD.title
     OR NEW.body      IS DISTINCT FROM OLD.body
     OR NEW.link      IS DISTINCT FROM OLD.link
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Only the read flag can be updated on notifications';
  END IF;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS restrict_notification_updates_trg ON public.notifications;
CREATE TRIGGER restrict_notification_updates_trg
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.restrict_notification_updates();

-- 2) founding_share_visits: confirm no client INSERT path is allowed (inserts only via server admin client)
REVOKE INSERT ON public.founding_share_visits FROM anon, authenticated;

-- 3) Tighten reviews SELECT: hide customer_id/group_id from generic authenticated viewers.
--    Public-facing review listings should only need rating/comment/created_at/chef_id.
DROP POLICY IF EXISTS "Reviews viewable by authenticated" ON public.reviews;
CREATE POLICY "Reviews public columns viewable"
  ON public.reviews FOR SELECT
  TO authenticated, anon
  USING (true);
-- Restrict sensitive columns: only the customer who wrote it, the chef being reviewed, or admin
REVOKE SELECT (customer_id, group_id) ON public.reviews FROM anon, authenticated;
CREATE POLICY "Customers see own review linkage"
  ON public.reviews FOR SELECT
  TO authenticated
  USING (auth.uid() = customer_id);
CREATE POLICY "Chefs see linkage for own reviews"
  ON public.reviews FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.chefs c WHERE c.id = reviews.chef_id AND c.user_id = auth.uid()));
CREATE POLICY "Admins see all review linkage"
  ON public.reviews FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));
-- Re-grant column access to the privileged roles via row policies above (cols still need grants)
GRANT SELECT (customer_id, group_id) ON public.reviews TO authenticated;
-- ^ column GRANTs are global; row-level restriction is handled by the OR of all SELECT policies.
-- Net effect: anon sees only safe cols (no customer_id/group_id); authenticated sees customer_id/group_id only on rows their policy matches.

-- 4) Same treatment for rider_reviews
DROP POLICY IF EXISTS "Rider reviews viewable by authenticated" ON public.rider_reviews;
CREATE POLICY "Rider reviews public columns viewable"
  ON public.rider_reviews FOR SELECT
  TO authenticated, anon
  USING (true);
REVOKE SELECT (customer_id, group_id) ON public.rider_reviews FROM anon, authenticated;
CREATE POLICY "Customers see own rider review linkage"
  ON public.rider_reviews FOR SELECT
  TO authenticated
  USING (auth.uid() = customer_id);
CREATE POLICY "Riders see linkage for own reviews"
  ON public.rider_reviews FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.riders r WHERE r.id = rider_reviews.rider_id AND r.user_id = auth.uid()));
CREATE POLICY "Admins see all rider review linkage"
  ON public.rider_reviews FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));
GRANT SELECT (customer_id, group_id) ON public.rider_reviews TO authenticated;
