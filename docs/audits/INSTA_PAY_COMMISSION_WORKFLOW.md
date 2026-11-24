# Waslat Worsh — Manual InstaPay Commission Collection Architecture & Workflow

**Project:** GarmentOS Cloud  
**Module:** Waslat Worsh (B2B Apparel Manufacturing & Cutting Marketplace)  
**Author:** Principal Laravel Architect & FinTech Workflow Lead  
**Date:** November 24, 2026  

---

## 1. Business Logic & Commission Structure

In Waslat Worsh, whenever an RFQ bid is accepted or an RFQ is awarded directly:
1. **Requester Commission (عمولة طالب التشغيل):** 3.00% of the gross order value (`target_quantity * unit_rate`).
2. **Workshop / Provider Commission (عمولة منفذ التشغيل):** 3.00% of the gross order value (`target_quantity * unit_rate`).

Both obligations are created independently as distinct records in the `marketplace_commissions` table, tied to the respective `tenant_id` with `payer_type` set to `'requester'` or `'provider'`.

### Idempotency Guarantee
Calling `acceptBid` or re-awarding an RFQ checks for existing commission records via `MarketplaceCommission::withoutGlobalScopes()->where('rfq_id', $rfq->id)->where('payer_type', ...)->exists()`. If records already exist, no duplicate records are generated.

---

## 2. Commission Lifecycle & Status State Machine

```
      +-------------+
      |   pending   | <--- Created on RFQ Award (3% Requester, 3% Provider)
      +------+------+
             |
             | Payer submits InstaPay proof (ref, date, amount, file)
             v
+------------------------+
|   payment_submitted    | <--- NEVER marks as paid automatically
+-----------+------------+
            |
            | Super Admin opens review
            v
     +--------------+
     | under_review |
     +-------+------+
             |
    +--------+--------+----------------+
    |                 |                |
    v (Approve)       v (Reject)       v (Waive)
+-------+       +----------+      +--------+
| paid  |       | rejected |      | waived |
+-------+       +----+-----+      +--------+
                     |
                     | Payer re-submits corrected proof
                     v
             (payment_submitted)
```

### State Machine Rules:
1. **`pending`**: Order awarded; commission obligation calculated; waiting for payer to transfer via InstaPay.
2. **`payment_submitted`**: Payer has uploaded proof with transfer reference, date, and receipt file. **Under no circumstances does upload mark the status as `paid`**.
3. **`paid`**: Super Admin has manually opened their official bank/InstaPay application, verified the transaction reference and funds arrival, and explicitly clicked **"اعتماد السداد"**. This triggers double-entry journal entry generation.
4. **`rejected`**: Super Admin determined the proof was invalid (unclear receipt, missing reference, amount mismatch). Rejection reason is mandatory and displayed to the tenant. The previous submission record is archived with status `'rejected'`, preserving full audit history. The tenant may submit a new proof.
5. **`waived`**: Super Admin grants an administrative waiver (e.g. dispute resolution or platform agreement) with mandatory administrative justification.

---

## 3. Database Schema & Architecture

### Table: `marketplace_commissions`
- `id`: UUID (Primary Key)
- `tenant_id`: UUID (Foreign Key to tenants)
- `rfq_id`: UUID (Foreign Key to rfqs)
- `rfq_bid_id`: UUID (Foreign Key to rfq_bids, nullable)
- `job_order_id`: UUID (Foreign Key to job_orders, nullable)
- `gross_amount`: Decimal(12, 4)
- `commission_rate`: Decimal(5, 2) [Default: 3.00]
- `commission_amount`: Decimal(12, 4) [Calculated: gross * rate / 100]
- `status`: Enum(`'pending'`, `'payment_submitted'`, `'under_review'`, `'paid'`, `'rejected'`, `'waived'`)
- `payer_type`: Enum(`'requester'`, `'provider'`)
- `paid_amount`: Decimal(12, 4) (nullable)
- `paid_at`: Timestamp (nullable)
- `payment_submitted_at`: Timestamp (nullable)
- `reviewed_by`: BigInteger (Foreign Key to users, nullable)
- `reviewed_at`: Timestamp (nullable)
- `rejection_reason`: Text (nullable)
- `payment_notes`: Text (nullable)
- `admin_notes`: Text (nullable)

### Table: `marketplace_commission_submissions`
Maintains an append-only, immutable historical log of all payment proof attempts:
- `id`: UUID (Primary Key)
- `commission_id`: UUID (Foreign Key to marketplace_commissions)
- `tenant_id`: UUID (Foreign Key to tenants)
- `submitted_by`: BigInteger (Foreign Key to users, nullable)
- `transfer_reference`: String(100)
- `transfer_date`: Timestamp
- `transfer_amount`: Decimal(12, 4)
- `receipt_file_path`: String(255) (Path on private storage)
- `receipt_original_name`: String(255)
- `receipt_mime_type`: String(100)
- `receipt_file_size`: Integer
- `notes`: Text (nullable)
- `status`: Enum(`'pending_review'`, `'approved'`, `'rejected'`)
- `reviewed_by`: BigInteger (Foreign Key to users, nullable)
- `reviewed_at`: Timestamp (nullable)
- `rejection_reason`: Text (nullable)
- `admin_notes`: Text (nullable)

---

## 4. Security & Multi-Tenant File Isolation

### Private Storage Enforcement
- Uploaded receipt files are stored strictly on the private disk (`Storage::disk('local')`) in directory `marketplace_receipts/{tenant_id}/`.
- Filenames are randomized with high-entropy cryptographic tokens: `comm_receipt_{commission_id}_{random_bytes(6)}.ext`.
- Files are **never stored in `storage/app/public`** and have no public web URLs.

### Download Authorization & Access Control
When an endpoint request arrives at `/api/v1/waslat-worsh/commissions/{id}/receipt`:
1. Authenticates Sanctum user token.
2. If user is a `platform_admin`, access is permitted across all tenants.
3. If user is a tenant user, the commission record is retrieved with `where('tenant_id', $tenantId)`. If the commission belongs to another tenant, the request aborts with **HTTP 404 / 403 Forbidden**. Cross-tenant inspection is mathematically impossible.
4. The file is streamed via `Storage::disk('local')->download()` with proper MIME type headers.

---

## 5. Double-Entry Accounting on Verified Approval

Upon Super Admin approval (`WaslatWorshService::adminApproveCommission`):
1. Verifies that the commission is not already `'paid'`.
2. Marks commission `status = 'paid'`, `paid_at = now()`, `reviewed_by = $adminUserId`.
3. Creates a double-entry `JournalEntry` for the tenant:
   - **Debit Account 5030 (عمولات ومصروفات تشغيل السوق / Operating Marketplace Commissions Expense):** Amount = `commission_amount`.
   - **Credit Account 1010 (النقدية وما في حكمها / Cash & Bank / InstaPay Settlement):** Amount = `commission_amount`.
4. Records structured entry in `AuditLog` table with action `'marketplace_commission_approved'`.

---

## 6. Super Admin & Tenant Frontend Interfaces

### Tenant Marketplace Portal (`WaslatWorshTab.tsx`):
- Sub-tab **"عمولات المنصة (إنستاباي)"**:
  - Live metric cards: Total Owed, Pending, Under Review, Paid.
  - Official InstaPay details card displaying Receiving IPA (`instapay@garmentos.com`) and Account Name with 1-click copy buttons.
  - Cards listing all orders with 3% commission breakdown and color-coded status badges.
  - Modal form for submitting InstaPay transfer reference, transfer date, exact amount, receipt file (JPG, PNG, PDF max 5MB), and notes.
  - Download receipt button for inspection of submitted proofs.

### Super Admin Control Queue (`PlatformAdminDashboard.tsx`):
- Sidebar navigation item in Subscriptions & Commerce group: **"عمولات سوق وصلة ورش"** with pending badge counter.
- Filter bar for Status (`all`, `payment_submitted`, `pending`, `paid`, `rejected`, `waived`), Payer Type (`all`, `requester`, `provider`), and Search.
- Interactive table displaying Tenant Name, Subdomain, RFQ Title, Reference, Gross Value, Commission (3%), Status, Transfer Info, and Receipt Preview.
- Actions:
  - **"اعتماد السداد"**: Modal explaining manual bank audit requirement, optional admin notes, and automated double-entry posting.
  - **"رفض الإثبات"**: Modal requiring mandatory rejection reason with quick-select common templates.
  - **"إعفاء إداري"**: Modal for administrative debt release with mandatory reason.
