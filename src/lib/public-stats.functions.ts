import { createServerFn } from "@tanstack/react-start";

export const getPublicChefCount = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { count, error } = await supabaseAdmin
    .from("chefs")
    .select("id", { count: "exact", head: true })
    .eq("verified", true)
    .eq("disabled", false);
  if (error) return { count: 0 };
  return { count: count ?? 0 };
});
