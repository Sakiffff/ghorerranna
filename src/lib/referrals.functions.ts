import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const REFERRAL_GOAL = 5;
const REFERRAL_BASE_URL = "https://ghorerrannaapp.com";

export type ReferralStats = {
  chefId: string;
  code: string;
  link: string;
  validCount: number;
  totalCount: number;
  goal: number;
  rewardStatus: "pending" | "eligible" | "rewarded";
};

export type ReferredChefRow = {
  id: string;
  name: string;
  created_at: string;
  verified: boolean;
  profile_done: boolean;
  valid: boolean;
};

export type ReferrerSummary = {
  id: string;
  name: string;
  code: string;
  totalReferred: number;
  validReferred: number;
  rewardStatus: "pending" | "eligible" | "rewarded";
};

async function loadAdmin() {
  const mod = await import("@/integrations/supabase/client.server");
  return mod.supabaseAdmin;
}

async function assertAdmin(supabase: { from: (t: string) => { select: (c: string) => { eq: (col: string, v: string) => { eq: (c2: string, v2: string) => { maybeSingle: () => Promise<{ data: unknown; error: { message?: string } | null }> } } } } }, userId: string) {
  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  if (error) throw new Error("Authorization check failed");
  if (!data) throw new Error("Forbidden");
}

export const getMyReferralStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ReferralStats | null> => {
    const { data: chef, error } = await context.supabase
      .from("chefs")
      .select("id, referral_code, valid_referral_count, reward_status")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!chef) return null;

    const admin = await loadAdmin();
    const { count } = await admin
      .from("chefs")
      .select("id", { count: "exact", head: true })
      .eq("referred_by", chef.id);

    const code = (chef.referral_code as string) ?? "";
    return {
      chefId: chef.id as string,
      code,
      link: `${REFERRAL_BASE_URL}/chef-signup?ref=${code}`,
      validCount: Number(chef.valid_referral_count ?? 0),
      totalCount: count ?? 0,
      goal: REFERRAL_GOAL,
      rewardStatus: ((chef.reward_status as ReferralStats["rewardStatus"]) ?? "pending"),
    };
  });

export const listMyReferredChefs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ReferredChefRow[]> => {
    const { data: me } = await context.supabase
      .from("chefs")
      .select("id")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!me) return [];
    const admin = await loadAdmin();
    const { data, error } = await admin
      .from("chefs")
      .select("id, name, created_at, verified, bkash_number, lat, lng")
      .eq("referred_by", me.id)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return ((data ?? []) as Array<{ id: string; name: string; created_at: string; verified: boolean; bkash_number: string | null; lat: number | null; lng: number | null }>).map((r) => {
      const profile_done = Boolean(r.bkash_number && r.lat != null && r.lng != null);
      return {
        id: r.id,
        name: r.name,
        created_at: r.created_at,
        verified: !!r.verified,
        profile_done,
        valid: !!r.verified,
      };
    });
  });

export const adminListReferrers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ReferrerSummary[]> => {
    await assertAdmin(context.supabase, context.userId);
    const admin = await loadAdmin();
    const { data: chefs, error } = await admin
      .from("chefs")
      .select("id, name, referral_code, valid_referral_count, reward_status");
    if (error) throw new Error(error.message);
    const { data: referred, error: refErr } = await admin
      .from("chefs")
      .select("referred_by")
      .not("referred_by", "is", null);
    if (refErr) throw new Error(refErr.message);
    const totals = new Map<string, number>();
    for (const r of (referred ?? []) as Array<{ referred_by: string }>) {
      totals.set(r.referred_by, (totals.get(r.referred_by) ?? 0) + 1);
    }
    return ((chefs ?? []) as Array<{ id: string; name: string; referral_code: string | null; valid_referral_count: number | null; reward_status: ReferralStats["rewardStatus"] | null }>)
      .map((c) => ({
        id: c.id,
        name: c.name,
        code: c.referral_code ?? "",
        totalReferred: totals.get(c.id) ?? 0,
        validReferred: Number(c.valid_referral_count ?? 0),
        rewardStatus: (c.reward_status ?? "pending") as ReferralStats["rewardStatus"],
      }))
      .filter((r) => r.totalReferred > 0)
      .sort((a, b) => b.validReferred - a.validReferred);
  });

export const adminListReferredFor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ chefId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<ReferredChefRow[]> => {
    await assertAdmin(context.supabase, context.userId);
    const admin = await loadAdmin();
    const { data: rows, error } = await admin
      .from("chefs")
      .select("id, name, created_at, verified, bkash_number, lat, lng")
      .eq("referred_by", data.chefId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return ((rows ?? []) as Array<{ id: string; name: string; created_at: string; verified: boolean; bkash_number: string | null; lat: number | null; lng: number | null }>).map((r) => ({
      id: r.id,
      name: r.name,
      created_at: r.created_at,
      verified: !!r.verified,
      profile_done: Boolean(r.bkash_number && r.lat != null && r.lng != null),
      valid: !!r.verified,
    }));
  });

export const adminMarkRewarded = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ chefId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const admin = await loadAdmin();
    const { error } = await admin
      .from("chefs")
      .update({ reward_status: "rewarded", reward_marked_at: new Date().toISOString(), reward_marked_by: context.userId })
      .eq("id", data.chefId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminOverrideReferral = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        chefId: z.string().uuid(),
        referrerChefId: z.string().uuid().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (data.referrerChefId && data.referrerChefId === data.chefId) {
      throw new Error("A chef cannot refer themselves");
    }
    const admin = await loadAdmin();
    const { error } = await admin
      .from("chefs")
      .update({ referred_by: data.referrerChefId })
      .eq("id", data.chefId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
