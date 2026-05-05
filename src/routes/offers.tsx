import { createFileRoute } from "@tanstack/react-router";
import { OffersPanel } from "@/components/offers-panel";

export const Route = createFileRoute("/offers")({
  head: () => ({
    meta: [{ title: "Offers — Ghorer Ranna" }, { name: "description", content: "Deals and rewards from your favorite home chefs." }],
  }),
  component: () => <OffersPanel />,
});
