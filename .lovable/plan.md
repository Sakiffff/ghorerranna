# Chef Referral System

A focused plan to add referrals end-to-end. I'll explore the existing chef signup, dashboard, and admin code before writing migrations so the new columns slot in cleanly.

## 1. Database (one migration)

**`chefs` table — new columns**
- `referral_code text unique` — generated server-side, format `XX#` (first 2 letters of kitchen name, uppercase + auto-increment).
- `referred_by uuid references public.chefs(id)` — referring chef.
- `referral_code_used text` — snapshot of the code they entered (for audit / unresolved cases).
- `valid_referral_count integer default 0` — denormalized counter, maintained by trigger.
- `reward_status text default 'pending' check in ('pending','eligible','rewarded')`.
- `reward_marked_at timestamptz`, `reward_marked_by uuid`.

**Backfill**: every existing chef gets a unique code via a one-shot SQL block using the same `XX#` rule.

**Function: `public.generate_chef_referral_code(_name text) returns text`**
- Takes uppercase first 2 letters (fallback `CH` if name shorter).
- Loops finding the next free numeric suffix; advisory lock to avoid races.

**Trigger on `chefs` BEFORE INSERT**: if `referral_code` is null, set it via the function. Also, BEFORE INSERT/UPDATE, if `referral_code_used` is set and `referred_by` is null, resolve it to the matching chef id.

**Validity rule** — a referred chef is "valid" when:
- `verified = true` (profile completed/verified by admin already implies profile done), AND
- the referring user's `auth.users.phone_confirmed_at is not null` (phone verified), AND
- no duplicate: only one chef row per `user_id` (already enforced) and the referrer ≠ referred.

**Trigger: recompute referrer's `valid_referral_count`** on chef insert/update/delete. When count crosses 5 and `reward_status='pending'`, set to `'eligible'`. Admin notification = a row in `notifications` for every admin user.

## 2. Server functions (`src/lib/referrals.functions.ts`)

- `getMyReferralStats()` — auth'd chef: returns `{ code, link, validCount, totalCount, goal: 5, rewardStatus }`.
- `listMyReferredChefs()` — auth'd chef: their referred chefs with validity flags.
- `adminListReferrers()` — admin: aggregated table rows.
- `adminListReferredFor(chefId)` — admin: breakdown rows.
- `adminMarkRewarded(chefId)` — admin: set `reward_status='rewarded'`.
- `adminOverrideReferral(chefId, referrerChefId)` — admin: set `referred_by` manually; trigger recomputes counts.

All admin fns check `has_role(userId, 'admin')` server-side.

## 3. Signup form

- `src/routes/chef.tsx` onboarding form: add optional **Referral Code** input.
- Read `?ref=` from URL on mount; prefill the field.
- On chef-row insert, include `referral_code_used` (uppercased, trimmed).

## 4. Chef dashboard — "My Referral Code" card

- New component `src/components/chef-referral-card.tsx` shown in the chef profile/dashboard area.
- Displays code with copy button (sonner toast), shareable link `https://ghorerrannaapp.com/chef-signup?ref=CODE` (uses current origin in dev), progress bar `validCount/5`, Aarong gift message.

## 5. Admin panel — Referrals tab

- New tab in `src/routes/admin.tsx` (or new component `src/components/admin-referrals.tsx`) rendering:
  - Top table: referrers with totals, valid count, reward status, "Mark rewarded" button.
  - Expandable row → breakdown table of their referred chefs with ✓/✗.
  - "Override referral" small form to fix mis-attributions.

## 6. Admin notification

- Trigger inserts a `notifications` row for each admin (`user_roles.role='admin'`) when a chef hits 5 valid referrals — title: `"<Name> (CODE) reached 5 valid referrals — eligible for Aarong gift"`.

## 7. Tests

New `src/lib/__tests__/referrals.test.ts` (vitest, mock supabase client) covering:
- `getMyReferralStats` returns shape with link and progress.
- `adminMarkRewarded` blocks non-admins.
- `adminOverrideReferral` blocks non-admins.

Plus a focused integration check on the SQL: a small migration self-test isn't easy here, so I'll verify the trigger logic via a `psql` query after the migration runs (insert two test chefs in a transaction → roll back).

## Files touched

- **Migration** (new) — schema, function, triggers, backfill.
- **New**: `src/lib/referrals.functions.ts`, `src/lib/referrals.server.ts`, `src/components/chef-referral-card.tsx`, `src/components/admin-referrals.tsx`, `src/lib/__tests__/referrals.test.ts`.
- **Edit**: `src/routes/chef.tsx` (signup field + render referral card), `src/routes/admin.tsx` (new tab), `src/lib/types.ts` (extend `ChefRow`).

## Open questions

1. Reward = "Aarong gift" copy confirmed; goal = **5 valid referrals**. OK?
2. Referral link domain: I'll use `https://ghorerrannaapp.com/chef-signup?ref=...` as in your prompt — the chef-signup route doesn't exist as a separate path; chef onboarding lives at `/chef`. Should the link be `/chef?ref=...` instead, or do you want me to add a `/chef-signup` alias route?
3. "Phone verified" — currently Supabase Auth phone confirmation isn't wired in this project (signup is email + Google). Should I treat **profile completed + verified by admin** as the validity gate for now, and add phone-verified later when phone auth ships?
