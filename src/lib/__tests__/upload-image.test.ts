// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: {
      from: vi.fn(),
    },
  },
}));

vi.mock("../image", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../image")>();
  return {
    ...actual,
    compressImageForUpload: vi.fn(async (file: File) => file),
  };
});

import { supabase } from "@/integrations/supabase/client";
import { uploadImage } from "../data";

const storageFrom = vi.mocked(supabase.storage.from);

describe("uploadImage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("uploads dish photos under the signed-in chef folder with a unique path", async () => {
    vi.spyOn(Date, "now").mockReturnValue(1780560000000);
    vi.spyOn(Math, "random").mockReturnValue(0.123456);
    const upload = vi.fn().mockResolvedValue({ error: null });
    const getPublicUrl = vi.fn((path: string) => ({
      data: { publicUrl: `https://storage.example/dish-photos/${path}` },
    }));
    storageFrom.mockReturnValue({ upload, getPublicUrl } as never);

    const file = new File(["img"], "shahi roast.JPG", { type: "image/jpeg" });
    const url = await uploadImage("dish-photos", "chef-user-1", file);

    expect(storageFrom).toHaveBeenCalledWith("dish-photos");
    expect(upload).toHaveBeenCalledWith(
      "chef-user-1/1780560000000-4fzyo8.JPG",
      file,
      { upsert: false, contentType: "image/jpeg" },
    );
    expect(url).toBe("https://storage.example/dish-photos/chef-user-1/1780560000000-4fzyo8.JPG");
  });

  it("throws the storage error instead of continuing to the dish insert", async () => {
    const uploadError = new Error("new row violates row-level security policy");
    storageFrom.mockReturnValue({
      upload: vi.fn().mockResolvedValue({ error: uploadError }),
      getPublicUrl: vi.fn(),
    } as never);

    await expect(
      uploadImage("dish-photos", "chef-user-1", new File(["img"], "dish.jpg", { type: "image/jpeg" })),
    ).rejects.toThrow("new row violates row-level security policy");
  });
});