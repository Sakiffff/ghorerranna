import { getVapidPublicKey, savePushSubscription } from "@/lib/push.functions";

const VAPID_CACHE_KEY = "gr_vapid_public_key_v1";

export function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

export function isIOS() {
  if (typeof navigator === "undefined") return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent || "");
}

export function isStandalonePwa() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.matchMedia?.("(display-mode: fullscreen)").matches ||
    window.matchMedia?.("(display-mode: minimal-ui)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function pushSupported() {
  return (
    typeof navigator !== "undefined" &&
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function iosNeedsInstalledAppForPush() {
  // iPhone/iPad Safari only delivers Web Push for Home Screen installed web apps.
  // Do not try to subscribe from a normal Safari tab even if a partial Push API
  // surface is present — the subscription will be unreliable or rejected.
  return isIOS() && !isStandalonePwa();
}

export async function getPushRegistration() {
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (existing) return existing;
  const registered = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  return navigator.serviceWorker.ready.then(
    () => registered,
    () => registered,
  );
}

function getCachedVapidKey() {
  try {
    return window.localStorage.getItem(VAPID_CACHE_KEY);
  } catch {
    return null;
  }
}

function cacheVapidKey(publicKey: string) {
  try {
    window.localStorage.setItem(VAPID_CACHE_KEY, publicKey);
  } catch {
    /* ignore */
  }
}

function arrayBufferToBase64Url(buffer: ArrayBuffer | null | undefined) {
  if (!buffer) return null;
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export async function ensurePushSubscriptionSaved() {
  if (!pushSupported()) throw new Error("Push notifications are not supported on this browser.");
  if (Notification.permission !== "granted") throw new Error("Notifications are not allowed yet.");

  const reg = await getPushRegistration();
  const { publicKey } = await getVapidPublicKey();
  let sub = await reg.pushManager.getSubscription();
  const currentSubKey = sub ? arrayBufferToBase64Url(sub.options?.applicationServerKey) : null;

  // If the server push key ever changes, old browser subscriptions cannot
  // receive pushes anymore. Refresh them automatically so phone-bar alerts
  // start working again without users debugging browser settings.
  if (sub && ((currentSubKey && currentSubKey !== publicKey) || (getCachedVapidKey() && getCachedVapidKey() !== publicKey))) {
    await sub.unsubscribe().catch(() => {});
    sub = null;
  }

  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
  }

  const json = sub.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    throw new Error("Notification subscription is missing browser keys");
  }

  await savePushSubscription({
    data: {
      endpoint: json.endpoint,
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
      user_agent: navigator.userAgent.slice(0, 400),
    },
  });
  cacheVapidKey(publicKey);
  return sub;
}