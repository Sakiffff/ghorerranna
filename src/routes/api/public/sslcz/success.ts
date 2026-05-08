import { createFileRoute } from "@tanstack/react-router";
import { verifyAndMaterializeOrder } from "@/lib/sslcz.server";

async function readForm(request: Request): Promise<Record<string, string>> {
  const ct = request.headers.get("content-type") ?? "";
  const out: Record<string, string> = {};
  if (ct.includes("application/x-www-form-urlencoded") || ct.includes("multipart/form-data")) {
    const fd = await request.formData();
    fd.forEach((v, k) => {
      out[k] = String(v);
    });
  } else if (ct.includes("application/json")) {
    Object.assign(out, await request.json());
  } else {
    // Fallback: try formData
    try {
      const fd = await request.formData();
      fd.forEach((v, k) => {
        out[k] = String(v);
      });
    } catch {
      /* ignore */
    }
  }
  return out;
}

function redirectHtml(url: string, message: string) {
  return new Response(
    `<!doctype html><html><head><meta http-equiv="refresh" content="0;url=${url}"><title>${message}</title></head><body style="font-family:system-ui;text-align:center;padding:60px"><h2>${message}</h2><p>Redirecting…</p><script>window.location.replace(${JSON.stringify(url)})</script></body></html>`,
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

export const Route = createFileRoute("/api/public/sslcz/success")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = await readForm(request);
        const result = await verifyAndMaterializeOrder({
          tran_id: String(body.tran_id ?? ""),
          val_id: String(body.val_id ?? ""),
          amount: body.amount,
          bank_tran_id: body.bank_tran_id,
          card_type: body.card_type,
          card_brand: body.card_brand,
          raw: body,
        });
        if (result.ok) {
          return redirectHtml("/orders?paid=1", "Payment successful 🎉");
        }
        return redirectHtml(`/checkout?paid=0&reason=${encodeURIComponent(result.reason ?? "unknown")}`, "Payment could not be verified");
      },
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const tran_id = url.searchParams.get("tran_id") ?? "";
        const val_id = url.searchParams.get("val_id") ?? "";
        if (!tran_id) return redirectHtml("/orders", "Done");
        const params: Record<string, string> = {};
        url.searchParams.forEach((v, k) => (params[k] = v));
        const result = await verifyAndMaterializeOrder({
          tran_id,
          val_id,
          amount: params.amount,
          bank_tran_id: params.bank_tran_id,
          card_type: params.card_type,
          card_brand: params.card_brand,
          raw: params,
        });
        return redirectHtml(
          result.ok ? "/orders?paid=1" : `/checkout?paid=0&reason=${encodeURIComponent(result.reason ?? "unknown")}`,
          result.ok ? "Payment successful 🎉" : "Payment failed",
        );
      },
    },
  },
});
