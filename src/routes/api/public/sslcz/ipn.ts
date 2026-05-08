import { createFileRoute } from "@tanstack/react-router";
import { verifyAndMaterializeOrder } from "@/lib/sslcz.server";

export const Route = createFileRoute("/api/public/sslcz/ipn")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const ct = request.headers.get("content-type") ?? "";
        const body: Record<string, string> = {};
        try {
          if (ct.includes("application/json")) {
            Object.assign(body, await request.json());
          } else {
            const fd = await request.formData();
            fd.forEach((v, k) => {
              body[k] = String(v);
            });
          }
        } catch {
          return new Response("Bad payload", { status: 400 });
        }

        const tran_id = String(body.tran_id ?? "");
        if (!tran_id) return new Response("Missing tran_id", { status: 400 });

        const result = await verifyAndMaterializeOrder({
          tran_id,
          val_id: String(body.val_id ?? ""),
          amount: body.amount,
          bank_tran_id: body.bank_tran_id,
          card_type: body.card_type,
          card_brand: body.card_brand,
          raw: body,
        });

        return new Response(JSON.stringify(result), {
          status: result.ok ? 200 : 400,
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
