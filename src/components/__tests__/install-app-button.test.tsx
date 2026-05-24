// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, act, cleanup } from "@testing-library/react";
import { InstallAppButton } from "../install-app-button";

// Helpers to control standalone display-mode dynamically.
type MQL = {
  matches: boolean;
  media: string;
  listeners: Set<(e: { matches: boolean; media: string }) => void>;
  addEventListener: (t: string, cb: any) => void;
  removeEventListener: (t: string, cb: any) => void;
  dispatchEvent: () => void;
  onchange: null;
  addListener: () => void;
  removeListener: () => void;
};
const mqls = new Map<string, MQL>();

function setStandalone(value: boolean) {
  // Ensure the MQL exists so the state is observable when matchMedia is later called.
  let mql = mqls.get("(display-mode: standalone)");
  if (!mql) {
    window.matchMedia("(display-mode: standalone)");
    mql = mqls.get("(display-mode: standalone)")!;
  }
  mql.matches = value;
  mql.listeners.forEach((cb) => cb({ matches: value, media: mql!.media }));
}


beforeEach(() => {
  mqls.clear();
  (window as any).matchMedia = (q: string) => {
    let mql = mqls.get(q);
    if (!mql) {
      mql = {
        matches: false,
        media: q,
        listeners: new Set(),
        addEventListener: (_t: string, cb: any) => mql!.listeners.add(cb),
        removeEventListener: (_t: string, cb: any) => mql!.listeners.delete(cb),
        dispatchEvent: () => {},
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
      };
      mqls.set(q, mql);
    }
    return mql as any;
  };
  Object.defineProperty(window.navigator, "userAgent", {
    value: "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile",
    configurable: true,
  });
  (window as any).__bipEvent = null;
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("InstallAppButton standalone detection", () => {
  it("hides when launched in standalone mode (installed PWA)", () => {
    setStandalone(true);
    const { container } = render(<InstallAppButton alwaysShow />);
    expect(container.querySelector("button")).toBeNull();
  });

  it("shows when not in standalone (browser tab)", () => {
    setStandalone(false);
    render(<InstallAppButton alwaysShow />);
    expect(screen.getByLabelText("Install Ghorer Ranna app")).toBeTruthy();
  });

  it("reappears after the user uninstalls the PWA (display-mode flips back to false)", async () => {
    // Start as if launched from installed PWA.
    setStandalone(true);
    const { container } = render(<InstallAppButton alwaysShow />);
    expect(container.querySelector("button")).toBeNull();

    // User uninstalls and returns to the site in a browser tab → display-mode flips.
    await act(async () => {
      setStandalone(false);
    });
    expect(container.querySelector('button[aria-label="Install Ghorer Ranna app"]')).not.toBeNull();
  });

  it("reappears on pageshow when standalone becomes false (BFCache restore after uninstall)", async () => {
    setStandalone(true);
    const { container } = render(<InstallAppButton alwaysShow />);
    expect(container.querySelector("button")).toBeNull();

    // Simulate user uninstalling, then the tab being restored from BFCache.
    mqls.get("(display-mode: standalone)")!.matches = false;
    await act(async () => {
      window.dispatchEvent(new Event("pageshow"));
    });
    expect(container.querySelector('button[aria-label="Install Ghorer Ranna app"]')).not.toBeNull();
  });

  it("clears installed state when beforeinstallprompt fires (Chrome offers install again after uninstall)", async () => {
    setStandalone(true);
    const { container } = render(<InstallAppButton alwaysShow />);
    expect(container.querySelector("button")).toBeNull();

    // Chrome refires beforeinstallprompt after uninstall → app is not installed.
    await act(async () => {
      const ev: any = new Event("beforeinstallprompt");
      ev.prompt = async () => {};
      ev.userChoice = Promise.resolve({ outcome: "dismissed" });
      window.dispatchEvent(ev);
    });
    expect(container.querySelector('button[aria-label="Install Ghorer Ranna app"]')).not.toBeNull();
  });

  it("hides again after appinstalled fires", async () => {
    setStandalone(false);
    const { container } = render(<InstallAppButton alwaysShow />);
    expect(container.querySelector("button")).not.toBeNull();

    await act(async () => {
      window.dispatchEvent(new Event("appinstalled"));
    });
    expect(container.querySelector("button")).toBeNull();
  });
});
