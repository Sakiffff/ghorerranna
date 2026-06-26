// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LiveTrackingSheet } from "@/components/live-tracking-sheet";
import type { DBOrder, DBOrderGroup } from "@/lib/data";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: vi.fn().mockResolvedValue({ data: null }) }),
      }),
    }),
    channel: () => ({ on: () => ({ subscribe: () => ({}) }) }),
    removeChannel: vi.fn(),
  },
}));

vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("@/components/order-chat", () => ({ OrderChat: () => null }));
vi.mock("@/components/premium-map", () => ({ PremiumMap: () => <div data-testid="premium-map" /> }));

const order = {
  id: "order-123456",
  customer_name: "Customer",
  location: "Home",
  trx_id: "trx",
  total: 500,
  delivery_fee: 0,
  platform_fee: 0,
  discount: 0,
  delivery_method: "delivery",
  promo_code: null,
  phone: "01700000000",
  address_area: "Home",
  address_road: null,
  address_house: null,
  address_landmark: null,
  created_at: new Date().toISOString(),
  customer_id: "customer-1",
  order_groups: [],
} satisfies DBOrder;

const group = {
  id: "group-1",
  chef_id: "chef-1",
  subtotal: 500,
  status: "On the way",
  updated_at: new Date().toISOString(),
  rider_id: "rider-1",
  delivery_otp: null,
  picked_up_at: new Date().toISOString(),
  delivered_at: null,
  chef: { name: "Chef", bkash_number: "01700000001", area: "Kitchen" },
  rider: {
    id: "rider-1",
    user_id: "rider-user-1",
    name: "Rider",
    phone: "01700000002",
    vehicle: "Cycle",
    photo_url: null,
    is_online: true,
    current_area: null,
    rating: 5,
  },
  order_items: [{ id: "item-1", dish_id: null, dish_name: "Meal", price: 500, qty: 1 }],
} satisfies DBOrderGroup;

describe("LiveTrackingSheet delivery route connector", () => {
  it("renders an animated connector line between the rider and home icons for on-the-way orders", () => {
    render(<LiveTrackingSheet open order={order} group={group} onClose={() => {}} onRate={() => {}} />);

    const connector = screen.getByTestId("delivery-route-connector");
    expect(connector).toBeTruthy();
    expect(connector.className).toContain("track-route-connector");
    expect(connector.querySelector(".track-dots-stream")).not.toBeNull();
    expect(screen.queryByTestId("premium-map")).toBeNull();
  });

  it("handles old database status text without showing the error boundary", () => {
    const legacyGroup = { ...group, status: "sent to deliveryman" } as unknown as DBOrderGroup;

    render(<LiveTrackingSheet open order={order} group={legacyGroup} onClose={() => {}} onRate={() => {}} />);

    expect(screen.getAllByText(/Picked up · on the way to you/i).length).toBeGreaterThan(0);
    expect(screen.queryByTestId("premium-map")).toBeNull();
  });

  it("defines the visible guide line and marching dot animation in CSS", () => {
    const css = readFileSync(join(process.cwd(), "src/styles.css"), "utf8");

    expect(css).toContain(".track-route-connector::before");
    expect(css).toContain(".track-dots-stream");
    expect(css).toContain("animation: track-dots-march 900ms linear infinite");
    expect(css).toContain("@keyframes track-dots-march");
    expect(css).toContain("background-image: radial-gradient");
  });
});