import { describe, it, expect } from "vitest";
import { getChefDisplayPhoto } from "@/lib/chef-photo";

describe("getChefDisplayPhoto", () => {
  const dishes = [
    { chef_id: "a", photo_url: null },
    { chef_id: "a", photo_url: "dishA.jpg" },
    { chef_id: "b", photo_url: "dishB.jpg" },
  ];

  it("returns chef photo when set", () => {
    expect(getChefDisplayPhoto({ id: "a", photo_url: "chef.jpg" }, dishes)).toBe("chef.jpg");
  });

  it("falls back to first dish photo when chef has no photo", () => {
    expect(getChefDisplayPhoto({ id: "a", photo_url: null }, dishes)).toBe("dishA.jpg");
    expect(getChefDisplayPhoto({ id: "b", photo_url: null }, dishes)).toBe("dishB.jpg");
  });

  it("returns null when no chef photo and no dish photos", () => {
    expect(getChefDisplayPhoto({ id: "c", photo_url: null }, dishes)).toBeNull();
    expect(getChefDisplayPhoto({ id: "a", photo_url: null }, [])).toBeNull();
  });

  it("handles null chef", () => {
    expect(getChefDisplayPhoto(null, dishes)).toBeNull();
  });
});
