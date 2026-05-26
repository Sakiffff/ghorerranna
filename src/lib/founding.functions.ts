import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type FoundingStatus = {
  hasChef: boolean;
  chefId: string | null;
  rank: number | null;
  unlocked: boolean;
  shared: boolean;
  capReached: boolean;
};

export const getMyFoundingStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<FoundingStatus> => {
    const userId = context.userId;
    const { data: chef } = await supabaseAdmin
      .from("chefs")
      .select("id, founding_rank, founding_unlocked, founding_shared_at")
      .eq("user_id", userId)
      .maybeSingle();

    if (!chef) {
      return {
        hasChef: false,
        chefId: null,
        rank: null,
        unlocked: false,
        shared: false,
        capReached: false,
      };
    }

    const { count: takenCount } = await supabaseAdmin
      .from("chefs")
      .select("id", { count: "exact", head: true })
      .not("founding_rank", "is", null);

    const capReached = (takenCount ?? 0) >= 20 && !chef.founding_unlocked;

    return {
      hasChef: true,
      chefId: chef.id,
      rank: chef.founding_rank,
      unlocked: chef.founding_unlocked,
      shared: !!(chef as { founding_shared_at?: string | null }).founding_shared_at,
      capReached,
    };
  });

export const markFoundingShared = createServerFn({ method: "POST" })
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

    const { error: markErr } = await supabaseAdmin.rpc("mark_founding_shared", {
      _chef_id: chef.id,
    });
    if (markErr) throw new Error(markErr.message);

    const { data, error } = await supabaseAdmin.rpc("claim_founding_rank", {
      _chef_id: chef.id,
    });
    if (error) throw new Error(error.message);
    const row = Array.isArray(data) ? data[0] : data;
    return {
      rank: row?.rank ?? null,
      unlocked: row?.unlocked ?? false,
      message: row?.message ?? "",
    };
  });

export const claimFoundingRank = markFoundingShared;
