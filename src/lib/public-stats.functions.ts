import { createServerFn } from "@tanstack/react-start";

export const getPublicChefCount = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [chefsRes, dishesRes] = await Promise.all([
    supabaseAdmin
      .from("chefs")
      .select("id", { count: "exact", head: true })
      .eq("verified", true)
      .eq("disabled", false),
    supabaseAdmin
      .from("dishes")
      .select("id", { count: "exact", head: true }),
  ]);
  return {
    count: chefsRes.error ? 0 : chefsRes.count ?? 0,
    dishCount: dishesRes.error ? 0 : dishesRes.count ?? 0,
  };
});
