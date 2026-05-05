import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { CartPanel } from "@/components/cart-panel";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [{ title: "Cart — Ghorer Ranna" }, { name: "description", content: "Review your cart and checkout." }],
  }),
  component: CartPage,
});

function CartPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  return (
    <CartPanel
      location="Dhanmondi, Dhaka"
      onCheckout={() => {
        if (!user) {
          navigate({ to: "/auth" });
          return;
        }
        // Trigger checkout flow on home with a query param
        navigate({ to: "/", search: { checkout: "1" } as never });
      }}
    />
  );
}
