# Simplify Payments to Manual bKash MVP

## Goal
Rip out SSLCommerz + ledger system. Replace with a manual bKash flow where customers pay to a single platform bKash number, submit a TrxID, and admin verifies + tracks earnings/payouts manually.

## What gets removed

**Code (delete):**
- `src/lib/sslcz.functions.ts`
- `src/lib/sslcz.server.ts`
- `src/routes/api/public/sslcz/success.ts`
- `src/routes/api/public/sslcz/fail.ts`
- `src/routes/api/public/sslcz/cancel.ts`
- `src/routes/api/public/sslcz/ipn.ts`
- `src/hooks/use-wallet-ledger.ts`
- `src/components/admin-finance.tsx` (replaced by new simpler version)

**Secrets (keep but unused):** `SSLCZ_STORE_ID`, `SSLCZ_STORE_PASSWORD` — leave in place; harmless.

**DB (drop):**
- `wallets`, `wallet_ledger` tables + related triggers/functions (`wallet_balance`, ledger auto-post triggers)
- `pending_orders`, `payments` tables (SSLCommerz-specific)
- `admin_finance_config` (keep if you still want admin-editable commission %; otherwise drop)

**Kept as-is:** `chef_payouts`, `chef_payout_requests`, `rider_payouts` — these already model manual bKash payouts.

## What gets added

**DB — new fields on `orders`:**
- `payment_status` text default `'pending'` (`pending` | `paid` | `rejected`)
- `bkash_sender_number` text
- `bkash_trx_id` text
- `payment_submitted_at` timestamptz
- `payment_verified_at` timestamptz
- `payment_verified_by` uuid
- `chef_earning` integer (admin sets per order)
- `rider_earning` integer (admin sets per order)
- `platform_profit` integer generated/computed = total − chef_earning − rider_earning

**DB — single config row:**
- `platform_bkash_number` text on `admin_finance_config` (or new `platform_settings` table) — the number customers send money to.

## New customer flow (checkout)

1. Customer reviews cart on `/checkout`.
2. Single payment card shows: **"Send ৳X to bKash: 01XXXXXXXXX (Send Money)"** with copy-button + "How to pay" expander.
3. Two inputs: **bKash number you sent from** + **Transaction ID (TrxID)**.
4. Tap **"I've Paid — Submit Order"** → creates order with `payment_status='pending'` and stores TrxID. Shows "Awaiting verification" screen.
5. Customer sees pending status in `/orders` until admin verifies.

No SSLCommerz redirect, no gateway page, no IPN.

## New admin dashboard (`/admin` Finance tab)

Replace `admin-finance.tsx` with three sections:

1. **Settings card** — edit platform bKash number + commission % (optional reference for manual earning split).
2. **Pending payments table** — orders with `payment_status='pending'`. Columns: Order ID, Customer, Amount, TrxID, Sender #, Submitted at. Actions: **Mark Paid** / **Reject**. Marking Paid notifies chef and unlocks order for cooking.
3. **Earnings & weekly settlement**:
   - Per-chef summary: orders this week, total order value, chef earning total, paid/unpaid.
   - Per-rider summary: deliveries this week, rider earning total, paid/unpaid.
   - Platform profit total for the week.
   - Per-order row: editable chef earning + rider earning (admin sets), Save button.
   - "Mark weekly payout paid" button per chef/rider → inserts into existing `chef_payouts` / `rider_payouts` with bKash TrxID.

Status badges: green `Paid`, yellow `Pending`, red `Rejected`.

## Chef & Rider wallet UIs

Simplify `chef-wallet.tsx` and `rider-wallet.tsx`:
- Show **This week earnings** (sum of `chef_earning`/`rider_earning` for their delivered+paid orders this week)
- Show **Lifetime earned** and **Total paid out** (from `chef_payouts`/`rider_payouts`)
- Show **Pending payout = earned − paid out**
- Recent activity: list of orders with earning amount + payout status

No ledger, no live balance computation.

## Order lifecycle changes
- Order created → `payment_status='pending'`, group status `Placed` but **chef cannot accept** until admin marks Paid.
- Admin marks Paid → group status stays `Placed`, chef gets push notification "New order received".
- Chef rejects/admin rejects payment → order auto-cancels.

## Files touched

**Delete:** 6 SSLCommerz files, `use-wallet-ledger.ts`, `admin-finance.tsx`.

**New:**
- `src/components/admin-finance-mvp.tsx` (settings + pending payments + earnings)
- `src/components/admin-pending-payments.tsx`
- `src/components/admin-earnings-settlement.tsx`
- migration: drop ledger/SSLCommerz tables, add columns to `orders`, add `platform_bkash_number`

**Edited:**
- `src/routes/checkout.tsx` — replace bKash gateway button with manual TrxID submission form
- `src/routes/orders.tsx` — show "Awaiting verification" for pending orders
- `src/routes/admin.tsx` — swap finance tab to new component
- `src/components/chef-wallet.tsx`, `src/components/rider-wallet.tsx` — simplified earnings view
- `src/integrations/supabase/types.ts` (auto-regenerated)

## Confirmation needed before I start
This permanently drops `wallets`, `wallet_ledger`, `pending_orders`, `payments` tables and any data in them (currently mostly test data). Confirm OK to proceed.
