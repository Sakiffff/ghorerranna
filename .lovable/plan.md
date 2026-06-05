# Pandago Delivery Integration

End-to-end rewrite of the dispatch pipeline. Riders are no longer offered jobs in-app; once a chef taps "Find Rider", we call Pandago to fetch and assign a courier, then poll their live coordinates for the chef and customer to see on a map.

## What changes for users

- **Customer (checkout)**: no more walker/cyclist/scooter tier picker. One Pandago-quoted delivery fee, period.
- **Customer (order tracking)**: live map shows the Pandago courier moving from chef → customer; status updates automatically (no OTP, no code-typing).
- **Chef (dashboard)**: each cooked order shows a green **"Find Rider (Pandago)"** button. Tap → Pandago assigns a courier within seconds → courier name/phone + live map appear on the order card.
- **Admin**: shifts/rider sections already removed in the previous turn. Nothing new to manage here — Pandago handles dispatch.

## Backend changes

1. **DB migration** — add to `order_groups`:
   - `pandago_order_id text`, `pandago_status text`, `pandago_tracking_link text`
   - `courier_name text`, `courier_phone text`, `courier_vehicle text`
   - `courier_lat numeric`, `courier_lng numeric`, `courier_updated_at timestamptz`
   - Loosen the chef-update trigger to allow these new fields.

2. **`src/lib/pandago.server.ts`** (server-only) — JWT (RS256) signing with `PANDAGO_PRIVATE_KEY` + `PANDAGO_KEY_ID`, OAuth2 token exchange, in-memory token cache (~50 min TTL), thin REST client for: `POST /orders`, `GET /orders/{id}`, `GET /orders/{id}/coordinates`, `POST /orders/fee`, `DELETE /orders/{id}`. Hardcoded to sandbox + `bd` per your answers; switching to prod later is just a secret flip.

3. **`src/lib/pandago.functions.ts`** — TanStack `createServerFn`:
   - `quotePandagoFee` (auth'd, used by checkout)
   - `dispatchPandagoOrder` (auth'd chef-only; reads order group, builds Pandago payload from chef + customer addresses, stores `pandago_order_id` + initial courier info, transitions group → `On the way` when courier accepts)
   - `getCourierLocation` (auth'd, returns `{lat, lng, updated_at}` for a group — used by polling)
   - `cancelPandagoOrder` (admin/chef)

4. **`src/routes/api/public/pandago/callback.ts`** — webhook receiver. Validates the shared secret in the URL/header, updates the order group's `pandago_status`, `courier_*`, and flips local status to `On the way` / `Delivered` / `Cancelled` as Pandago events arrive.

5. **`src/lib/delivery.functions.ts`** — `quoteDelivery` now calls Pandago `/orders/fee`. Returns `{ fee, etaMin, outOfRange }` — no more tier array.

## Frontend changes

- **`src/components/delivery-quote.tsx`** — collapse to a single fee card (no tier radio).
- **`src/routes/checkout.tsx`** — drop `selected`/`RiderType` state, send single fee to `placeOrder`.
- **`src/routes/chef.tsx`** — replace "Mark ready" + OTP flow per cooked order with **Find Rider (Pandago)** button → on click, calls `dispatchPandagoOrder` → on success renders courier card (name, phone, vehicle, live mini-map).
- **`src/components/live-tracking-sheet.tsx`** — replace in-house rider polling with `getCourierLocation` every 5s. Show Pandago courier marker + chef pickup pin + customer drop pin; the rest of the UI (status pill, ETA, chat) stays.
- Remove the customer-side delivery-code entry — status now flips automatically when Pandago reports `DELIVERED`.

## Out of scope (intentionally)

- Removing the legacy `riders` / `rider_shifts` tables. We keep them so historical data + payouts stay intact; no new writes will land there.
- Switching to production Pandago URL — sandbox per your choice; one secret value to flip later.
- Multi-country support — hardcoded `bd`.

## Technical details

- Pandago auth: JWT bearer assertion (RS256, `kid` = `PANDAGO_KEY_ID`, `aud` = `https://sts.deliveryhero.io`, signed with PEM private key), exchanged at `/oauth2/token` for an access token. Cached in module scope on the worker for ~50 min.
- Polling cadence: 5s (your choice). Implemented with TanStack Query `refetchInterval: 5000`, paused when sheet is closed or order is in a terminal state.
- All Pandago calls live in server-only files. The client only ever talks to our `createServerFn` RPCs. `PANDAGO_PRIVATE_KEY` is never read at module scope of any client-reachable file.
- Webhook URL to register in the Pandago portal: `https://ghorerranna.lovable.app/api/public/pandago/callback?secret=<MEAL_REMINDER_SECRET-style token>` — I'll generate a fresh `PANDAGO_WEBHOOK_SECRET` and add it as a secret in a follow-up step.

Approve and I'll execute the migration + code changes in one pass.