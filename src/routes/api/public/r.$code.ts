import { createFileRoute } from "@tanstack/react-router";
import { createHash } from "crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

// Skip bots / link-preview crawlers so WhatsApp / FB / Slack previews don't
// inflate the share counter.
const BOT_UA_RE =
  /bot|crawler|spider|preview|whatsapp|facebookexternalhit|slackbot|twitterbot|telegrambot|linkedinbot|discordbot|skypeuripreview|embedly|curl|wget|python-requests/i;

function getClientIp(request: Request): string {
  return (
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-real-ip") ??
    (request.headers.get("x-forwarded-for") ?? "").split(",")[0]?.trim() ??
    "0.0.0.0"
  );
}

function uaFamily(ua: string): string {
  // Coarse browser family so the same person can't bump count by switching
  // private windows on the same device/network, but normal traffic still
  // counts. We deliberately strip the version.
  const m = ua.match(/(Chrome|Firefox|Safari|Edge|Opera|SamsungBrowser|UCBrowser|MiuiBrowser)/i);
  return m ? m[1].toLowerCase() : "other";
}

export const Route = createFileRoute("/api/public/r/$code")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const code = (params.code ?? "").trim().toUpperCase();
        const redirectTo = new URL("/", request.url).toString();

        if (!/^[A-Z0-9]{4,16}$/.test(code)) {
          return Response.redirect(redirectTo, 302);
        }

        const ua = request.headers.get("user-agent") ?? "";
        const ip = getClientIp(request);

        // Always redirect first; only count valid human visits.
        const isBot = BOT_UA_RE.test(ua) || ua.length < 8;

        try {
          if (!isBot) {
            const { data: chef } = await supabaseAdmin
              .from("chefs")
              .select("id")
              .eq("founding_share_code", code)
              .maybeSingle();

            if (chef) {
              const fingerprint = createHash("sha256")
                .update(`${ip}|${uaFamily(ua)}`)
                .digest("hex");
              const ipHash = createHash("sha256").update(ip).digest("hex");

              // Unique constraint on (chef_id, fingerprint) makes this idempotent.
              await supabaseAdmin
                .from("founding_share_visits")
                .insert({
                  chef_id: chef.id,
                  fingerprint,
                  user_agent: ua.slice(0, 250),
                  ip_hash: ipHash,
                });
            }
          }
        } catch {
          // Tracking failures must never break the redirect.
        }

        return Response.redirect(redirectTo, 302);
      },
    },
  },
});
