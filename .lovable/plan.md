# Chef-controlled delivery: Own rider OR Pathao

## What changes

### 1. Chef settings (one new section)
Add a "Delivery method" section in the chef profile/settings:
- **Radio A — "I have my own delivery person"**
  - Input: `Delivery charge (৳)` — fixed per-order fee the chef charges customers
  - Optional: `Free delivery above ৳X` (leave blank to disable)
- **Radio B — "Use Pathao Instant Delivery"**
  - No inputs — fare is auto-estimated at checkout
  - Note shown: "When an order comes in, you'll book the Pathao ride from your phone using the customer's address we provide."

Stored on `chefs` table:
- `delivery_mode` text — `'own' | 'pathao'` (default `'pathao'`)
- `own_delivery_fee` integer — used when mode is `'own'`
- `own_free_delivery_above` integer nullable

### 2. Checkout — single delivery line
Replace the 3-option Walker/Cyclist/Scooter selector entirely. Show one row per chef:
- **If chef = own rider:** shows `Delivery charge: ৳{fee}` with subtitle "set by chef" (or "Free delivery" if threshold met). Instant, no spinner.
- **If chef = Pathao:** shows skeleton "Fetching from Pathao…" briefly, then `Delivery charge: ৳{fee}` with subtitle "powered by Pathao".

### 3. Pathao fare estimation (no API)
Pathao Instant has no public API. Realistic options:
- **(a) Built-in formula** that mirrors Pathao Instant's published rates (base ৳60 + ৳15/km, peak/night surcharge, minimum ৳70). Configurable from admin so you can tune as Pathao rates change. **This is what I'll build.** Fast, no external dependency, no scraping risk, fare is shown as an estimate ("powered by Pathao").
- **(b) Server-side scrape of Pathao's quote page** — fragile, breaks the moment Pathao changes their HTML, and Pathao actively blocks server IPs. **Not recommended.**

The `quoteDelivery` server function will:
1. Look up chef's `delivery_mode`.
2. Mode `own` → return `{ mode: 'own', fee, label: 'set by chef' }` instantly.
3. Mode `pathao` → compute distance from chef → customer via existing OSRM route, apply the Pathao formula, return `{ mode: 'pathao', fee, km, label: 'powered by Pathao' }`. The "Fetching from Pathao…" loader is shown for UX even though the math is local — it's an estimate of the Pathao fare, not a fake call.

### 4. Chef order screen
When chef accepts a Pathao order, show a clear modal:
> **Book this delivery on Pathao**
> Customer address: `<full address>`
> Customer phone: `<phone>`
> Pickup: your kitchen
> Estimated Pathao fare: ৳X
>
> 1. Tap "Open Pathao" below
> 2. Paste the customer address as the drop-off location
> 3. Confirm the ride in Pathao
>
> [Copy address] [Open Pathao] [I've booked it]

Once chef taps "I've booked it" → status → `out_for_delivery`. Then "Mark delivered" as before.

For `own` mode chefs, the existing chef flow stays (no Pathao modal).

### 5. Customer-side display
- Order summary line: `Delivery: ৳X (set by chef)` or `Delivery: ৳X (powered by Pathao)`.
- Order tracking: "Out for delivery" — for Pathao orders, subtitle "Delivered by Pathao Instant".

## Database (one migration)
- `chefs`: add `delivery_mode`, `own_delivery_fee`, `own_free_delivery_above`.
- `orders`: add `delivery_mode` text (snapshot at order time so changes later don't rewrite history).
- Default existing chefs to `'pathao'` with `own_delivery_fee = 0`.

## Files touched
- **New:** `src/lib/pathao-fare.ts` (the formula, pure + tested).
- **Edit:** `src/lib/delivery.functions.ts` (new return shape), `src/components/delivery-quote.tsx` (single-row UI), `src/routes/checkout.tsx` (consume new shape), `src/routes/chef.tsx` (delivery-mode settings + booking modal), `src/components/order-tracking.tsx` (subtitle), `src/lib/orders.functions.ts` (snapshot mode/fee on insert).
- **Delete:** the 3-rider-type pricing presentation in `delivery-quote.tsx` (keep `delivery-pricing.ts` file but stop using it for new orders; old orders still render fine).

## Open questions (answer or I'll use defaults)
1. **Pathao formula defaults** — I'll use base ৳60 + ৳15/km, min ৳70, +৳15 peak (12–14h, 19–21h), +৳20 late night (21–24h). OK? You can tune in admin later.
2. **Free-delivery threshold for own-rider chefs** — keep optional (default off)? Yes by default.
3. **Existing chefs** — default to Pathao mode with ৳0 own-fee. They can switch to own-rider anytime from settings. OK?
