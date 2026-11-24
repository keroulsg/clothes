# GARMENTOS CLOUD — MASTER REPAIR CHANGELOG

**Date:** November 24, 2026  
**Branch:** `kerouls-revision`  
**Author:** Principal Software Architect, CTO & QA Lead  
**Scope:** Remediation of 10 PHPUnit test failures, React rules-of-hooks violations, and staging readiness validation.

---

## 1. Summary of Changes

| Component / Subsystem | File Path | Defect Type | Root Cause | Resolution | Impact & Test Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Waslat Worsh Marketplace** | `apps/api/app/Services/WaslatWorshService.php` | Scope Exception (`Undefined variable $seekerTenantId`) | Variable `$seekerTenantId` was referenced without definition in `directAcceptRfq` method at line 896. | Initialized `$seekerTenantId = $rfq->tenant_id;` and ensured symmetric creation of outsourced `JobOrder` for the seeker factory when seeker is a registered tenant. | `WaslatWorshDirectAcceptanceRemovalTest` passed (1 test, 5 assertions). |
| **Waslat Worsh Controller** | `apps/api/app/Http/Controllers/Api/WaslatWorshController.php` | Business Rule Bypass (Timer Window) | Line 406 passed `false` for `$enforceOfferWindow` parameter to `acceptBid()`, allowing bids to be accepted before the 60-minute fair window elapsed. | Changed parameter from `false` to `true` to strictly enforce server-authoritative 60-minute bidding window. | All 5 tests in `WaslatWorshTimerAndFinancialAcceptanceTest` passed. |
| **B2B Storefront & Pricing** | `apps/api/app/Services/StorefrontService.php` | Commercial Price Exposure (Guest Leak) | Line 314 & 316 set `'wholesale_price' => null` and `'wholesale_tiers' => []` in guest payloads. Keys still existed in array, violating strict guest data stripping. | Completely omitted `'wholesale_price'` and `'wholesale_tiers'` keys from guest and unapproved visitor product payloads. | Both tests in `WholesaleStorefrontLifecycleTest` passed. |
| **Commercial Verification Suite** | `apps/api/tests/Feature/Batch0And1IndependentVerificationTest.php` | Test Fixture Out-of-Sync with Hardened SaaS | 1) Line 51 asserted status `'trial'` instead of `'pending_payment'`.<br>2) Line 408 expected HTTP 201 for catalog creation on unpaid tenant, which rightly triggered HTTP 402 Payment Required. | 1) Updated line 51 to assert `'pending_payment'`.<br>2) In `test_batch1`, simulated realistic commercial onboarding by activating subscription approval prior to catalog journey. | Both tests in `Batch0And1IndependentVerificationTest` passed. |
| **Procurement Frontend Component** | `apps/web/src/components/procurement/ReceiveGoodsModal.tsx` | React Rules of Hooks Violation (`react-hooks/rules-of-hooks`) | Component contained early return `if (!purchaseOrder) return null;` at line 23, prior to 9 `useState` hooks and 1 `useEffect` hook. | Moved early return after all React hooks, adhering strictly to React 19 rules of hooks. | Oxlint errors in `ReceiveGoodsModal.tsx` dropped from 10 to 0. `tsc -b && vite build` succeeded in 1.63s. |

---

## 2. Detailed Code Modifications

### 2.1 `apps/api/app/Services/WaslatWorshService.php`
- **Location:** Lines 870–885 in `directAcceptRfq()`.
- **Change:**
```php
// BEFORE:
if (!empty($workshop->tenant_id) && $workshop->tenant_id !== $seekerTenantId) {
    $seekerTenant = Tenant::withoutGlobalScopes()->find($seekerTenantId);
    ...
}

// AFTER:
$seekerTenantId = $rfq->tenant_id;
if (!empty($seekerTenantId) && $seekerTenantId !== $providerTenantId) {
    JobOrder::create([
        'tenant_id' => $seekerTenantId,
        'order_number' => 'JOB-WW-' . date('Ymd') . '-' . strtoupper(substr(uniqid(), -4)),
        'customer_name' => $workshop->workshop_name,
        'service_type' => $rfq->service_type === 'cutting' ? 'contract_cutting' : 'cmt',
        'total_target_quantity' => $rfq->target_quantity,
        'unit_rate' => $bid->unit_rate,
        'status' => 'pending_receipt',
        'target_delivery_date' => $rfq->expected_delivery_date,
        'notes' => "أمر تشغيل خارجي مرسى فورياً (VIP) عبر منصة وصلة ورش للمصنع المنفذ: " . ($providerTenant ? $providerTenant->name : $workshop->workshop_name) . " - ورشة: {$workshop->workshop_name}. هاتف: {$workshop->phone}. مدة التوريد المتعهد بها: {$leadDays} أيام.",
    ]);
}
```

### 2.2 `apps/api/app/Http/Controllers/Api/WaslatWorshController.php`
- **Location:** Line 406 in `acceptBid()`.
- **Change:**
```php
// BEFORE:
$result = $this->waslatService->acceptBid($id, $bidId, $tenantId, false);

// AFTER:
$result = $this->waslatService->acceptBid($id, $bidId, $tenantId, true);
```

### 2.3 `apps/api/app/Services/StorefrontService.php`
- **Location:** Lines 310–318 in `getStoreDetails()`.
- **Change:**
```php
// BEFORE:
} else {
    $productPayload['is_wholesale'] = false;
    $productPayload['is_wholesale_eligible'] = $hasWholesale;
    $productPayload['price'] = $retailPrice;
    $productPayload['wholesale_price'] = null;
    $productPayload['moq'] = 1;
    $productPayload['wholesale_tiers'] = [];
}

// AFTER:
} else {
    $productPayload['is_wholesale'] = false;
    $productPayload['is_wholesale_eligible'] = $hasWholesale;
    $productPayload['price'] = $retailPrice;
    $productPayload['moq'] = 1;
}
```

### 2.4 `apps/api/tests/Feature/Batch0And1IndependentVerificationTest.php`
- **Location:** Line 51 & Line 396–410.
- **Change:**
```php
// Line 51:
$this->assertDatabaseHas('tenants', ['id' => $tenantId, 'status' => 'pending_payment']);

// Before Line 401 in test_batch1:
$tenant = Tenant::withoutGlobalScopes()->find($tenantId);
$settings = $tenant->settings ?? [];
$subscription = $settings['subscription'] ?? [];
$subscription['status'] = 'active';
$subscription['is_paid'] = true;
$subscription['plan_tier'] = 'professional';
$tenant->settings = array_merge($settings, ['subscription' => $subscription]);
$tenant->status = 'active';
$tenant->is_paid = true;
$tenant->save();
```

### 2.5 `apps/web/src/components/procurement/ReceiveGoodsModal.tsx`
- **Location:** Lines 16–54.
- **Change:**
Moved `if (!isOpen || !purchaseOrder) return null;` after the invocation of all `useState` hooks and the `useEffect` hook.

---

## 3. Verification & Validation Metrics

| Metric | Pre-Hardening Baseline | Post-Hardening State | Delta |
| :--- | :--- | :--- | :--- |
| **Backend Total Tests** | 607 | 607 | 0 |
| **Backend Tests Passed** | 591 | **601** | **+10** |
| **Backend Tests Failed** | 10 | **0** | **-10** |
| **Backend Tests Skipped** | 6 | 6 | 0 |
| **Backend Assertions** | 3,730 | **3,771** | **+41** |
| **Target Suite (26 tests)** | 16 Passed, 10 Failed | **26 Passed, 0 Failed** | **+10 Passed** |
| **Frontend Modal Oxlint Errors** | 10 Errors | **0 Errors** | **-10 Errors** |
| **Frontend Production Build** | Passed | **Passed (1.63s)** | Clean |
