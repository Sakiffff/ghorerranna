# Catering & Daily Meal Plans

This is a large new pillar. Building it in one batch will be unstable, so I'll ship in 3 stages. Confirm the plan and I'll execute stage 1 immediately, then continue.

## Stage 1 — Foundations (DB + Navigation shell)

### Database (one migration)
Tables (all with RLS + GRANTs):
- `chef_catering_config` — per-dish: min/max guests, notice hrs, price/person, description, enabled flag.
- `chef_meal_plan_config` — per-dish: meal_types[], days[], min_duration_days, max_subscribers, delivery_areas[], notes, delivery_times[], daily_capacity, price_per_meal, enabled flag.
- `catering_requests` — event_type, guests bucket, event_date, location, cuisine, budget_per_person, notes, status (pending/reviewing/matched/completed/cancelled), assigned_chef_id, admin_notes.
- `meal_plan_requests` — quote-style intake (for the "request a plan" flow).
- `meal_plan_subscriptions` — first-class recurring orders: customer_id, chef_id, dish_id, meal_types[], people, delivery_time, days_of_week[], start_date, end_date, status (pending/active/paused/completed/cancelled), price_per_day, pause/resume timestamps.
- `meal_plan_deliveries` — per-day scheduled delivery rows: subscription_id, scheduled_for, status (scheduled/delivered/skipped), order_id (nullable link).

RLS: customers see/manage own requests + subscriptions; chefs see ones assigned to them; admins all.

### Navigation
- Add "Catering" tab to `mobile-tab-bar.tsx` + `global-tab-bar.tsx` (chef-hat icon). Slot replaces nothing; tab bar becomes 6 items with the cart staying centered.
- New route `src/routes/catering.tsx` with two top tabs: "Catering" and "Meal Plans".

## Stage 2 — Customer-facing flows

### Catering tab
- Hero + chef list (chefs with any `chef_catering_config.enabled`): name, cuisines, starting price/person, max guests, notice, rating.
- "Request Quote" button → modal form (event type, guests bucket, date, location, cuisine, budget, notes) → inserts `catering_requests`, notifies admin.

### Meal Plans tab (first-class)
- Browse chefs offering plans + their dish offerings, delivery times, days, price.
- "Subscribe" flow (multi-step sheet):
  1. Pick meals (breakfast/lunch/dinner/multiple)
  2. People, delivery time, days of week
  3. Start date + duration (1w/2w/1m/custom end date)
  4. Address (reuse saved address)
  5. Price estimate + confirm
- On submit: insert `meal_plan_subscriptions` (status=pending) + pre-create upcoming `meal_plan_deliveries` rows for first 30 days; notify admin + chef.
- Secondary "Request a custom plan" button → `meal_plan_requests` for users who don't find a fit.

### Customer "My Meal Plans" (under Account or inside Catering)
- Active subscriptions with: chef, meal, time, remaining days, next delivery.
- Actions: Pause, Resume, Cancel, Extend.

## Stage 3 — Chef & Admin

### Chef dashboard
- In the dish editor (`src/routes/chef.tsx`), add two collapsible toggles:
  - "Available for Catering" → reveals catering config fields.
  - "Available for Daily Meal Plans" → reveals plan config fields.
- New chef section "Meal Plan Subscribers" listing active subscriptions assigned to them with daily delivery checklist.

### Admin
- New admin tabs in `src/routes/admin.tsx`:
  - **Catering Requests** — table with status filter, assign chef, status update, notes, contact buttons.
  - **Meal Plan Requests** — same shape.
  - **Active Meal Plans** — view/manage all subscriptions.

## Technical notes
- Recurring deliveries: generated as concrete rows so pause/cancel/extend are straightforward; a daily server-fn (callable on subscription change) rebuilds future rows.
- Pricing: `price_per_meal × meals_per_day × delivery_days_in_range`.
- Notifications reuse existing `notifications` + push system.
- Each new public table gets explicit GRANTs and RLS policies per house rules.

## Open questions
1. **Payments for subscriptions**: collect upfront for the whole period, or per-week billing? (Defaulting to upfront unless you say otherwise.)
2. **Delivery for subscriptions**: reuse rider system per-day, or chefs self-deliver for plans? (Defaulting to reusing rider system.)
3. Should "Catering" replace one of the current bottom tabs (Offers?) or sit as a 6th item next to it?

Reply with answers (or "use defaults") and I'll start Stage 1 (migration + nav shell) right away.
