// @vitest-environment happy-dom
import { describe, it, expect } from "vitest";
import { getOptimizedImageUrl, getOptimizedImageSrcSet } from "../image";

const STORAGE_SRC =
  "https://example.supabase.co/storage/v1/object/public/dish-photos/abc.jpg";

describe("getOptimizedImageUrl", () => {
  it("rewrites supabase storage URLs to the render endpoint", () => {
    const out = getOptimizedImageUrl(STORAGE_SRC, { width: 640 });
    expect(out).toContain("/storage/v1/render/image/public/dish-photos/abc.jpg");
    expect(out).toContain("width=640");
  });

  it("does NOT add resize=cover when no height is provided (prevents zoomed/square crops)", () => {
    const out = getOptimizedImageUrl(STORAGE_SRC, { width: 480 });
    const url = new URL(out);
    expect(url.searchParams.get("resize")).toBeNull();
    expect(url.searchParams.get("height")).toBeNull();
    expect(url.searchParams.get("width")).toBe("480");
  });

  it("applies cover crop only when an explicit height is provided", () => {
    const out = getOptimizedImageUrl(STORAGE_SRC, {
      width: 640,
      height: 512,
      resize: "cover",
    });
    const url = new URL(out);
    expect(url.searchParams.get("width")).toBe("640");
    expect(url.searchParams.get("height")).toBe("512");
    expect(url.searchParams.get("resize")).toBe("cover");
  });

  it("leaves non-supabase URLs untouched", () => {
    const ext = "https://cdn.example.com/foo.jpg";
    expect(getOptimizedImageUrl(ext, { width: 320 })).toBe(ext);
  });

  it("returns empty string for null/undefined", () => {
    expect(getOptimizedImageUrl(null, { width: 200 })).toBe("");
    expect(getOptimizedImageUrl(undefined, { width: 200 })).toBe("");
  });

  it("srcSet variants never request server-side cropping (avoids zoomed images at any breakpoint)", () => {
    const set = getOptimizedImageSrcSet(STORAGE_SRC, [320, 480, 640], {});
    expect(set).toBeDefined();
    const entries = set!.split(", ");
    expect(entries).toHaveLength(3);
    for (const entry of entries) {
      const [u] = entry.split(" ");
      const url = new URL(u);
      // No height + no resize means the image keeps its natural aspect ratio;
      // CSS `object-cover` in the container handles cropping consistently.
      expect(url.searchParams.get("height")).toBeNull();
      expect(url.searchParams.get("resize")).toBeNull();
    }
  });
});
