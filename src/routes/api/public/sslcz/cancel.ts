import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

function redirectHtml(url: string, message: string) {
  return new Response(
    `<!doctype html><html><head><meta http-equiv="refresh" content="0;url=${url}"><title>${message}</title></head><body style="font-family:system-ui;text-align:center;padding:60px"><h2>${message}</h2><p>Redirecting…</p><script>window.location.replace(${JSON.stringify(url)})</script></body></html>`,
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

async function markCancelled(request: Request) {
  let tran_id = "";
  try {
    const ct = request.headers.get("content-type") ?? "";
    if (ct.includes("form")) {
      const fd = await request.formData();
      tran_id = String(fd.get("tran_id") ?? "");
    } else {
      const url = new URL(request.url);
      tran_id = url.searchParams.get("tran_id") ?? "";
    }
  } catch {
    /* ignore */
  }
  if (tran_id) {
    await supabaseAdmin
      .from("pending_orders")
      .update({ status: "cancelled", updated_at: new Date().toISOString() })
      .eq("tran_id", tran_id);
  }
}

export const Route = createFileRoute("/api/public/sslcz/cancel")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        await markCancelled(request);
        return redirectHtml("/checkout?paid=0&reason=cancelled", "Payment cancelled");
      },
      GET: async ({ request }) => {
        await markCancelled(request);
        return redirectHtml("/checkout?paid=0&reason=cancelled", "Payment cancelled");
      },
    },
  },
});
