// Server-only Pandago (foodpanda On Demand Rider) REST client.
// JWT bearer assertion (RS256) -> OAuth2 access token -> REST calls.
// This file MUST stay server-only — it reads PANDAGO_PRIVATE_KEY.
// Filename ends in `.server.ts` so the Vite bundler refuses any client import.

import { SignJWT, importPKCS8 } from "jose";

// ---- Environment ----------------------------------------------------------
// Sandbox + Bangladesh per product decision; flip via env later if needed.
const PANDAGO_BASE =
  process.env.PANDAGO_BASE_URL ?? "https://pandago-api-sandbox.deliveryhero.io/bd/api/v1";
const STS_TOKEN_URL =
  process.env.PANDAGO_STS_URL ?? "https://sts.deliveryhero.io/oauth2/token";
const STS_AUDIENCE = process.env.PANDAGO_STS_AUD ?? "https://sts.deliveryhero.io";

function readEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not configured`);
  return v;
}

// ---- Token cache ---------------------------------------------------------
let cachedToken: { value: string; expiresAt: number } | null = null;

async function signClientAssertion(): Promise<string> {
  const clientId = readEnv("PANDAGO_CLIENT_ID");
  const keyId = readEnv("PANDAGO_KEY_ID");
  // PEM may be stored with literal \n in the secret store; normalize.
  const pem = readEnv("PANDAGO_PRIVATE_KEY").replace(/\\n/g, "\n");
  const key = await importPKCS8(pem, "RS256");
  return await new SignJWT({})
    .setProtectedHeader({ alg: "RS256", typ: "JWT", kid: keyId })
    .setIssuer(clientId)
    .setSubject(clientId)
    .setAudience(STS_AUDIENCE)
    .setJti(crypto.randomUUID())
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(key);
}

async function fetchAccessToken(): Promise<string> {
  const clientId = readEnv("PANDAGO_CLIENT_ID");
  const scope = readEnv("PANDAGO_SCOPE");
  const assertion = await signClientAssertion();

  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: clientId,
    client_assertion_type: "urn:ietf:params:oauth:client-assertion-type:jwt-bearer",
    client_assertion: assertion,
    scope,
  });

  const res = await fetch(STS_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Pandago token exchange failed (${res.status}): ${text.slice(0, 400)}`);
  }
  const json = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!json.access_token) throw new Error("Pandago token response missing access_token");
  const ttlSec = Math.max(60, (json.expires_in ?? 3600) - 60);
  cachedToken = { value: json.access_token, expiresAt: Date.now() + ttlSec * 1000 };
  return json.access_token;
}

async function getAccessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 5_000) return cachedToken.value;
  return await fetchAccessToken();
}

// ---- Low-level call -------------------------------------------------------
async function pandagoFetch<T>(
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  const token = await getAccessToken();
  const res = await fetch(`${PANDAGO_BASE}${path}`, {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: init.body == null ? undefined : JSON.stringify(init.body),
  });
  // If token rejected, force-refresh once.
  if (res.status === 401) {
    cachedToken = null;
    const retryToken = await getAccessToken();
    const retry = await fetch(`${PANDAGO_BASE}${path}`, {
      method: init.method ?? "GET",
      headers: {
        Authorization: `Bearer ${retryToken}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: init.body == null ? undefined : JSON.stringify(init.body),
    });
    return await parsePandagoResponse<T>(retry, path);
  }
  return await parsePandagoResponse<T>(res, path);
}

async function parsePandagoResponse<T>(res: Response, path: string): Promise<T> {
  const raw = await res.text();
  let data: unknown = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { /* keep raw */ }
  if (!res.ok) {
    const msg =
      (data && typeof data === "object" && "message" in (data as Record<string, unknown>) &&
        String((data as Record<string, unknown>).message)) ||
      raw.slice(0, 400) ||
      `${res.status} ${res.statusText}`;
    throw new Error(`Pandago ${path} failed (${res.status}): ${msg}`);
  }
  return (data ?? ({} as unknown)) as T;
}

// ---- Types (subset we care about) ----------------------------------------
export type PandagoLocation = {
  address: string;
  latitude: number;
  longitude: number;
  notes?: string;
  postal_code?: string;
};

export type PandagoContact = {
  name: string;
  phone_number: string;
  location: PandagoLocation;
};

export type CreateOrderInput = {
  client_order_id: string;
  sender: PandagoContact;
  recipient: PandagoContact;
  payment_method: "PAID" | "CASH_ON_DELIVERY" | "CARD_ON_DELIVERY";
  amount: number;
  description?: string;
  coldbag_needed?: boolean;
};

export type PandagoDriver = {
  id?: string;
  name?: string;
  phone_number?: string;
};

export type PandagoOrder = {
  order_id: string;
  client_order_id?: string;
  status?: string;
  driver?: PandagoDriver;
  delivery_fee?: number;
  distance?: number;
  tracking_link?: string;
  created_at?: number;
  updated_at?: number;
};

export type PandagoCoordinates = {
  client_order_id?: string;
  latitude: number;
  longitude: number;
  updated_at?: number;
};

export type PandagoFeeInput = {
  sender: { location: PandagoLocation };
  recipient: { location: PandagoLocation };
  payment_method?: "PAID";
  amount?: number;
};

export type PandagoFeeResponse = {
  estimated_delivery_fee?: number;
  client_vendor_id?: string;
};

// ---- High-level helpers ---------------------------------------------------
export async function createPandagoOrder(input: CreateOrderInput): Promise<PandagoOrder> {
  return await pandagoFetch<PandagoOrder>("/orders", { method: "POST", body: input });
}

export async function getPandagoOrder(orderId: string): Promise<PandagoOrder> {
  return await pandagoFetch<PandagoOrder>(`/orders/${encodeURIComponent(orderId)}`);
}

export async function cancelPandagoOrder(orderId: string, reason = "DELIVERY_ETA_TOO_LONG"): Promise<void> {
  await pandagoFetch<unknown>(`/orders/${encodeURIComponent(orderId)}`, {
    method: "DELETE",
    body: { reason },
  });
}

export async function getPandagoCoordinates(orderId: string): Promise<PandagoCoordinates | null> {
  try {
    return await pandagoFetch<PandagoCoordinates>(
      `/orders/${encodeURIComponent(orderId)}/coordinates`,
    );
  } catch (e) {
    // Pandago returns 404 before a courier is assigned. Treat as null.
    const msg = (e as Error).message;
    if (/\(404\)/.test(msg)) return null;
    throw e;
  }
}

export async function getPandagoFee(input: PandagoFeeInput): Promise<PandagoFeeResponse> {
  return await pandagoFetch<PandagoFeeResponse>("/orders/fee", { method: "POST", body: input });
}

// ---- Status mapping -------------------------------------------------------
// Map Pandago order statuses to our local order_status enum.
// Pandago statuses (subset): NEW, RECEIVED, WAITING_FOR_TRANSPORT, ASSIGNED_TO_TRANSPORT,
// COURIER_ACCEPTED_DELIVERY, NEAR_VENDOR, PICKED_UP, COURIER_LEFT_VENDOR,
// NEAR_CUSTOMER, DELIVERED, CANCELLED, RETURNED.
export function mapPandagoStatusToLocal(
  status: string | undefined | null,
): "Cooking" | "On the way" | "Delivered" | "Cancelled" | null {
  if (!status) return null;
  const s = status.toUpperCase();
  if (s === "DELIVERED") return "Delivered";
  if (s === "CANCELLED" || s === "RETURNED") return "Cancelled";
  if (
    s === "PICKED_UP" ||
    s === "COURIER_LEFT_VENDOR" ||
    s === "NEAR_CUSTOMER"
  ) return "On the way";
  // Anything pre-pickup keeps us in Cooking.
  return "Cooking";
}
