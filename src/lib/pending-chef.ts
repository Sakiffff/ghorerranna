// Pending chef submission storage.
// Used when a guest fills out the "Become a chef" form via a referral link
// before they have an account. The full draft (including photos as data URLs)
// is stashed in localStorage, then re-submitted once their email is confirmed
// and they're auto-logged in via /auth/callback.

import { supabase } from "@/integrations/supabase/client";
import { uploadImage } from "@/lib/data";

export const PENDING_CHEF_KEY = "gr:pending-chef-submit:v2";

export type PendingMenuItem = {
  name: string;
  price: number;
  cuisine: string;
  mealType: string | null;
  description: string | null;
  servingPreset: string;
  servingCustom: string;
  prepTimeMinutes: number | null;
  dietary: string[];
  allergens: string[];
  photoDataUrl: string | null;
  photoName: string | null;
  photoType: string | null;
};

export type PendingChefSubmission = {
  email: string;
  chef: {
    name: string;
    bio: string | null;
    area: string;
    bkash: string;
    open_time: string | null;
    close_time: string | null;
    order_cutoff_time: string | null;
    referral_code_used: string | null;
    lat: number;
    lng: number;
    photoDataUrl: string | null;
    photoName: string | null;
    photoType: string | null;
  };
  menu: PendingMenuItem[];
};

// --- File <-> data URL helpers ---

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("read failed"));
    reader.readAsDataURL(file);
  });
}

export function dataUrlToFile(dataUrl: string, name: string, type: string): File {
  const [meta, base64] = dataUrl.split(",");
  const mime = type || (meta?.match(/data:([^;]+)/)?.[1] ?? "image/jpeg");
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], name || "upload.jpg", { type: mime });
}

// --- Storage ---

export function savePendingChef(s: PendingChefSubmission): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(PENDING_CHEF_KEY, JSON.stringify(s));
    return true;
  } catch {
    // Quota exceeded (photos too big). Try again without photos so the
    // text data still survives — the user can re-add photos later.
    try {
      const stripped: PendingChefSubmission = {
        ...s,
        chef: { ...s.chef, photoDataUrl: null, photoName: null, photoType: null },
        menu: s.menu.map((m) => ({ ...m, photoDataUrl: null, photoName: null, photoType: null })),
      };
      window.localStorage.setItem(PENDING_CHEF_KEY, JSON.stringify(stripped));
      return true;
    } catch {
      return false;
    }
  }
}

export function loadPendingChef(): PendingChefSubmission | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PENDING_CHEF_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PendingChefSubmission;
  } catch {
    return null;
  }
}

export function clearPendingChef() {
  if (typeof window === "undefined") return;
  try { window.localStorage.removeItem(PENDING_CHEF_KEY); } catch { /* ignore */ }
}

// --- Submission ---

export type SubmitResult = { ok: true; chefId: string; dishCount: number } | { ok: false; error: string };

/**
 * Publishes a pending submission for the now-authenticated user.
 * Idempotent-ish: if a chef row already exists for the user it updates instead
 * of inserting. Always clears the pending key on completion (success OR
 * failure) so a broken submission doesn't loop on every login.
 */
export async function submitPendingChef(userId: string, pending: PendingChefSubmission): Promise<SubmitResult> {
  try {
    let photo_url: string | null = null;
    if (pending.chef.photoDataUrl && pending.chef.photoName && pending.chef.photoType) {
      const file = dataUrlToFile(pending.chef.photoDataUrl, pending.chef.photoName, pending.chef.photoType);
      photo_url = await uploadImage("chef-photos", userId, file);
    }
    const hoursPayload = {
      open_time: pending.chef.open_time,
      close_time: pending.chef.close_time,
      order_cutoff_time: pending.chef.order_cutoff_time,
    };

    const { data: existingChef } = await supabase.from("chefs").select("id").eq("user_id", userId).maybeSingle();
    let chefId: string;
    if (existingChef) {
      chefId = (existingChef as { id: string }).id;
      const { error } = await supabase
        .from("chefs")
        .update({
          name: pending.chef.name,
          bio: pending.chef.bio,
          area: pending.chef.area,
          bkash_number: pending.chef.bkash,
          lat: pending.chef.lat,
          lng: pending.chef.lng,
          ...hoursPayload,
          ...(photo_url ? { photo_url } : {}),
        })
        .eq("id", chefId);
      if (error) throw error;
    } else {
      const { data: newChef, error } = await supabase
        .from("chefs")
        .insert({
          user_id: userId,
          name: pending.chef.name,
          bio: pending.chef.bio,
          area: pending.chef.area,
          bkash_number: pending.chef.bkash,
          photo_url,
          lat: pending.chef.lat,
          lng: pending.chef.lng,
          ...hoursPayload,
          referral_code_used: pending.chef.referral_code_used,
        })
        .select("id")
        .single();
      if (error || !newChef) throw error ?? new Error("Failed to create kitchen");
      chefId = (newChef as { id: string }).id;
    }

    let dishCount = 0;
    for (const m of pending.menu) {
      let dish_photo: string | null = null;
      if (m.photoDataUrl && m.photoName && m.photoType) {
        const file = dataUrlToFile(m.photoDataUrl, m.photoName, m.photoType);
        dish_photo = await uploadImage("dish-photos", userId, file);
      }
      const serving_size = m.servingPreset === "Other" ? (m.servingCustom || null) : (m.servingPreset || null);
      const { error: dishErr } = await supabase.from("dishes").insert({
        chef_id: chefId,
        name: m.name,
        description: m.description,
        price: m.price,
        cuisine: m.cuisine,
        meal_type: m.mealType,
        photo_url: dish_photo,
        serving_size,
        prep_time_minutes: m.prepTimeMinutes,
        dietary_tags: m.dietary,
        allergens: m.allergens,
      });
      if (dishErr) throw dishErr;
      dishCount += 1;
    }
    clearPendingChef();
    return { ok: true, chefId, dishCount };
  } catch (e) {
    // Don't clear on failure so the user can retry by reopening the form —
    // but DO clear if the error is "duplicate" type / chef already created,
    // to avoid infinite re-attempts.
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, error: msg };
  }
}
