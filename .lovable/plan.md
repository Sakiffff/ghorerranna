## Goal

Get **Ghorer Ranna** ready for a real public launch in Dhaka. Two parts:
1. **Ship the missing operational features** (most importantly delivery rider tracking) so orders actually get to people.
2. **Add the growth hooks** that turn a curious visitor into a signed-up, paying customer.

---

## Part 1 — Launch-readiness features

### A. Delivery rider system (priority)

Right now an order goes Placed → Cooking → On the way → Delivered, but there is no "rider" entity. We need:

- New role `rider` in `app_role` enum + a `riders` table (name, phone, vehicle, photo, current_lat/lng, is_online, current_chef_area).
- New columns on `order_groups`: `rider_id`, `picked_up_at`, `delivered_at`, `delivery_otp` (4-digit code customer reads to rider on handover).
- **Rider app view** (`/rider`): list of nearby "Cooking" orders ready for pickup → accept → "Picked up" → "Delivered (enter OTP)".
- **Customer side**: when status = "On the way", show rider name, photo, phone (call button), and a live ETA. Optional: live location pin on a small Leaflet/OpenStreetMap map (free, no API key).
- **Chef side**: see which rider accepted, call button.
- Realtime: extend the existing `order_groups` realtime channel so rider assignment updates push instantly.

### B. Things that are missing or half-built

| Area | Gap | Fix |
|---|---|---|
| Auth | Only email/password. Most BD users won't verify email. | Add **Google sign-in** + **phone/OTP** sign-in. |
| Address | Free-text only. Riders can't find houses. | Add proper address form: area dropdown, road/house, landmark, optional pin-on-map. Save to a `customer_addresses` table for reuse. |
| Payment | bKash trx ID is typed manually with zero verification. | Either (a) keep manual but add admin "verify payment" queue, or (b) add Cash-on-Delivery option as default to remove friction. Recommend **adding COD** for launch — bKash trust is low when typed by hand. |
| Order receipts | No email/SMS confirmation. | Send order-placed and out-for-delivery notifications via the auth-email infra (and later SMS). |
| Search | Works on dish name only. | Add "near me" sort using chef area vs. customer area. |
| Refunds / disputes | Disputes table exists but no customer UI. | Add "Report a problem" button on delivered orders → opens dispute form. |
| Stock | `daily_stock` exists in DB but UI ignores it. | Decrement on order, hide dish when 0, show "Only 2 left today" badge. |
| Chef onboarding | Anyone can become a chef instantly. | Require admin approval before `verified=true` and dishes go live. |
| Legal | No T&Cs, privacy, refund policy. | Add 3 static routes: `/terms`, `/privacy`, `/refund-policy`. Required before asking for payment. |
| Trust | No "About / How it works" depth, no FAQ. | Add `/about` and `/faq` pages. |
| Mobile polish | Cart/orders sheets are good but nav cramped on mobile. | Add bottom tab bar on mobile (Home, Orders, Cart, Account). |

### C. QA pass before launch

- Sign up two test accounts (customer + chef + rider) end-to-end on a real phone.
- Place an order, advance through every status, leave a review, file a dispute, resolve it as admin.
- Test on slow 3G (Dhaka reality).
- Check empty states: no chefs in your area, no orders, no favorites.

---

## Part 2 — Make people *want* to sign up

The current homepage is pretty but doesn't give visitors a reason to create an account *before* they want to order. Add these growth hooks:

### 1. Browse-without-signup, gate at the right moment
Already works — keep it. **Only** require sign-in at "Add to cart" (current behavior is good). Don't gate browsing.

### 2. Signup incentive — "৳100 off your first order"
- Add `promo_codes` table + `customer_promos` (user_id, code, used_at).
- Auto-issue `WELCOME100` to every new signup.
- Show a sticky banner: *"Sign up and get ৳100 off your first meal"* on the home page for logged-out users.

### 3. Referral program
- Each user gets a referral code (`profiles.referral_code`). When a friend signs up + orders, both get ৳100 credit.
- Add a "Refer a friend" card in the orders sheet with one-tap WhatsApp share (BD-native channel).

### 4. Social proof on the landing page
- Live count: *"237 home-cooked meals delivered this week"*.
- Top 3 chef cards with photo, rating, signature dish ("This week's favorites").
- Real review carousel pulled from the `reviews` table.

### 5. Urgency / scarcity (honest)
- *"Cooking starts at 11am — order by 10:30 for lunch"* countdown badge.
- *"Only 4 portions left"* on dishes with low stock (uses the `daily_stock` field once we wire it).

### 6. Story-led hero
The current hero is good. Add a 30-second story strip below it:
*"Meet Rashida Apa — feeding her 3 kids by cooking your dinner"* with a photo and a "See her menu" button. Humans buy from humans, not from grids.

### 7. Onboarding email (uses Lovable Auth Emails)
Welcome email after signup with their ৳100 code, top 5 chefs near them, and "complete your profile" CTA.

### 8. WhatsApp ordering shortcut
Click-to-WhatsApp button: "Order via WhatsApp" — opens a chat to your support number with cart pre-filled. Many older customers in Dhaka prefer this.

### 9. Chef-side growth
Chefs are your supply. Add `/cooks` landing page: *"Earn ৳15,000–40,000/month from your kitchen. We handle delivery and payments."* with a signup form. Without supply, demand churns.

---

## Suggested rollout order

```text
Week 1  → Rider system + COD payment + address form + admin chef approval
Week 2  → Promo codes + welcome ৳100 + referral + onboarding email
Week 3  → Stock + ETA + WhatsApp shortcut + legal pages + FAQ
Week 4  → Mobile bottom-tab nav + chef story strip + live social proof + soft launch
```

---

## What I'll build first if you approve

A focused first batch (1 chat turn each):

1. **Rider system end-to-end** (DB + rider route + customer/chef UI updates).
2. **Cash-on-Delivery + structured address form**.
3. **Welcome promo + referral code system**.
4. **Legal pages + FAQ + admin chef-approval gate**.

Approve and I'll start with rider tracking — it's the single biggest blocker to telling real people to sign up.