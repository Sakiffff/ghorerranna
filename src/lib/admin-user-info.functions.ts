import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const adminGetUserInfo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { getUserInfoAsAdmin } = await import("./admin-user-info.server");
    return getUserInfoAsAdmin({
      targetUserId: data.userId,
      callerId: context.userId,
    });
  });
