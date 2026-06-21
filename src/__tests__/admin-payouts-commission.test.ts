import { describe, expect, it } from "vitest";
import { chefCommissionPct, splitForChef } from "@/routes/admin";

describe("admin payouts commission split", () => {
  it("uses the default platform commission for a regular chef", () => {
    expect(chefCommissionPct({ founding_unlocked: false }, 15)).toBe(15);
    expect(splitForChef(1000, 15)).toEqual({ fee: 150, net: 850 });
  });

  it("gives founding chefs 0% commission (e.g. Onisha)", () => {
    expect(chefCommissionPct({ founding_unlocked: true }, 15)).toBe(0);
    const { fee, net } = splitForChef(1234, 0);
    expect(fee).toBe(0);
    expect(net).toBe(1234);
  });

  it("rounds the kept commission to a whole taka", () => {
    expect(splitForChef(999, 15)).toEqual({ fee: 150, net: 849 });
  });

  it("falls back to the default when chef metadata is missing", () => {
    expect(chefCommissionPct(null, 15)).toBe(15);
    expect(chefCommissionPct(undefined, 12)).toBe(12);
  });
});
