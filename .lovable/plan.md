## Smart Hyperlocal Delivery Pricing Engine

Currently delivery is a flat ৳60 hardcoded in checkout. We'll replace it with an estimate-based, hyperlocal pricing engine that's cheap for nearby orders, fair to riders, and resistant to abuse.

### 1. Pricing model (estimate-based, not actual time)

Customer-facing breakdown shown at checkout & in order summary:
- **Delivery Fee** (base + distance/time band)
- **Busy Hour Fee** (only when surge active)
- **Rain Support Fee** (only when weather active)

Internal calculation uses the **expected** route from OSRM (already integrated in `src/lib/routing.ts`) — never actual rider completion time, to prevent abuse.

**Base bands (by expected duration from chef → customer):**
| Expected time | Base fee |
|---|---|
| ≤ 10 min (≤ ~2 km) | ৳20 |
| 10–20 min | ৳30 |
| 20–35 min | ৳38 |
| 35–50 min | ৳48 (long-zone, soft-discouraged) |
| > 50 min | rejected at checkout — "outside service area" |

**Surge multiplier** (applied to base only): 1.0 / 1.1 / 1.2 / 1.3 max.
**Weather fee** (flat add-on): light rain +৳10, medium +৳15, heavy +৳20.

### 2. Rider payout (separate from customer price)

Rider earns the full delivery fee + weather fee + surge delta + effort bonus based on **expected** time band:
- 20–35 min expected → +৳10
- 35–50 min expected → +৳20

Actual completion time is logged but only triggers a small bonus if it's *faster* than expected (rewards efficiency, never slowness).

### 3. Hyperlocal matching

- `cooks` listing & home feed: sort chefs by distance from user's saved address (already have `chefs.lat/lng` and `customer_addresses.lat/lng`); soft-filter chefs > ~6 km away.
- `broadcastJobToRiders` (in `src/lib/data.ts`): rank riders by haversine distance to chef and offer to nearest 3 first, then expand.

### 4. Admin controls (new table + admin UI tab)

New table `delivery_pricing_config` (single row, admin-editable):
- base fee bands (json)
- surge tiers & cap
- weather fees
- nearby radius (km)
- effort bonus thresholds

Edited live from `/admin` → new "Delivery Pricing" card. Changes apply immediately (server reads on each quote).

### 5. Server function: `quoteDelivery`

`src/lib/delivery.functions.ts` — given `{chef_id, customer_lat, customer_lng}`:
1. Fetch config + chef coords.
2. Call OSRM for expected duration/distance.
3. Detect current surge (time-of-day rule: lunch 12–2, dinner 7–10 = busy).
4. Optional weather fetch (Open-Meteo, free, no key) for chef area.
5. Return `{ base, surge, surgeMultiplier, weather, weatherLabel, total, expectedMin, etaText }`.

Checkout calls this on mount & whenever pin changes; cart shows the live quote.

### 6. Batch deliveries (lightweight v1)

When chef marks "Find riders", check for other `Cooking` groups from same chef heading to customers within 1.5 km of each other & offered in last 5 min. If matched, mark `batch_id` on both groups so a rider sees them as one combined job with a small +৳15 bonus per extra stop. (Schema-only foundation; UI can iterate later.)

### 7. Abuse prevention

- Payout always derived from **expected** route stored at order placement (`expected_duration_min`, `expected_distance_km` columns on `orders`).
- Actual delivery time only used to compute *speed bonus* (max +৳5 if ≥ 20% faster than expected).
- Slow deliveries never increase payout.

### Files to add/edit

**New:**
- `src/lib/delivery.functions.ts` — `quoteDelivery` server fn + helpers
- `src/lib/delivery-pricing.ts` — pure pricing math (shared)
- `src/components/delivery-quote.tsx` — breakdown UI
- `src/components/admin-delivery-pricing.tsx` — admin editor card

**Edit:**
- `src/routes/checkout.tsx` — replace ৳60 with live quote
- `src/components/cart-panel.tsx` — show live delivery estimate
- `src/lib/data.ts` — `placeOrder` accepts expected route fields; `broadcastJobToRiders` ranks by distance
- `src/routes/admin.tsx` — mount admin pricing card

**Migration:** add `delivery_pricing_config` table (singleton, admin RW, public read), add `expected_duration_min`, `expected_distance_km`, `surge_multiplier`, `weather_fee` columns to `orders`, add `batch_id` to `order_groups`.

### Out of scope (keep for later)

- Real-time GPS-based traffic (OSRM doesn't expose traffic; we use time-of-day surge as proxy).
- Map provider swap to Google/Mapbox (OSRM works fine for v1; routing layer is already abstracted in `src/lib/routing.ts`).
- Full multi-stop route optimization beyond pairwise batching.