import { useEffect, useState, useCallback } from "react";

declare global {
  interface Window {
    google?: { translate?: { TranslateElement?: any } };
    googleTranslateElementInit?: () => void;
  }
}

const COOKIE = "googtrans";

function setGoogTransCookie(value: string | null) {
  if (typeof document === "undefined") return;
  const host = window.location.hostname;
  // Clear on root + current host + dotted host (Google reads the broadest match)
  const hosts = ["", host, "." + host];
  for (const h of hosts) {
    document.cookie = `${COOKIE}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${h ? `; domain=${h}` : ""}`;
  }
  if (value) {
    for (const h of hosts) {
      document.cookie = `${COOKIE}=${value}; path=/${h ? `; domain=${h}` : ""}`;
    }
  }
}

function getStoredLang(): "en" | "bn" {
  if (typeof window === "undefined") return "en";
  return (localStorage.getItem("gr-lang") as "en" | "bn") || "en";
}

let scriptLoaded = false;
function ensureScript() {
  if (scriptLoaded || typeof document === "undefined") return;
  scriptLoaded = true;

  // Mount point
  if (!document.getElementById("google_translate_element")) {
    const el = document.createElement("div");
    el.id = "google_translate_element";
    document.body.appendChild(el);
  }

  window.googleTranslateElementInit = () => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      new (window.google!.translate as any).TranslateElement(
        {
          pageLanguage: "en",
          includedLanguages: "en,bn",
          autoDisplay: false,
        },
        "google_translate_element",
      );
    } catch {
      /* noop */
    }
  };

  const s = document.createElement("script");
  s.src = "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
  s.async = true;
  document.body.appendChild(s);
}

export function LanguageToggle() {
  const [lang, setLang] = useState<"en" | "bn">("en");

  // On mount: read stored lang and apply
  useEffect(() => {
    const stored = getStoredLang();
    setLang(stored);
    document.documentElement.setAttribute("data-lang", stored);
    if (stored === "bn") {
      ensureScript();
    }
  }, []);

  const switchTo = useCallback((next: "en" | "bn") => {
    if (next === lang) return;
    localStorage.setItem("gr-lang", next);
    document.documentElement.setAttribute("data-lang", next);
    if (next === "bn") {
      setGoogTransCookie("/en/bn");
    } else {
      setGoogTransCookie(null);
    }
    setLang(next);
    // Easiest reliable way to apply/undo Google Translate across whole DOM
    window.location.reload();
  }, [lang]);

  return (
    <div
      className="lang-toggle shrink-0"
      role="group"
      aria-label="Language toggle"
      translate="no"
    >
      <span
        className="lang-toggle__thumb"
        style={{ transform: lang === "bn" ? "translateX(100%)" : "translateX(0%)" }}
        aria-hidden
      />
      <button
        type="button"
        className="lang-toggle__opt"
        data-active={lang === "en"}
        onClick={() => switchTo("en")}
        aria-pressed={lang === "en"}
      >
        EN
      </button>
      <button
        type="button"
        className="lang-toggle__opt lang-toggle__opt--bn"
        data-active={lang === "bn"}
        onClick={() => switchTo("bn")}
        aria-pressed={lang === "bn"}
      >
        বাংলা
      </button>
    </div>
  );
}
