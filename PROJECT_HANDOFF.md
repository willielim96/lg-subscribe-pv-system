# LG PV Tracker - Project Handoff

Shared by Claude and ChatGPT. Read this file and AGENTS.md before changing anything.
Last updated: 2026-11-14 (Claude). Status: LIVE in production since 2026-11-14 (PR #1 + PR #2). New work: feature branch + PR as below.

## 1. Where things are

| Item | Value |
|---|---|
| GitHub | https://github.com/willielim96/lg-subscribe-pv-system |
| Production site (Vercel, branch main) | https://lg-subscribe-pv-system.vercel.app |
| Vercel project | team lg-pv, project lg-subscribe-pv-system, Git connected 2026-11-14 |
| Supabase PRODUCTION | project agxbbugecvnaixnamyut (real customer data - never touch without owner approval) |
| Supabase TEST | project lg-pv-test (zcoeucezvfyispcrlvtw) - used only by Vercel Preview |
| Old static site | index.html on main is served by GitHub Pages (legacy, localStorage only) |

Vercel environment variables: Production = production Supabase; Preview = test Supabase. Only the URL and the publishable key are used (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY). No secret or service-role key is used anywhere in the app.

## 2. Development workflow (fixed - both AIs follow this)

1. Before editing: read the latest code on GitHub (main and any open PR branches) and this file. Do not overwrite work done by the other AI; build on top of the newest branch.
2. Every change goes on a feature branch and a Pull Request. Never commit directly to main.
3. Test on the Vercel Preview URL of the PR. Preview uses the TEST database only.
4. Run npm test, npm run typecheck and npm run build (GitHub Actions CI also runs them).
5. Never merge to main and never change Production (site or database) without the owner's explicit confirmation.
6. Database changes: save the SQL as a new file in supabase/migrations, explain it to the owner, apply to TEST first, and apply to PRODUCTION only after the owner confirms launch.
7. Never commit passwords, secret keys or .env files (.gitignore already blocks .env*).
8. The owner does not use local Git. Changes are made through GitHub (web or connector).
9. Reply to the owner in simple Chinese (Malaysia style), step by step.

Launch checklist (only when the owner says "go live"):
1. Merge the confirmed PRs into main (in order).
2. Apply confirmed migrations to the production Supabase project.
3. Confirm the Vercel Production deployment succeeded and its commit equals the latest main commit.
4. Update section 7 of this file, then report to the owner: repo URL, main commit ID, PR URLs, production URL, new features, database changes, open issues.

## 3. App structure

- app/page.tsx renders components/pv-dashboard.tsx (kept thin).
- components/: login-form, pv-dashboard (tabs, orders form and lists), order-search, commission-summary, customer-database, whatsapp-button.
- hooks/: use-pv-tracker (auth, load/save/cancel orders), use-customer-merges (merge history).
- lib/: pv.mjs (PV), commission.mjs (commission), customers.mjs (customer grouping, contract price), order-search.mjs (order filters), whatsapp.mjs (phone normalisation), order-mapping.mjs (app fields <-> database columns), orders.ts (agents, categories, form defaults), supabase/client.ts.
- tests/: node --test unit tests for all lib logic.
- Agents are fixed in lib/orders.ts: LGM121099 WILLIE LIM, LGM214656 LIEU WEI TIAN.

## 4. PV rules (lib/pv.mjs - do not change without owner approval)

- Pending (no installation date) = 0 PV. Cancelled = 0 PV.
- Cash Buy: PV = manual base PV entered, plus 300 for installed water purifiers while the promotion is active.
- Subscribe: (monthly fee - RM10 if Existing+New / New+New) x 17 (5-year) or x 20 (7-year).
- Half price offer (first 9 months 50%): PV uses the NORMAL monthly fee.
- Special price: the discounted monthly fee is stored and used.
- Water purifier: +300 PV per installed unit, once (in its installation month), with no fixed end date; the owner will notify when the promotion ends. Pending = no bonus. Changing the installation date recalculates automatically.
- Existing + New / New + New: the customer's monthly fee is reduced by RM10 every month; PV and contract total both use the reduced fee.
- Monthly targets shown: 15,000 PV and 22,100 PV. PV counts in the installation month.

## 5. Commission rules (lib/commission.mjs - do not change without owner approval)

Per agent, per installation month, cancelled and pending orders excluded:
- Subscribe basic: Subscribe PV x 15% (owner rule 2026-11-14: no 70% / 30% split, no deferred commission).
- Cash Buy: final Cash Buy PV (manual base PV + applicable 300 water purifier bonus) x 15%, once. cash_price is informational and does not affect commission; missing prices do not make commission incomplete.
- Performance bonus on total PV: 5% (<5,100), 6% (5,100+), 8% (10,200+), 10% (17,000+), 12% (22,100+).
- Allowance by total PV: RM800 (5,000+), RM1,000 (8,500+), RM1,500 (12,000+), RM2,500 (15,000+), RM3,000 (20,000+), RM4,000 (30,000+).
- Support fund Oct-Dec 2026 only: RM500 (7,500+ PV), RM1,000 (15,000+ PV).
- Payout month = month after installation month.

## 6. Customer Database rules (lib/customers.mjs)

- Customers are derived from orders on the fly; no customer table, no duplicated customer data.
- Same name + same phone = one customer. Same name + different phone = different. Different names + same phone = flagged for the owner, never auto-merged. No phone = never merged.
- Phones normalised: 0xx -> 60xx (Malaysia), 8-digit 6/8/9xxxxxxx -> 65 (Singapore), +60/+65 kept.
- Contract total: normal = fee x months; half price = 9 months at 50% then full fee; Existing+New = (fee - RM10) x months; special = discounted fee x months; Cash Buy = one-off cash price. 5 years = 60 months, 7 years = 84 months.
- Manual merge stores (from_order_id, into_order_id) in customer_merges. Orders are never changed; undo sets undone_at, so history is kept.
- A merged customer keeps the name and phone of the customer it was merged INTO; names from merged-in orders never overwrite it. To rename, edit the order.
- Special Price orders: normal_monthly_fee holds the discounted fee; original_monthly_fee (optional) holds the original price and is shown in Purchase History.

- Customer details and Purchase History omit contract totals. Monthly fees and Cash Buy pricing remain visible.

## 6b. Orders: notes and search

- The Orders / PV dashboard compares both agents for the selected installation month. Each card shows Approved PV, waiting Credit PV, combined PV, and the gaps to both targets based on Approved PV.

- The order form uppercases English letters in Order Number and Model during entry and paste, preserving the cursor position.

- The cancelled list offers confirmed permanent cancellation. Finalized orders leave the recoverable list, customer cards, purchase history and order search. Customers with no remaining orders are hidden. Underlying records and merge links are preserved. Database constraints prevent restoring them.

- The dashboard targets also show installed PV excluding waiting Credit. Credit cards show Malaysia calendar days since key-in and sort oldest first.

- The dashboard shows the number of active orders in the selected agent's Credit tab across all months. The targets row shows waiting Credit PV for the selected agent and installation month as a subset of installed PV. Credit is an independent flag. Active Credit orders appear in their own tab, for the selected agent across months. Removing the flag returns the order to its usual list. Approve clears Credit and opens the installation month, or Waiting List if no date is set. Reject cancels the order and opens 已取消; restoring returns it to Credit. A Credit flag itself does not affect PV or commissions. The new flag defaults to false and leaves existing notes intact.

- Order search displays the result count without PV totals or per-order PV.
- Active search results include 修改 / 安装, which opens and focuses the existing edit form for that order.

- New orders require an explicit agent and product selection. Subscribe also requires contract and offer selections, including Normal price when there is no offer. Editing keeps the saved choices.

- Customer names are uppercased during entry and on save. Clear the installation date before saving to put an order on the Waiting List.

- Order Number disables browser completion and ignores Enter from the field so a scanner suffix or accidental Enter does not submit the form. Tab and the Save button still work.

- Notes: orders.notes, editable in Add Order and Edit Order, shown on order cards and Purchase History.
- Order search tab (components/order-search.tsx, lib/order-search.mjs): partial name / phone / order number, agent, status (Pending / Installed / Cancelled), date range on Key-in date or Installation date.
- Export Excel: removed at the owner's request (2026-11-14). Do not add it back unless asked.

## 7. Database (Supabase)

Production tables: orders, agents, app_users, order_audit_log, customer_merges (added 2026-11-14). RLS on all; access only for users in app_users (function is_app_user()). Authenticated users may select/insert/update orders; delete is not granted.

orders columns: id, order_number (unique), agent_code (FK agents), customer_name, customer_phone, category, product_model, order_type (Subscribe / Cash Buy), contract_years (5/7), normal_monthly_fee, original_monthly_fee (added by migration 0002, Special Price only), offer_type (Normal / Limited 50% off / Special price offer / Existing + New / New + New), cash_price, cash_buy_pv, status (Pending / Installed, must match installation_date), installation_date, keyed_at, notes, removed_at (set = cancelled), created_at, updated_at.

Migration log:
| File | Purpose | TEST | PRODUCTION |
|---|---|---|---|
| supabase/test-schema.sql (local copy of production structure) | build the test project | applied 2026-11-14 | n/a |
| supabase/migrations/202611150001_customer_merges.sql | customer merge history | applied 2026-11-14 | applied 2026-11-14 (launch, owner approved) |
| supabase/migrations/202611150002_original_monthly_fee.sql | Special Price original monthly price | applied 2026-11-14 | applied 2026-11-14 (launch, owner approved) |

Note: supabase/migrations/202611140001_initial.sql in the local folder is outdated (different column names) and must never be run.

## 8. Progress

Launch 2026-11-14 (owner confirmed "go live"):
- Production migrations 0001 and 0002 applied first (additive; the 3 existing orders unchanged).
- PR #1 https://github.com/willielim96/lg-subscribe-pv-system/pull/1 merged into main (merge commit 9712356) - Commission page, WhatsApp button, Cash Buy price, blue theme.
- PR #2 https://github.com/willielim96/lg-subscribe-pv-system/pull/2 merged into main (merge commit a8cf4c6) - Customer Database, merge/undo, 15% commission, order notes, Special Price original price, order search/filter.
- Vercel Production deployment of main a8cf4c6: Ready; the live site uses the production Supabase project. Later doc-only commits on main also deploy automatically.

Open Pull Requests: none. Old branches feature/commission-whatsapp and feature/customer-database are merged and may be deleted.

Decided by the owner on 2026-11-14 (live since PR #2): 15% basic commission with no deferral; Existing+New = fee - RM10 for PV and contract; water purifier +300 PV per installed subscription unit, ongoing until the owner announces its end; merged customers keep their original name; notes; search/filter (no Excel export); Special Price original price.

Not done yet / open items:
- Audit history (order_audit_log table exists but the app does not write to it) and agent management UI.
- Water purifier promotion has no start date (all installed subscription water purifiers qualify until the owner announces the end).
- Production Supabase: "Allow new users to sign up" is ON (strangers still cannot read data). Recommend turning it off.
- Test database lg-pv-test still holds one test order TEST-SP-001 (safe to delete).

- Order form: the monthly fee input hides spinner arrows and releases focus on wheel scroll to prevent accidental fee changes. Decimal entry and numeric validation are retained.


- 2026-11-29 preview: Cash Buy manual PV starts blank and can be cleared without resetting to zero. Required nonnegative decimal validation remains. Order serialization converts an empty manual PV to numeric zero for other sale types.


- 2026-12-01 preview: SOF represents handwritten orders awaiting an official number and can repeat. A partial unique index exempts only case-insensitive, trimmed SOF. Other order numbers remain unique, including when replacing SOF during edits. Test migration verified multiple SOF inserts, distinct UUIDs, conversion to an official number, duplicate rejection, and conversion back; checks rolled back. Apply migration to production only on launch approval.


- 2026-12-29: Owner extended the water purifier +300 PV promotion indefinitely until further notice. Removed the 2026-12-31 cutoff. Pending orders earn zero; Cash Buy water purifiers also receive the 300 PV bonus on top of manual base PV. Tests cover year-end, January 2027 and June 2028.

- 2026-12-29: Owner changed Cash Buy basic commission to manual PV x 15%, paid once. This applies to saved and new eligible orders when the month is recalculated. Cash price remains stored for reference only. Updated the formula shown in Commission and removed the missing-price commission warning. Existing performance bonus, allowance and support calculations still use total PV.

- 2026-12-29 clarification: Cash Buy water purifier manual PV is the base score. Add 300 exactly once for installed orders and use final PV for both goals and the one-time 15% basic commission. Example 1700 + 300 = 2000 PV, commission RM300. Persist the base manual PV so repeated edits/reloads do not compound the bonus. Existing saved Cash Buy water purifier orders also recalculate under this rule.

- 2026-12-29: Cash Buy price entry requires positive whole-ringgit amounts (step 1). Hide spinner controls and release focus on wheel to avoid accidental value changes. Existing stored decimal prices are preserved; editing them requires entering a whole-ringgit price before saving.

- 2026-12-29: Manual PV entry also requires nonnegative integers (step 1), hides spinner controls, and releases focus on wheel. Existing fractional stored scores remain unchanged until the owner edits them to an integer.

- Integer entry clarification: Manual PV and Cash Buy price use text inputs with numeric keyboards, digits-only change handlers and integer patterns so decimal input is rejected during typing/paste, not just at save. Empty input is supported. Existing fractional values must be cleared and re-entered; no automatic rounding.
