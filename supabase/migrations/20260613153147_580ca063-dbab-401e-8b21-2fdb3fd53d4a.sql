
REVOKE EXECUTE ON FUNCTION public.generate_chef_referral_code(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.recompute_referrer_counts(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.chef_assign_referral_code() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.chef_referral_recompute_trigger() FROM PUBLIC, anon, authenticated;
