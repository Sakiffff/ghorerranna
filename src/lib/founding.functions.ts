import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const REQUIRED_SHARES = 4;

export type FoundingStatus = {
  hasChef: boolean;
  chefId: string | null;
  shareCode: string | null;
  shareUrl: string | null;
  rank: number | null;
  unlocked: boolean;
  shareCount: number;
  required: number;
  remaining: number;
  capReached: boolean;
};

function buildShareUrl(code: string): string {
  const base = process.env.PUBLIC_SITE_URL ?? "https://ghorerranna.lovable.app";
  return `${base.replace(/\/$/, "")}/r/${code}`;
}

export const getMyFoundingStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<FoundingStatus> => {
    const userId = context.userId;
    const { data: chef } = await supabaseAdmin
      .from("chefs")
      .select("id, founding_rank, founding_unlocked, founding_share_code")
      .eq("user_id", userId)
      .maybeSingle();

    if (!chef) {
      return {
        hasChef: false,
        chefId: null,
        shareCode: null,
        shareUrl: null,
        rank: null,
        unlocked: false,
        shareCount: 0,
        required: REQUIRED_SHARES,
        remaining: REQUIRED_SHARES,
        capReached: false,
      };
    }

    const [{ count }, { count: takenCount }] = await Promise.all([
      supabaseAdmin
        .from("founding_share_visits")
        .select("id", { count: "exact", head: true })
        .eq("chef_id", chef.id),
      supabaseAdmin
        .from("chefs")
        .select("id", { count: "exact", head: true })
        .not("founding_rank", "is", null),
    ]);

    const shareCount = count ?? 0;
    const remaining = Math.max(0, REQUIRED_SHARES - shareCount);
    const capReached = (takenCount ?? 0) >= 20 && !chef.founding_unlocked;

    return {
      hasChef: true,
      chefId: chef.id,
      shareCode: chef.founding_share_code,
      shareUrl: chef.founding_share_code ? buildShareUrl(chef.founding_share_code) : null,
      rank: chef.founding_rank,
      unlocked: chef.founding_unlocked,
      shareCount,
      required: REQUIRED_SHARES,
      remaining,
      capReached,
    };
  });

export const claimFoundingRank = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({}).parse(d ?? {}))
  .handler(async ({ context }) => {
    const userId = context.userId;
    const { data: chef } = await supabaseAdmin
      .from("chefs")
      .select("id")
      .eq("user_id", userId)
      .maybeSingle();
    if (!chef) throw new Error("You don't have a kitchen yet");

    const { data, error } = await supabaseAdmin.rpc("claim_founding_rank", {
      _chef_id: chef.id,
    });
    if (error) throw new Error(error.message);
    const row = Array.isArray(data) ? data[0] : data;
    return {
      rank: row?.rank ?? null,
      unlocked: row?.unlocked ?? false,
      shareCount: row?.share_count ?? 0,
      message: row?.message ?? "",
    };
  });
