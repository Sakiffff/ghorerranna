// Centralised commission + platform fee config for the three order types.

export type OrderKind = "instant" | "plan" | "catering";

export const FEES: Record<OrderKind, { commissionPct: number; platformFee: number; foundingExempt: boolean; label: string }> = {
  instant:  { commissionPct: 15, platformFee:  9, foundingExempt: true,  label: "Instant delivery" },
  plan:     { commissionPct: 18, platformFee: 29, foundingExempt: false, label: "30 day meal plan" },
  catering: { commissionPct: 18, platformFee: 49, foundingExempt: false, label: "Catering & bulk order" },
};

export function commissionPctFor(kind: OrderKind, founding?: boolean | null): number {
  const cfg = FEES[kind];
  return cfg.foundingExempt && founding ? 0 : cfg.commissionPct;
}

export function platformFeeFor(kind: OrderKind): number {
  return FEES[kind].platformFee;
}

export function chefKeepFor(kind: OrderKind, subtotal: number, founding?: boolean | null): number {
  const pct = commissionPctFor(kind, founding);
  return Math.round(subtotal * (1 - pct / 100));
}
