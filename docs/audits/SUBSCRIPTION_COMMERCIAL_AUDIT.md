# GARMENTOS CLOUD — SUBSCRIPTION, PAYMENT GATING & COMMERCIAL ARCHITECTURE AUDIT
**Date:** 2026-11-17  
**Branch:** `kerouls-revision`  
**Starting Commit:** `64663c5b7afef5fa0ad1d9d6d86b124791e3ae84`  
**Author:** Senior Systems Architect & Security Lead

---

## 1. GIT BASELINE AND REPOSITORY INTEGRITY

- **Current Branch:** `kerouls-revision`
- **Current HEAD SHA:** `64663c5b7afef5fa0ad1d9d6d86b124791e3ae84`
- **Remote Origin URL:** `https://github.com/keroulsg/clothes.git`
- **Sync Status:** 0 commits ahead, 0 commits behind `origin/kerouls-revision`
- **Working Tree:** Clean (verified). Prior user request modification to remove the quick login box from `LoginModal.tsx` safely preserved in Git stash (`stash@{0}: user_request_quick_login_removal`).
- **Checkpoint Tag:** `checkpoint-commercial-audit-64663c5`
- **Checkpoint Branch:** `checkpoint/commercial-baseline-64663c5`

---

## 2. SPECIAL FORENSIC INVESTIGATION: "مصنع أم النور"

### Findings from Actual Database Records:
- **Tenant ID:** `01a1ea18-6e42-7289-b414-bd0528490e2d`
- **Tenant Name:** `مصنع ام النور`
- **Tenant Code:** `MFG-LLVLIL`
- **Subdomain:** `omelnor`
- **Creation Timestamp:** `2026-11-17 15:20:32 UTC` (Today)
- **Status in DB:** `trial`
- **Plan Tier:** `starter`
- **Owner User:** ID `15`, Name: `ابراهيم ابراهيم ابراهيم`, Email: `i@gmail.com`, Role: `company_owner`
- **Associated Branches:** ID `01a1ea18-6e48-7197-8ef3-1895e3244541` (المصنع الرئيسي)
- **Payment Request Record:** **NONE** (0 records in `subscription_payment_requests` or `payment_submissions`)
- **Factory Subscription Record:** **NONE** (0 records in `factory_subscriptions`)
- **Payment Approval Record:** **NONE**

### Exact Root Cause of Unauthorized Dashboard Access:
1. **Unconditional Trial Grant:** In `apps/api/app/Http/Controllers/Api/TenantController.php` (lines 42–56), the `register()` method automatically sets:
   ```php
   'status' => 'trial',
   'plan_tier' => $planTier,
   'settings' => [
       'subscription' => [
           'status' => 'trial',
           'is_paid' => false,
           'trial_started_at' => now()->toIso8601String(),
           'trial_ends_at' => now()->addDays(14)->toIso8601String(),
       ],
   ]
   ```
2. **Immediate Token Issuance:** In `TenantController.php` line 136, a valid Sanctum personal access token is issued immediately upon registration, without checking for an approved payment:
   ```php
   $token = $user->createToken('auth-token')->plainTextToken;
   ```
3. **Flawed Middleware Gating:** In `apps/api/app/Http/Middleware/IdentifyTenant.php` lines 99–115, access is only blocked if `isTrialExpired()` evaluates to `true`. Because the trial period was set to 14 days in the future, `IdentifyTenant` treated the tenant as fully authenticated and authorized for all ERP endpoints.
4. **Client-Side Premature Navigation:** In `apps/web/src/App.tsx` (lines 1242–1250), `handleRegisterSuccess` unconditionally invoked:
   ```tsx
   navigateToRoute('erp', 'dashboard');
   await loadBackendData();
   ```
   There was no verification of `is_paid` or payment review status.

---

## 3. AUDIT QUESTIONS & ARCHITECTURAL EVIDENCE

### Question A: Why can a newly registered factory access its dashboard before payment approval?
**Evidence:** `TenantController.php` lines 42–136 generates an active Sanctum token and sets status to `trial`. `IdentifyTenant.php` lines 100–114 only checks if the 14-day trial has expired; since `trial_ends_at` is 14 days in the future, the middleware permits all API calls. In frontend `App.tsx` line 1248, `handleRegisterSuccess` directs the user straight to `erp/dashboard`.

### Question B: Is tenant creation incorrectly treated as subscription activation?
**Evidence:** Yes. Registration immediately creates branches, users, optional sample data, and an active Sanctum session. The database status `trial` was effectively functioning as `active` for 14 days without owner approval.

### Question C: Does a default subscription, free trial, or automatic entitlement grant access?
**Evidence:** Yes. The hardcoded 14-day free trial in `TenantController::register` granted automatic access to the entire ERP suite without requiring InstaPay transfer proof or manual owner approval.

### Question D: Can a tenant bypass plan limits by calling backend APIs directly?
**Evidence:** 
1. Routes such as `POST /products` (`ProductController@store`) lacked the `quota:garment_models` middleware, whereas `POST /models` had it.
2. Meters with `limit_type: 'soft'` in `SubscriptionUsageService::METERS_CATALOG` returned `allowed: true` even when `projected_usage > limit`, allowing tenants to exceed limits without being blocked unless the meter is enforced as `hard`.

### Question E: Are subscription entitlements calculated centrally or duplicated across frontend and backend?
**Evidence:** Backend uses `SubscriptionUsageService` and `EnsureFeatureEntitlement` / `EnsureTenantWithinUsageLimit` middleware. However, the frontend duplicated several static checks in `App.tsx` and `TenantSubscriptionView.tsx`. Centralizing the resolution in `SubscriptionUsageService` and exposing a unified `/api/v1/tenant/subscription/status` endpoint solves this divergence.

### Question F: Can the owner see all tenants, their plans, subscription status, payment history, and consumption?
**Evidence:** 
1. `PlatformAdminController::overview` only returned tenant status counts (`active`, `trial`, `suspended`), lacking revenue, pending payment counts, and expired subscription counts.
2. `PlatformAdminController::showTenant` did not load payment requests, active subscriptions, or quota consumption.
3. In frontend `PlatformAdminDashboard.tsx`, the tab `erp_subscriptions` had a sidebar button but was **never rendered in the main view**, rendering a blank screen when clicked!

### Question G: Are GarmentOS and Waslat Worsh plans managed consistently?
**Evidence:**
1. Database schema in `subscription_plans` handles both `product_category = 'erp'` and `product_category = 'waslat_worsh_requester'`.
2. `SubscriptionPaymentRequestController` handles both products, but the Super Admin UI did not unify their inspection into a seamless subscriber directory.
3. Waslat Worsh for factories is strictly restricted to the `enterprise` plan (`waslat_worsh.marketplace_provider`).

### Question H: Is password reset implemented in the backend but missing from the frontend, or completely absent?
**Evidence:** Completely absent. There were zero password reset routes in `apps/api/routes/api.php`, zero reset controllers, zero client methods in `apps/web/src/api/client.ts`, and zero UI forms in `LoginModal.tsx`.

### Question I: Are there existing migrations, tests, documentation, and unfinished implementations?
**Evidence:** 
- Table `password_reset_tokens` exists in migrations (`0001_01_01_000000_create_users_table.php`).
- `SubscriptionPaymentRequest` model and controller exist with atomic approval/rejection logic.
- Audit logs exist in `AuditLog` model.
- Tests in `tests/Feature` have several test classes that need to be expanded with commercial gating suites.


---

## 4. Implementation & Verification Status (Completed)

All audit findings have been remediated on branch `kerouls-revision`:
1. **Password Recovery:** Implemented via `AuthController.php` (`forgotPassword` / `resetPassword`) with single-use crypto tokens and 60-min expiry.
2. **Quick Login:** Completely removed from `LoginModal.tsx`.
3. **Payment Gating:** Default registration status changed to `pending_payment`; middleware `IdentifyTenant.php` blocks unapproved access with HTTP 402; dedicated view `TenantPaymentGatingView.tsx` provides InstaPay and bank details.
4. **Super Admin Dashboard:** Sidebar navigation tabs (`erp_subscriptions`, `ww_payments`, `subscriptions`) wired and working; real database metrics for revenue and approvals added; full tenant details modal displays ERP/WW subscriptions, payment history, and 12 resource usage meters.
5. **Quota Enforcement:** `quota:garment_models` middleware attached to `POST /products`.
6. **Public Pricing Experience:** Updated `InfoPages.tsx`, `RegisterModal.tsx`, and `PublicWebsite.tsx` to reflect direct InstaPay/bank transfer billing.
7. **Automated Testing:** `SubscriptionCommercialGatingTest` (6/6 tests passing, 41 assertions) and full subscription suite (53/53 tests passing, 304 assertions).
8. **Frontend Build:** `npm.cmd run build` clean build with 0 TypeScript errors.
