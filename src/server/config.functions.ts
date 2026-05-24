import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const PLATFORM_FEE_TK = 9;

export const getAdminBkash = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    return {
      number: process.env.ADMIN_BKASH_NUMBER ?? "",
      platformFee: PLATFORM_FEE_TK,
    };
  });

