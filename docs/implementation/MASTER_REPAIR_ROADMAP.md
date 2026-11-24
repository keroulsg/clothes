# GARMENTOS CLOUD — MASTER REPAIR ROADMAP

**Audit Date:** November 24, 2026  
**Auditor:** Principal Software Architect & QA Lead  
**Scope:** Actionable, prioritized repair plan to transition GarmentOS from **Staging Ready (Verdict C)** to **Production Ready (Verdict E)**.

---

## Phase 1 — PHPUnit Test Suite Remediation (COMPLETED — 100% PASS)

**Goal:** Achieve 100% test pass rate (601 passing tests, 0 failures, 6 skipped).  
**Status:** **COMPLETED & VERIFIED (Nov 24, 2026)** — Full suite passed in 84.69s (3,771 assertions).

1. **Task 1.1: Fix Undefined Variable Scope in `WaslatWorshService.php`** — **DONE**
   - *File:* `apps/api/app/Services/WaslatWorshService.php` (Line 871)
   - *Action:* Initialized `$seekerTenantId = $rfq->tenant_id` and added outsourced `JobOrder` creation for seeker.
   - *Result:* `WaslatWorshDirectAcceptanceRemovalTest` passed.

2. **Task 1.2: Enforce Fair Bidding Window in `WaslatWorshController.php`** — **DONE**
   - *File:* `apps/api/app/Http/Controllers/Api/WaslatWorshController.php` (Line 406)
   - *Action:* Changed fourth parameter to `true` for `$enforceOfferWindow`.
   - *Result:* All 5 tests in `WaslatWorshTimerAndFinancialAcceptanceTest` passed.

3. **Task 1.3: Mask Wholesale Prices on Public Storefront Catalog** — **DONE**
   - *File:* `apps/api/app/Services/StorefrontService.php` (Lines 310-318)
   - *Action:* Stripped `wholesale_price` and `wholesale_tiers` from public catalog responses for unapproved visitors.
   - *Result:* Both tests in `WholesaleStorefrontLifecycleTest` passed.

4. **Task 1.4: Align Registration Commercial Assertions** — **DONE**
   - *File:* `apps/api/tests/Feature/Batch0And1IndependentVerificationTest.php`
   - *Action:* Updated fixture to assert `pending_payment` on registration, and simulated realistic commercial subscription activation before catalog journey.
   - *Result:* Both tests in `Batch0And1IndependentVerificationTest` passed.

---

## Phase 2 — Frontend Hook & Linter Cleanup (Priority: P1)

**Goal:** Eliminate React Compiler bailouts and hook order violations.

1. **Task 2.1: Resolve Conditional Hook Calls in `ReceiveGoodsModal.tsx`** — **DONE**
   - *File:* `apps/web/src/components/procurement/ReceiveGoodsModal.tsx`
   - *Action:* Moved `useState` calls and `useEffect` above conditional early returns to ensure unconditional hook execution.
   - *Result:* Oxlint errors in file reduced from 10 to 0. Production build passes cleanly.

2. **Task 2.2: Add Missing Dependencies in `useEffect` and `useMemo`**
   - *Files:* `PlatformAdminDashboard.tsx`, `StorefrontCategoryPage.tsx`
   - *Action:* Include required memoization dependencies or wrap external loaders in `useCallback`.

3. **Task 2.3: Remove Unnecessary Synchronous `setState` in Effects**
   - *File:* `apps/web/src/components/inventory/ItemBarcodeLabelModal.tsx`
   - *Action:* Initialize state from props or trigger API load directly in response to opening event.

---

## Phase 3 — Staging Infrastructure Validation (Priority: P1)

**Goal:** Verify deployment against real PostgreSQL 16 and Redis 7.

1. **Task 3.1: PostgreSQL Staging Migration Verification**
   - *Action:* Execute `php artisan migrate:status` against a PostgreSQL 16 container to verify strict type handling, UUID casting, and migration idempotency.

2. **Task 3.2: S3 / Cloudflare R2 Credentials Configuration**
   - *Action:* Populate `.env` with `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_BUCKET`, and `AWS_ENDPOINT` and run `php artisan test --filter=StorageTest`.

3. **Task 3.3: Supervised Redis Queue Worker**
   - *Action:* Launch `php artisan queue:work redis --queue=high,default,notifications` and verify async receipt notifications and broadcast channels.

---

## Phase 4 — User Acceptance Testing (UAT) & Owner Demo (Priority: P2)

1. Verify live tenant e-commerce storefront (`alisa.garmentos.cloud`).
2. Verify B2B wholesale portal login and pricing discount display.
3. Verify live order tracker with simulated status updates.
4. Verify Waslat Worsh direct acceptance converting to CMT JobOrder.
5. Verify factory Smart Notification Center audio chime and alert badges.

---

## Phase 5 — Production Launch & Cutover (Priority: P3)

1. Fast-forward GitHub remote `main` to `kerouls-revision`.
2. Configure SSL / DNS wildcards (`*.garmentos.cloud`).
3. Execute automated zero-downtime deployment script.
4. Perform live health-check validation.
