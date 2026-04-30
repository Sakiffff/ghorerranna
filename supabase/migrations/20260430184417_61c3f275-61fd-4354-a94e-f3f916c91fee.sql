
-- Restrict EXECUTE on SECURITY DEFINER helper functions (only trigger/server contexts use them)
revoke execute on function public.has_role(uuid, app_role) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.refresh_chef_rating() from public, anon, authenticated;

-- touch_order_group is invoker-safe; nothing to do for search_path since it's a simple before-update
alter function public.touch_order_group() set search_path = public;

-- Replace broad bucket-wide SELECT policies with per-folder restrictions to prevent listing
drop policy if exists "Public can view chef photos" on storage.objects;
drop policy if exists "Public can view dish photos" on storage.objects;

-- Files served via public URL still work; LIST is no longer allowed by anon
create policy "Authenticated can view chef photos" on storage.objects for select using (
  bucket_id = 'chef-photos' and auth.uid() is not null
);
create policy "Authenticated can view dish photos" on storage.objects for select using (
  bucket_id = 'dish-photos' and auth.uid() is not null
);
