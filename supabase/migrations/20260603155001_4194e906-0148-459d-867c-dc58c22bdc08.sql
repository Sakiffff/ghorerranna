-- 1) Restrict public exposure of sensitive chef columns to anonymous users
REVOKE SELECT ON public.chefs FROM anon;
GRANT SELECT (
  id, name, bio, area, photo_url, verified, rating, rating_count,
  open_time, close_time, order_cutoff_time, created_at, disabled,
  founding_rank, founding_unlocked, founding_unlocked_at, bkash_number
) ON public.chefs TO anon;
-- Note: bkash_number kept (already public for COD/bKash payment display); user_id, lat, lng, founding_share_code, founding_shared_at are NOT granted to anon.
-- Authenticated users keep full access (needed for chef-owner flows and distance calculations after sign-in).

-- 2) Remove client-side INSERT on notifications; only server (service_role) writes notifications
DROP POLICY IF EXISTS "Users create own notifications" ON public.notifications;

-- 3) Attach restrict triggers so riders/chefs/customers/order_groups cannot escalate sensitive fields
DROP TRIGGER IF EXISTS trg_restrict_rider_self_updates ON public.riders;
CREATE TRIGGER trg_restrict_rider_self_updates
  BEFORE UPDATE ON public.riders
  FOR EACH ROW EXECUTE FUNCTION public.restrict_rider_self_updates();

DROP TRIGGER IF EXISTS trg_restrict_chef_self_updates ON public.chefs;
CREATE TRIGGER trg_restrict_chef_self_updates
  BEFORE UPDATE ON public.chefs
  FOR EACH ROW EXECUTE FUNCTION public.restrict_chef_self_updates();

DROP TRIGGER IF EXISTS trg_restrict_customer_order_updates ON public.orders;
CREATE TRIGGER trg_restrict_customer_order_updates
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.restrict_customer_order_updates();

DROP TRIGGER IF EXISTS trg_restrict_order_group_updates ON public.order_groups;
CREATE TRIGGER trg_restrict_order_group_updates
  BEFORE UPDATE ON public.order_groups
  FOR EACH ROW EXECUTE FUNCTION public.restrict_order_group_updates();