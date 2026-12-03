# GARMENTOS CLOUD — SECURITY & MULTI-TENANT ISOLATION AUDIT

**Audit Date:** November 24, 2026  
**Auditor:** Senior SaaS Security & Multi-Tenancy Auditor  
**Evaluated Branch:** `kerouls-revision` (`7597f58`)  
**Security Status:** **STRONG MULTI-TENANT DEFENSE**

---

## 1. Multi-Tenant Data Isolation Architecture

### 1.1 Tenant Scoping Model
All core database models implement `App\Models\Traits\BelongsToTenant`:
```php
protected static function bootBelongsToTenant(): void
{
    static::addGlobalScope(new TenantScope);
    static::addGlobalScope(new AssignedBranchScope);

    static::creating(function ($model) {
        if (!$model->tenant_id && app()->bound('current_tenant_id')) {
            $model->tenant_id = app('current_tenant_id');
        }
    });
}
```
**Forensic Findings:**
- **Automatic Query Filtering:** Every `select`, `update`, and `delete` query automatically appends `WHERE tenant_id = ?`.
- **Zero Cross-Tenant Leakage:** Verified via PHPUnit tenant isolation tests (`TenantIsolationTest.php`).
- **IDOR Protection:** Direct object reference attempts by User A on Tenant B records return HTTP 404 (ModelNotFoundException) due to global scope exclusion.
- **Branch-Level Isolation:** Users assigned to specific branches (`AssignedBranchScope`) cannot view records belonging to other branches in the same factory.

### 1.2 Route Middleware Isolation Gates
Routes are strictly protected by layered middleware:
1. `auth:sanctum` — Validates Bearer token authenticity and expiry.
2. `enforce.tenant` — Resolves and binds `current_tenant_id` into the service container.
3. `enforce.branch` — Validates active branch context.
4. `ensure.subscription` — Checks active subscription status and usage limits.
5. `ensure.platform.admin` — Restricts platform-wide tenant management and billing approvals to verified platform admins.

---

## 2. Authentication, Session & Token Security

- **Sanctum Token Invalidation:** When a user logs out via `/api/v1/auth/logout`, the active access token is revoked from `personal_access_tokens` table.
- **Client Storage Purge:** `ApiClient.ts` clears local tokens on HTTP 401 or manual logout to prevent session hijacking.
- **Password Hashing:** Passwords use bcrypt with 12 rounds (`BCRYPT_ROUNDS=12` in `.env.example`).
- **Password Reset Security:** Password reset tokens use cryptographic hash tokens with 60-minute expiry (`config/auth.php`).

---

## 3. Commercial Gating & Tamper Resistance

- **Client-Side Price Tampering:** The frontend does not send prices for products or subscriptions. Prices are looked up strictly on the server by plan code / model BOM in the database.
- **Payment Verification:** Manual payment approvals require a unique payment request ID, and the Super Admin dashboard logs the approval action into `audit_logs`.
- **Double Approvals:** `PaymentRequest` status transitions from `pending` to `approved` atomically in a database transaction; duplicate approvals are rejected with HTTP 422.
- **Entitlement Checks:** Premium features (e.g. Waslat Worsh direct acceptance) require server-side validation via `SubscriptionUsageService::hasFeatureEntitlement()`.

---

## 4. File Upload & Storage Security

- **Receipt Uploads:** InstaPay and bank transfer receipts are validated for MIME type (`image/jpeg`, `image/png`, `application/pdf`) and max size (5MB).
- **Storage Isolation:** Private files are stored under `storage/app/private` or private S3 buckets, preventing unauthenticated directory traversal.
- **Public Assets:** Only public storefront images (garment thumbnails) are exposed under `/storage`.

---

## 5. Security Vulnerability Matrix

| Threat Category | Risk Level | Implementation Countermeasure | Audit Status |
| :--- | :---: | :--- | :---: |
| **Cross-Tenant IDOR** | HIGH | Automatic `TenantScope` query filter on all tenant models | **VERIFIED PASS** |
| **Privilege Escalation** | HIGH | Role-based middleware + RBAC permission checks | **VERIFIED PASS** |
| **SQL Injection** | HIGH | Laravel Eloquent PDO parameterized queries throughout | **VERIFIED PASS** |
| **Cross-Site Scripting (XSS)** | MEDIUM | React automatic JSX escaping + backend string sanitization | **VERIFIED PASS** |
| **CSRF** | MEDIUM | Stateless Sanctum Bearer tokens (immune to standard CSRF) | **VERIFIED PASS** |
| **Mass Assignment** | MEDIUM | Strict `$fillable` arrays on all Eloquent models | **VERIFIED PASS** |
| **Brute Force / Rate Limit** | MEDIUM | Laravel `throttle:api` (60 requests/min default, scalable by tier) | **VERIFIED PASS** |
| **Secrets Exposure in Docker** | HIGH | `docker-compose.yml` strictly enforces required secrets (`:?Set...`) | **VERIFIED PASS** |
| **Wholesale Price Exposure** | LOW | Public guest API exposes `wholesale_price` attribute | **NEEDS FIX** |

---

## 6. Security Hardening Recommendations

1. **Wholesale Price Stripping:** Update `StorefrontController` to remove `wholesale_price` from the public product resource response unless the authenticated user is an approved B2B partner.
2. **CORS Configuration:** In production, restrict `config/cors.php` `allowed_origins` from `*` to the exact tenant subdomains (`https://*.garmentos.cloud`).
3. **HTTP Security Headers:** In `docker/nginx/nginx.conf`, enforce `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `Content-Security-Policy`.
