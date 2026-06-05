# Pivot to Pathao-Only Delivery

You're removing the in-house rider system entirely and switching to Pathao Instant Delivery. This is a big change — here's the plan before I touch anything.

## What gets removed (everywhere)

**Landing / pre-signup page (`src/routes/index.tsx`)**
- "Become a Ghorer Rider" card → replaced with **"Order from Ghorer Ranna"** card, tag **"FOR USERS"**, CTA to sign up / browse chefs.
- "Hot delivery" copy → "Reliable Pathao app is used to fulfill deliveries fast."
- "Enjoy" step → swap bike/rider icon for a food/utensils icon, copy becomes about Ghorer Ranna chefs (e.g. "Enjoy food cooked by Ghorer Ranna home chefs — rate them and reorder anytime").
- Footer "Become a rider" links removed (both Company and Join Us footers).

**Account sheet (`account-sheet.tsx` / `account-panel.tsx`)**
- Remove "Rider dashboard" tile entirely.

**Admin (`src/routes/admin.tsx` + related)**
- Remove "Riders" and "Shifts" tabs and all rider-related cards (live rider map, rider payouts, rider shifts, rider verification, rider doc expiry, demand heatmap if rider-only).

**Rider role**
- Delete `/rider` route and all rider-only components from nav (`rider-tab-bar`, etc.).
- Existing users with rider role: strip the rider role (one-off migration), they become normal customers. Chef role untouched.

## Checkout (`src/routes/checkout.tsx` + `delivery-quote.tsx`)
- Replace 3-option Walker/Cyclist/Scooter selector with a **single** "Delivery powered by Pathao" line: distance (km) + auto-computed Pathao fare + ETA. No selection UI.
- New pricing util: Pathao Instant fare table (base + per-km, configurable). Distance from existing OSRM route. Label: "Delivery charges powered by Pathao".

## Chef order flow (`order-tracking.tsx`, `orders.functions.ts`, status enum)
- New status sequence: `placed → accepted → cooking → ready_for_pathao → out_for_delivery → delivered`.
- Replace "Find rider" button with **"Open Pathao to send food"** — deep-links to Pathao app (`pathao://` / web fallback) with chef pickup address + customer drop address + distance prefilled where the Pathao URL scheme allows; chef taps "Find" inside Pathao.
- After chef books in Pathao, they tap **"I've booked Pathao"** on our app → status becomes `out_for_delivery`.
- When chef taps **"Delivered"**, status becomes `delivered`. (Pathao has no public webhook for consumer Instant Delivery, so chef confirms — I'll note this clearly.)
- Remove rider notifications, rider assignment, OTP/delivery code entirely.

## Customer order view
- Remove delivery code display.
- "Out for delivery via Pathao" status with chef's Pathao tracking note (optional text field).
- On `delivered`, show **Reorder** CTA exactly like existing delivered-order UI.

## Database migration
- Strip `rider` role from `user_roles` for everyone.
- Drop rider-specific tables? **I'll keep them** (riders, rider_shifts, etc.) and just stop reading/writing — safer rollback. Confirm if you want them dropped.
- Remove order columns: `rider_id` references stop being written; `delivery_code` no longer shown (column kept for old orders).
- Order status enum: add `ready_for_pathao`, keep old values for historical orders.

## Technical notes

- **Pathao integration**: Pathao Instant Delivery does **not** have a public consumer API or webhook. The realistic integration is a **deep link** that opens the Pathao app/website prefilled with addresses; the chef completes booking inside Pathao. Auto-detecting "delivered" from Pathao isn't possible without their Merchant API (B2B contract). For now: chef manually taps "Delivered" once Pathao confirms drop-off. If you have a Pathao Merchant API account, share creds and I'll wire the real API.
- **Fare estimate**: I'll use a public Pathao Instant fare formula (base ~৳60, ~৳12/km — adjust to current rates). The estimate is shown as "powered by Pathao" and is for display only; the actual fare is charged inside Pathao app at booking.
- Files touched (high level): `src/routes/{index,checkout,admin,rider,account}.tsx`, `src/components/{account-sheet,account-panel,order-tracking,delivery-quote,rider-*,live-rider-map*}.tsx`, `src/lib/{delivery-pricing,delivery.functions,notify.functions,orders.functions}.ts`, `src/components/global-tab-bar.tsx`, plus a migration to strip rider roles and add the new status.

## Open questions before I build

1. **Pathao Merchant API access?** If yes, real booking + status sync. If no, deep-link + manual chef confirmation (default).
2. **Drop rider tables** or keep them dormant? (Default: keep.)
3. **Existing "in flight" orders** that already have an assigned rider — let them finish on the old flow, or force-migrate to manual? (Default: let them finish.)
4. **Fare formula** — do you have Pathao Instant's current rates, or should I use a sensible default (base ৳60 + ৳12/km) and make it editable from admin?
