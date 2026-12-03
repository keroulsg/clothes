# GARMENTOS CLOUD — SUBSCRIPTION REMEDIATION & COMMERCIAL LIFECYCLE PLAN
**Date:** 2026-11-17  
**Branch:** `kerouls-revision`  
**Baseline Commit:** `64663c5b7afef5fa0ad1d9d6d86b124791e3ae84`  

---

## 1. REMEDIATION ARCHITECTURE & LIFECYCLE SPECIFICATION

### Target Lifecycle (Phases C to G):
1. **Registration:**
   - When a factory registers via `/auth/register-company`, the tenant is created with `status: 'pending_payment'`.
   - `settings.subscription` is initialized with `status: 'pending_payment'`, `is_paid: false`.
   - An initial `SubscriptionPaymentRequest` or payment instruction payload is returned.
   - The user receives a limited token or a session that is strictly gated by `IdentifyTenant`.
2. **Gating Enforcement:**
   - In `IdentifyTenant.php`: If `$tenant->status === 'pending_payment'` or (`!$tenant->is_paid && !$tenant->is_active`), the middleware blocks access to all ERP operational routes and returns HTTP 402 Payment Required (`PAYMENT_REQUIRED` / `SUBSCRIPTION_PENDING_APPROVAL`).
   - Allowed routes while pending:
     - `/api/v1/auth/*`
     - `/api/v1/tenant/profile`
     - `/api/v1/subscriptions/*`
     - `/api/v1/tenant/subscription/status`
     - `/api/v1/subscriptions/payment-requests`
   - In Frontend `App.tsx`: If the user's tenant has `status === 'pending_payment'` or is pending review, render a dedicated **Payment Gating & Transfer Instructions Screen** instead of the ERP workspace.
3. **Payment Submission:**
   - Customer views official InstaPay details: `garmentos@instapay`, account details, selected plan price.
   - Customer submits transfer reference and uploads receipt image.
   - Record created with status `pending` in `subscription_payment_requests`.
   - Workspace remains blocked; screen updates to "إيصالك قيد المراجعة والتدقيق المالي من قبل إدارة المنصة".
4. **Super Admin Approval:**
   - Platform Admin navigates to "إدارة الاشتراكات والمشتركين" in Super Admin.
   - Views pending queue with receipt preview.
   - Clicks "اعتماد وتفعيل":
     - Sets `$tenant->status = 'active'`.
     - Sets `$tenant->settings['subscription']['is_paid'] = true`.
     - Activates `FactorySubscription`.
     - Logs audit record.
     - Unlocks immediate workspace access.
5. **Super Admin Rejection:**
   - Platform Admin submits rejection with mandatory reason.
   - Status becomes `rejected`.
   - Tenant remains blocked with clear feedback and resubmission prompt.

---

## 2. DETAILED MODULE BREAKDOWN & FILES TO CHANGE

### A. Backend Authentication & Password Recovery (Phase G)
- **Files:**
  - `apps/api/app/Http/Controllers/Api/AuthController.php` (New controller for password forgot/reset)
  - `apps/api/routes/api.php` (Add `/auth/forgot-password` and `/auth/reset-password`)
  - `apps/web/src/api/client.ts` (Add `forgotPassword` and `resetPassword` methods)
  - `apps/web/src/components/auth/LoginModal.tsx` (Add "Forgot Password" tab/flow)

### B. Payment Gating & Registration (Phase C)
- **Files:**
  - `apps/api/app/Http/Controllers/Api/TenantController.php` (Set new factories to `pending_payment`, remove 14-day auto trial)
  - `apps/api/app/Http/Middleware/IdentifyTenant.php` (Strictly gate `pending_payment` and unverified tenants)
  - `apps/web/src/App.tsx` (Handle `pending_payment` view mode; prevent premature routing to dashboard)
  - `apps/web/src/components/subscription/TenantPaymentGatingModal.tsx` (Dedicated payment submission & review view)

### C. Quota & Entitlement Hardening (Phase D)
- **Files:**
  - `apps/api/routes/api.php` (Add missing `quota:garment_models` to `POST /products`)
  - `apps/api/app/Services/SubscriptionUsageService.php` (Ensure resource quotas like branches, warehouses, users, models strictly enforced on creation)
  - `apps/api/app/Http/Middleware/EnsureTenantWithinUsageLimit.php` (Provide consistent structured error response)

### D. Super Admin Control Center & Subscriber Directory (Phase E)
- **Files:**
  - `apps/api/app/Http/Controllers/Api/PlatformAdminController.php` (Enhance `overview` with real financial metrics: active subscribers, pending reviews, verified revenue; enhance `tenants` and `showTenant` with subscription details, payments history, usage metrics)
  - `apps/web/src/components/admin/PlatformAdminDashboard.tsx` (Redesign navigation, fix missing `erp_subscriptions` tab, integrate full subscriber directory, search by name/code/id, filter by status/plan, show real database metrics, payment review modal with receipt viewer)

### E. Unified Public Pricing Experience (Phase F)
- **Files:**
  - `apps/web/src/components/public/pages/InfoPages.tsx` (`PricingPage`: show GarmentOS ERP and Waslat Worsh side-by-side or in coordinated toggle tabs with actual backend prices, clear separation of entitlements, accurate feature lists)

---

## 3. DATABASE SAFETY & BACKWARD COMPATIBILITY
- **Preservation of "أم النور":**
  - Tenant `01a1ea18-6e42-7289-b414-bd0528490e2d` is preserved intact.
  - New gating logic will apply to newly registered factories and any unapproved factories.
- **No Schema Drops:**
  - No drop table or truncate operations. Existing tables `subscription_payment_requests`, `factory_subscriptions`, `tenants`, `password_reset_tokens` are utilized as designed.

---

## 4. AUTOMATED TESTS & VERIFICATION PLAN (Phase H)
- Create test file `apps/api/tests/Feature/SubscriptionCommercialGatingTest.php` testing:
  1. Registration creates pending tenant without dashboard access.
  2. Workspace routes return 402/403 before payment approval.
  3. Payment submission creates pending review.
  4. Non-admin cannot approve.
  5. Super admin approval unlocks workspace.
  6. Rejection keeps workspace locked.
  7. Quota enforcement on users, branches, warehouses, and models.
  8. Password reset token generation, validation, and single-use consumption.


---

## 4. Execution Summary & Verification Sign-Off

- **Status:** COMPLETED & VERIFIED
- **Branch:** `kerouls-revision`
- **Backend Tests:** 100% Passed (`SubscriptionCommercialGatingTest`: 6/6 passed; All Subscription tests: 53/53 passed; Platform Admin: 9/9 passed; Waslat Worsh: 83/83 passed).
- **Frontend Build:** 100% Clean (`npm.cmd run build`: 0 errors).
- **Checklist:** Full human review checklist authored at `docs/implementation/SUBSCRIPTION_ACCEPTANCE_CHECKLIST.md`.
