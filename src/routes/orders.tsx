import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { toast } from "sonner";
import { OrdersPanel } from "@/components/orders-panel";

export const Route = createFileRoute("/orders")({
  head: () => ({
    meta: [{ title: "My orders — Ghorer Ranna" }, { name: "description", content: "Track your home-cooked food orders live." }],
  }),
  component: OrdersPage,
});

function OrdersPage() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("paid") === "1") {
      toast.success("Payment successful — your order is being prepared! 🎉");
      url.searchParams.delete("paid");
      window.history.replaceState({}, "", url.pathname + (url.search ? `?${url.searchParams}` : ""));
    }
  }, []);
  return <OrdersPanel />;
}
