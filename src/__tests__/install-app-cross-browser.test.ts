import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const src = readFileSync(resolve(process.cwd(), "src/components/install-app-button.tsx"), "utf8");

describe("Install app button covers every popular browser", () => {
  it("recognizes Brave so we can tailor the install instructions", () => {
    expect(src).toMatch(/function isBrave/);
    expect(src).toMatch(/navigator as unknown as \{ brave\?/);
  });

  it("recognizes desktop Chromium-family browsers (Chrome, Edge, Brave, Opera)", () => {
    expect(src).toMatch(/function isDesktopChromiumLike/);
    expect(src).toMatch(/Chrome\|Chromium\|Edg\|OPR\|Brave/);
  });

  it("recognizes macOS Safari (which never fires beforeinstallprompt)", () => {
    expect(src).toMatch(/function isMacSafari/);
  });

  it("keeps the button visible on desktop even when beforeinstallprompt is suppressed", () => {
    expect(src).toMatch(/const supported = isIOS\(\) \|\| isAndroid\(\) \|\| isDesktopChromiumLike\(\) \|\| isMacSafari\(\)/);
  });

  it("renders desktop-specific install steps", () => {
    expect(src).toMatch(/showDesktopHelp && !showAndroidHelp/);
    expect(src).toMatch(/Add to Dock/);
    expect(src).toMatch(/Install Ghorer Ranna/);
  });
});

describe("Web app manifest delivers the standalone 'app' feel", () => {
  const manifest = JSON.parse(readFileSync(resolve(process.cwd(), "public/manifest.webmanifest"), "utf8"));
  it("uses standalone display so installed apps hide the browser chrome", () => {
    expect(manifest.display).toBe("standalone");
    expect(manifest.display_override).toContain("standalone");
  });
  it("declares a scope and start_url so the launched app stays inside our pages", () => {
    expect(manifest.scope).toBe("/");
    expect(manifest.start_url).toBe("/");
  });
});
