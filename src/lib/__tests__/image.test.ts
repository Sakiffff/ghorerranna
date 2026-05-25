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

  it("does NOT add resize or height when only width is provided (proportional scale)", () => {
    const out = getOptimizedImageUrl(STORAGE_SRC, { width: 480 });
    const url = new URL(out);
    expect(url.searchParams.get("resize")).toBeNull();
    expect(url.searchParams.get("height")).toBeNull();
    expect(url.searchParams.get("width")).toBe("480");
  });

  it("defaults to resize=cover when an explicit height is provided", () => {
    const out = getOptimizedImageUrl(STORAGE_SRC, { width: 640, height: 512 });
    const url = new URL(out);
    expect(url.searchParams.get("width")).toBe("640");
    expect(url.searchParams.get("height")).toBe("512");
    expect(url.searchParams.get("resize")).toBe("cover");
  });

  it("respects an explicit resize override (e.g. contain)", () => {
    const out = getOptimizedImageUrl(STORAGE_SRC, {
      width: 640,
      height: 512,
      resize: "contain",
    });
    expect(new URL(out).searchParams.get("resize")).toBe("contain");
  });

  it("leaves non-supabase URLs untouched", () => {
    const ext = "https://cdn.example.com/foo.jpg";
    expect(getOptimizedImageUrl(ext, { width: 320 })).toBe(ext);
  });

  it("returns empty string for null/undefined", () => {
    expect(getOptimizedImageUrl(null, { width: 200 })).toBe("");
    expect(getOptimizedImageUrl(undefined, { width: 200 })).toBe("");
  });
});

describe("getOptimizedImageSrcSet", () => {
  it("emits one entry per width with proper `<w>` descriptor", () => {
    const set = getOptimizedImageSrcSet(STORAGE_SRC, [320, 480, 640], {});
    expect(set).toBeDefined();
    const entries = set!.split(", ");
    expect(entries).toHaveLength(3);
    expect(entries[0]).toMatch(/ 320w$/);
    expect(entries[2]).toMatch(/ 640w$/);
  });

  it("without aspectRatio, variants keep natural aspect (no height/resize)", () => {
    const set = getOptimizedImageSrcSet(STORAGE_SRC, [320, 480, 640], {});
    for (const entry of set!.split(", ")) {
      const url = new URL(entry.split(" ")[0]);
      expect(url.searchParams.get("height")).toBeNull();
      expect(url.searchParams.get("resize")).toBeNull();
    }
  });

  it("with aspectRatio, every variant is server-cropped to that ratio (prevents browser-side zoom)", () => {
    const set = getOptimizedImageSrcSet(STORAGE_SRC, [320, 480, 640], {
      aspectRatio: 4 / 3,
    });
    const entries = set!.split(", ");
    const expected = [240, 360, 480]; // 320/(4/3)=240, 480/(4/3)=360, 640/(4/3)=480
    entries.forEach((entry, i) => {
      const url = new URL(entry.split(" ")[0]);
      expect(url.searchParams.get("resize")).toBe("cover");
      expect(Number(url.searchParams.get("height"))).toBe(expected[i]);
    });
  });

  it("with square aspectRatio (1), height equals width on every variant", () => {
    const set = getOptimizedImageSrcSet(STORAGE_SRC, [120, 160, 240], {
      aspectRatio: 1,
    });
    for (const entry of set!.split(", ")) {
      const url = new URL(entry.split(" ")[0]);
      expect(url.searchParams.get("width")).toBe(url.searchParams.get("height"));
      expect(url.searchParams.get("resize")).toBe("cover");
    }
  });

  it("with 5:4 aspectRatio, heights match the container ratio for every breakpoint", () => {
    const set = getOptimizedImageSrcSet(STORAGE_SRC, [320, 480, 640], {
      aspectRatio: 5 / 4,
    });
    for (const entry of set!.split(", ")) {
      const url = new URL(entry.split(" ")[0]);
      const w = Number(url.searchParams.get("width"));
      const h = Number(url.searchParams.get("height"));
      // ratio should be within 1px of 5/4
      expect(Math.abs(w / h - 5 / 4)).toBeLessThan(0.02);
    }
  });

  it("returns undefined for null/undefined source", () => {
    expect(getOptimizedImageSrcSet(null, [320], {})).toBeUndefined();
    expect(getOptimizedImageSrcSet(undefined, [320], {})).toBeUndefined();
  });

  it("non-supabase URLs pass through unchanged in every variant", () => {
    const ext = "https://cdn.example.com/foo.jpg";
    const set = getOptimizedImageSrcSet(ext, [320, 640], { aspectRatio: 1 });
    for (const entry of set!.split(", ")) {
      const [u, desc] = entry.split(" ");
      expect(u).toBe(ext);
      expect(desc).toMatch(/^\d+w$/);
    }
  });
});
