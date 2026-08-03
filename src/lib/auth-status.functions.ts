import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const schema = z.object({ email: z.string().trim().email().max(320) });

/**
 * Tells the client whether an email already has an account, and whether it is
 * confirmed — WITHOUT triggering any auth email.
 *
 * The previous client-side probe called supabase.auth.signUp() with a random
 * password, which sent a real confirmation email to strangers' inboxes on every
 * failed login and burned the project's hourly auth-email rate limit (causing
 * 429 over_email_send_rate_limit failures for genuine signups/resets).
 */
export const emailAccountStatus = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => schema.parse(data))
  .handler(async ({ data }) => {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: rows, error } = await supabaseAdmin.rpc("auth_email_status", {
        _email: data.email,
      });
      if (error) return { exists: false, confirmed: false, unknown: true };
      const row = Array.isArray(rows) ? rows[0] : rows;
      if (!row) return { exists: false, confirmed: false, unknown: false };
      return {
        exists: Boolean((row as any).user_exists),
        confirmed: Boolean((row as any).confirmed),
        unknown: false,
      };
    } catch {
      return { exists: false, confirmed: false, unknown: true };
    }
  });
