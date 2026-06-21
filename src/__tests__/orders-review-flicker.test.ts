// @vitest-environment happy-dom
import { describe, it, expect } from "vitest";

// Mirrors the showSkeleton expression in OrdersPanel — keep in sync.
function shouldShowSkeleton(opts: {
  authLoading: boolean;
  user: unknown;
  ordersLoading: boolean;
  ordersLength: number;
  reviewedLoaded: boolean;
}) {
  const { authLoading, user, ordersLoading, ordersLength, reviewedLoaded } = opts;
  return (
    (authLoading && !user) ||
    (!!user && ordersLoading && ordersLength === 0) ||
    (!!user && !reviewedLoaded)
  );
}

describe("OrdersPanel — no rate-button flicker after rating", () => {
  const user = { id: "u1" };

  it("keeps skeleton up while reviewed-groups are still loading even if orders are ready", () => {
    expect(
      shouldShowSkeleton({
        authLoading: false,
        user,
        ordersLoading: false,
        ordersLength: 3,
        reviewedLoaded: false,
      }),
    ).toBe(true);
  });

  it("only renders content once BOTH orders and reviewed-groups are loaded", () => {
    expect(
      shouldShowSkeleton({
        authLoading: false,
        user,
        ordersLoading: false,
        ordersLength: 3,
        reviewedLoaded: true,
      }),
    ).toBe(false);
  });

  it("does not block signed-out visitors on reviewed-groups loading", () => {
    expect(
      shouldShowSkeleton({
        authLoading: false,
        user: null,
        ordersLoading: false,
        ordersLength: 0,
        reviewedLoaded: false,
      }),
    ).toBe(false);
  });
});
