// Returns the chef's profile photo, falling back to the first available
// dish photo from their menu when the chef hasn't uploaded one.
export function getChefDisplayPhoto(
  chef: { id: string; photo_url: string | null } | null | undefined,
  dishes: { chef_id: string; photo_url: string | null }[],
): string | null {
  if (!chef) return null;
  if (chef.photo_url) return chef.photo_url;
  const d = dishes.find((x) => x.chef_id === chef.id && x.photo_url);
  return d?.photo_url ?? null;
}

import chefDefaultLogo from "@/assets/chef-default-logo.png.asset.json";

/** Shown wherever a chef has no logo/profile picture of their own. */
export const CHEF_FALLBACK_LOGO_URL: string = chefDefaultLogo.url;

/** Chef avatar source, always returning a usable image URL. */
export function getChefAvatarUrl(photoUrl: string | null | undefined): string {
  return photoUrl?.trim() ? photoUrl : CHEF_FALLBACK_LOGO_URL;
}
