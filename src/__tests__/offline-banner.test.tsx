// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, act, cleanup } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { OfflineBanner } from "@/components/offline-banner";

const setOnline = (v: boolean) => {
  Object.defineProperty(navigator, "onLine", { configurable: true, value: v });
  window.dispatchEvent(new Event(v ? "online" : "offline"));
};

describe("OfflineBanner", () => {
  beforeEach(() => {
    Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("is hidden while online", () => {
    render(<OfflineBanner />);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("appears when the browser goes offline", () => {
    render(<OfflineBanner />);
    act(() => setOnline(false));
    expect(screen.getByRole("status").textContent).toMatch(/offline/i);
    expect(screen.getByRole("button", { name: /retry/i })).toBeTruthy();
  });

  it("Retry probes the network — on success reloads the page", async () => {
    const reload = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, reload },
    });
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);

    render(<OfflineBanner />);
    act(() => setOnline(false));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /retry/i }));
    });

    expect(fetchMock).toHaveBeenCalledWith("/?__probe=1", expect.objectContaining({ cache: "no-store" }));
    expect(reload).toHaveBeenCalled();
  });

  it("Retry while still offline queues a reload that fires on the 'online' event", async () => {
    const reload = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, reload },
    });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

    render(<OfflineBanner />);
    act(() => setOnline(false));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /retry/i }));
    });
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toMatch(/waiting for connection/i);

    // Connectivity returns → queued reload fires automatically.
    await act(async () => setOnline(true));
    expect(reload).toHaveBeenCalled();
  });
});

describe("OfflineBanner is mounted in the root layout", () => {
  it("__root.tsx imports and renders <OfflineBanner />", () => {
    const root = readFileSync(resolve(process.cwd(), "src/routes/__root.tsx"), "utf8");
    expect(root).toMatch(/from\s+["']@\/components\/offline-banner["']/);
    expect(root).toMatch(/<OfflineBanner\s*\/>/);
  });
});
