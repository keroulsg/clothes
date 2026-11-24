# GARMENTOS CLOUD — MASTER PROJECT FORENSIC AUDIT

**Audit Date:** November 24, 2026  
**Auditor:** Principal Software Architect, CTO, Security & QA Lead  
**Repository Identity:** `https://github.com/keroulsg/clothes.git`  
**Current Active Branch:** `kerouls-revision` (HEAD: `7597f58`)  
**Workspace Type:** GitHub-connected local development clone with live backend & frontend dev servers.

---

## 1. Workspace & Repository Forensic Identification

| Dimension | Forensic Evidence | Assessment |
| :--- | :--- | :--- |
| **Working Directory** | `C:\Users\HP\Downloads\clothes` | Clean repository root |
| **Origin Remote URL** | `https://github.com/keroulsg/clothes.git` | Verified official upstream |
| **Working Tree State** | Clean (`nothing to commit, working tree clean`) | Zero uncommitted artifacts |
| **Active Branch** | `kerouls-revision` at commit `7597f58` | Authoritative source of truth |
| **Stashes** | `stash@{0}: user_request_quick_login_removal` | Preserved QA modal credentials |
| **Submodules** | None detected (`.gitmodules` absent) | Single unified monorepo |
| **Contamination Check**| No `server.ts`, no `server/mockApi.ts`, no fake in-memory DB | **100% Real Production Codebase** |

---

## 2. Full Application Stack Architecture

### 2.1 Backend Architecture (`apps/api`)
- **Framework:** Laravel 13.17 (`composer.json`)
- **PHP Version:** PHP 8.4 runtime (PHP 8.3/8.4 compatibility)
- **Authentication:** Laravel Sanctum 4.0 Bearer tokens with token revocation on logout/401.
- **Multi-Tenancy:** Single-database schema with automatic global scopes (`TenantScope` and `AssignedBranchScope`) enforced via `BelongsToTenant` trait on all tenant-bound models.
- **Database Engine Support:**
  - Production configured for **PostgreSQL 16 Alpine** (`pgsql` connection in `docker-compose.yml` and `config/database.php`).
  - Local development running on SQLite (`database.sqlite`).
- **Queue & Async:** Redis 7 Alpine with dedicated high-priority, default, and notifications queues (`docker-compose.yml`).
- **Cache & Session:** Redis with fallback to database driver.
- **Storage:** Local private/public disk with complete S3/R2 cloud storage abstraction (`config/filesystems.php`).

### 2.2 Frontend Architecture (`apps/web`)
- **Library:** React 19.2.8 (`package.json`)
- **Build Tool:** Vite 8.3.4 with `@tailwindcss/vite` 4.3.3
- **Language:** TypeScript 6.0.2 (strictly checked via `tsc -b`)
- **UI Framework:** Custom Tailwind CSS 4 design system + CoreUI v5.13.1 + Lucide React v1.57.0 icons.
- **Routing:** Hash-based SPA routing with deep-link support (`#/store/:slug`, `#/track`, `#/admin`, `#/waslat-worsh`).
- **State Management:** Reactive React contexts (`StorefrontCommerceContext`, `AuthContext`) + cross-tab synchronization via native `BroadcastChannel` API.

---

## 3. Commercial Subscription & Multi-Tenant Billing Audit

### 3.1 Plan Tiers & Entitlements
The commercial model implements 3 unified tiers:
1. **Basic / Starter (`starter_standard`):** 1,200 EGP/mo — Single branch, core inventory, POS sales, 15 BOM models.
2. **Growth / Professional (`growth_pro`):** 3,500 EGP/mo — Multi-branch (up to 3), cutting hall, piece-rate payroll, basic CMT.
3. **Enterprise VIP (`enterprise_vip`):** 8,900 EGP/mo — Unlimited capacity, Waslat Worsh direct contract acceptance, advanced costing, full e-commerce storefront with custom domain and B2B wholesale.

### 3.2 12 Industrial Usage Meters Verified
The catalog in `app/Services/SubscriptionUsageService.php` strictly enforces:
1. `active_users_count`
2. `monthly_production_orders_count`
3. `monthly_cutting_orders_count`
4. `active_garment_models_count`
5. `active_inventory_items_count`
6. `monthly_sales_invoices_count`
7. `monthly_cmt_job_orders_count`
8. `active_branches_count`
9. `storefront_products_count`
10. `waslat_worsh_rfq_bids_count`
11. `api_rate_limit_per_minute`
12. `file_storage_megabytes`

### 3.3 Commercial Lifecycle Audit
- **Registration Gate:** New tenants register in `pending_payment` state with zero trial bypass.
- **InstaPay & Bank Receipt Submission:** End-to-end receipt upload with manual review workflow in Platform Admin.
- **Emergency Quota Overrides:** Platform Admin can grant grace periods or quota extensions with immutable audit logging.

---

## 4. ERP Business Domain Audit (12 Core Modules)

| Module | Core Functionality | Status | Integration Details |
| :--- | :--- | :---: | :--- |
| **01. Models & BOM** | Garment specs, consumption breakdown, size/color matrices, target costing | **COMPLETE** | Integrated with cutting & costing |
| **02. Cutting & Spreading** | Markers, roll allocations, layer spreading, bundle generation | **COMPLETE** | Live tracking & barcode generation |
| **03. Subcontracting CMT** | Customer custody materials, job orders, external ops, delivery notes, invoicing | **COMPLETE** | Linked to Waslat Worsh B2B |
| **04. Waslat Worsh B2B** | Public RFQ market, workshop profiles, bidding, direct acceptance, 3% commission | **COMPLETE** | Auto-creates CMT JobOrders |
| **05. Maintenance & Assets**| Machine registries, preventive maintenance schedules, repair downtime logs | **COMPLETE** | Operational tracking |
| **06. Fabric Inventory** | Rolls, batch tracking, warehouse bin transfers, low-stock reorder alerts | **COMPLETE** | Dual valuation (Avg Cost / Real-time) |
| **07. Procurement** | Supplier registry, purchase orders, goods receipts, inspection grading | **COMPLETE** | Auto-updates inventory ledger |
| **08. Sales & POS** | Cashier checkout, barcode scanner, commercial sales orders, returns | **COMPLETE** | Generates fiscal invoices |
| **09. Costing & Finance** | Industrial cost sheets, GL accounts, journal entries, balance sheet, P&L | **COMPLETE** | Comprehensive reporting |
| **10. Piece-Rate & HR** | Employee registry, worker bundle scanning, piece-rate wages, payslips | **COMPLETE** | Printable A4 payroll certificates |
| **11. B2B Storefront** | Online e-commerce catalog, shopping cart, InstaPay checkout, live tracking | **COMPLETE** | Distinct wholesale & retail pricing |
| **12. Settings & RBAC** | Factory settings, branch management, granular RBAC live matrix | **COMPLETE** | Role-based tab enforcement |

---

## 5. Storefront & Wholesale B2B Audit

1. **Templates:** Fully responsive modern storefront templates with Royal Burgundy luxury branding, mobile drawer, category navigation, cart drawer, and order tracking.
2. **Pricing Engine:** Correctly presents retail price (`formSellingPrice`) to guests and wholesale price (`formWholesalePrice`) with MOQ enforcement to approved wholesale accounts.
3. **Live Order Tracker:** Provides real-time order status updates (`pending_review` ➔ `confirmed` ➔ `in_production` ➔ `shipped` ➔ `delivered`) with background polling (3.5s) and `BroadcastChannel` live pulse indicator.

---

## 6. Security & Multi-Tenant Isolation Audit

1. **Global Scopes:** Database queries strictly enforce `where tenant_id = ?` automatically via `TenantScope`. No cross-tenant data leaks found.
2. **Branch Scoping:** Multi-branch users are restricted to their assigned branch via `AssignedBranchScope`.
3. **Token Revocation:** Tokens are properly invalidated on backend logout.
4. **Payment Gating:** Routes requiring paid subscription are guarded by `EnsureTenantHasActiveSubscription` middleware.

---

## 7. Staging Hardening & Verified Test Closure (November 24, 2026)

Following the initial forensic audit, the verified defects were remediated with full test coverage:

1. **Waslat Worsh Direct Accept:** Initialized `$seekerTenantId = $rfq->tenant_id` and added seeker outsourced `JobOrder` creation.
2. **Fair Bidding Window:** Strictly enforced the 60-minute fair window in `WaslatWorshController::acceptBid()` via `$enforceOfferWindow = true`.
3. **Wholesale Price Leakage:** Stripped `wholesale_price` and `wholesale_tiers` from public guest catalog responses.
4. **Commercial Onboarding:** Aligned `Batch0And1IndependentVerificationTest` with SaaS payment gating.
5. **Frontend Rules of Hooks:** Fixed unconditional hook invocation order in `ReceiveGoodsModal.tsx`.

### Final Verified Verification Metrics:
- **Backend Test Suite:** 607 tests, **601 passed, 0 failed, 6 skipped** (3,771 assertions, 84.69s).
- **Frontend Production Build:** `tsc -b && vite build` passed cleanly in 1.63s.
- **Frontend Linter:** Oxlint errors on `ReceiveGoodsModal.tsx` reduced from 10 to 0.
- **Staging Verdict:** **C — STAGING READY** (100% test pass rate, code baseline hardened).
