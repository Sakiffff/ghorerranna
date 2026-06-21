import { describe, it, expect } from "vitest";
import { isAuthorized } from "@/routes/api/public/hooks/chef-daily-reminder";

describe("chef-daily-reminder auth", () => {
  const secret = "secret-xyz";
  const anon = "anon-abc";

  it("rejects with no apikey", () => {
    expect(isAuthorized(null, secret, anon)).toBe(false);
  });
  it("accepts anon key", () => {
    expect(isAuthorized(anon, secret, anon)).toBe(true);
  });
  it("accepts MEAL_REMINDER_SECRET", () => {
    expect(isAuthorized(secret, secret, anon)).toBe(true);
  });
  it("rejects bogus key", () => {
    expect(isAuthorized("bogus", secret, anon)).toBe(false);
  });
});
