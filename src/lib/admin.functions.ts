import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { deleteUserAsAdmin } from "./admin.server";

export const adminDeleteUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    return deleteUserAsAdmin({
      targetUserId: data.userId,
      callerId: context.userId,
      userSupabase: context.supabase,
    });
  });
