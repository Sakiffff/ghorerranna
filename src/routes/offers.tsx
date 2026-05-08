import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { OffersPanel } from "@/components/offers-panel";

const offersSearchSchema = z.object({
  dish: z.string().optional(),
});

export const Route = createFileRoute("/offers")({
  validateSearch: offersSearchSchema,
  head: () => ({
    meta: [{ title: "Offers — Ghorer Ranna" }, { name: "description", content: "Deals and rewards from your favorite home chefs." }],
  }),
  component: OffersRoute,
});

function OffersRoute() {
  const { dish } = Route.useSearch();
  return <OffersPanel openDishId={dish ?? null} />;
}
