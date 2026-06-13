import { describe, expect, it } from "vitest";
import { REFERRAL_GOAL } from "../referrals.functions";

describe("referrals", () => {
  it("exposes a goal of 5", () => {
    expect(REFERRAL_GOAL).toBe(5);
  });
});
