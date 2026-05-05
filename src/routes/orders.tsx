import { createFileRoute } from "@tanstack/react-router";
import { OrdersPanel } from "@/components/orders-panel";

export const Route = createFileRoute("/orders")({
  head: () => ({
    meta: [{ title: "My orders — Ghorer Ranna" }, { name: "description", content: "Track your home-cooked food orders live." }],
  }),
  component: () => <OrdersPanel />,
});
