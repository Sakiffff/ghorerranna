import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const adminDeleteUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { userId: callerId } = context;

    // Verify caller is admin
    const { data: isAdminRow } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", callerId)
      .eq("role", "admin")
      .maybeSingle();
    if (!isAdminRow) throw new Error("Not authorized");

    if (data.userId === callerId) throw new Error("Admins cannot delete themselves");

    // Wipe public-schema data
    const { error: rpcErr } = await supabaseAdmin.rpc("admin_delete_user", {
      _user_id: data.userId,
    });
    if (rpcErr) throw new Error(rpcErr.message);

    // Remove auth user
    const { error: authErr } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (authErr && !/not.?found/i.test(authErr.message)) {
      throw new Error(authErr.message);
    }

    return { ok: true };
  });
