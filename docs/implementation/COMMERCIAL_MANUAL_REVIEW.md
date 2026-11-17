# GARMENTOS CLOUD — COMMERCIAL MANUAL REVIEW GUIDE
**Step-by-Step Verification Runbook for the Project Owner**

- **Target Branch:** `kerouls-revision`
- **Frontend URL:** `http://localhost:5173`
- **Backend API URL:** `http://127.0.0.1:8000`
- **Super Admin Credentials:** `admin@garmentos.test` / `AdminPass123!`

---

## 1. Quick Login Removal Verification

1. Open your browser and navigate to `http://localhost:5173`.
2. Ensure you are on the Login screen (`#/login`).
3. **Verify:**
   - The old "Quick Login" (تسجيل دخول سريع) button bar with pre-filled mock accounts is **completely removed**.
   - You must type your actual credentials manually to log in.

---

## 2. Testing "مصنع أم النور" Gating

1. On the login page, enter the credentials for "مصنع أم النور" (or use its registered email `alnoor@test-factory.com` / `Password123!`).
2. Log in.
3. **Verify:**
   - The user is **strictly prevented** from viewing or entering the factory ERP dashboard (no access to branches, products, inventory, cutting floor, etc.).
   - Instead, the screen displays the **Payment Pending Gate** (`TenantPaymentGatingView`) with:
     - Clear message that the subscription is awaiting InstaPay transfer review.
     - Official payment instructions:
       - **InstaPay Address:** `garmentos@instapay`
       - **Bank:** البنك الأهلي المصري (NBE)
       - **Account Number:** `12345678901234`
     - A button to upload or update the transfer receipt.

---

## 3. Super Admin Dashboard & Subscriber Management

1. Log in with the platform administrator account:
   - **Email:** `admin@garmentos.test`
   - **Password:** `AdminPass123!`
2. Navigate to the Super Admin Dashboard at `#/platform-admin`.
3. **Verify Overview Tab:**
   - View top metrics cards:
     - Total Registered Tenants.
     - **Verified Revenue:** Accurately reflects only approved payments (excludes pending and rejected requests).
     - **Pending Review Revenue:** Displays total amount awaiting your manual approval.
4. **Verify Tenants Directory Tab (`الشركات والمصانع`):**
   - Type in the search box to find any factory by name (e.g. `أم النور` or `النور`) or by code.
   - Filter by status (`نشط`, `قيد سداد الاشتراك`, `معلق`).
   - Filter by plan (`Starter`, `Pro`, `Enterprise`).
   - Click "تفعيل الاشتراك يدوياً" on any tenant to open the manual activation modal if needed.
5. **Verify Payment Requests Queue Tab (`طابور مراجعة السداد`):**
   - View all incoming InstaPay and bank transfer requests.
   - Click "معاينة الإيصال" (View Receipt) to preview the uploaded payment slip in a secure modal.
   - Click "اعتماد وتفعيل" to approve: the factory is instantly unlocked, and the plan is activated atomically.
   - Click "رفض الطلب" to reject: enter a clear rejection reason (e.g., "صورة الإيصال غير واضحة") to keep the factory gated and notify them.

---

## 4. Unified Public Pricing Page Verification

1. Navigate to `http://localhost:5173/#/pricing`.
2. **Verify Product Tabs:**
   - Click **باقات المصانع (GarmentOS ERP)**: Displays Starter, Pro, and Enterprise factory tiers.
   - Click **باقات طالبي القص (سوق وصلة ورش)**: Displays Waslat Worsh Requester packs (WW Starter 5, WW Pro 15, WW Enterprise 50).
3. **Verify Billing Toggle:**
   - Toggle between **شهري** (Monthly) and **سنوي** (Annual).
   - Annual billing displays the "وفر شهرين مجاناً" (2 months free) discount badge with calculated annual sums.
4. **Verify Clean Copy:**
   - Confirm there are **no references to 14-day free trials**.
   - CTA buttons say "طلب الاشتراك وتفعيل المصنع" for ERP, and "اختيار باقة وصلة ورش وطرح الطلب" for Waslat Worsh.

---

## 5. Password Recovery Flow Verification

1. Log out or open an Incognito window.
2. Go to `http://localhost:5173/#/forgot-password`.
3. Enter your email and click "إرسال رابط الاستعادة".
4. Confirm the success message appears.
5. In local/development mode, copy the debug token or follow the reset link.
6. Enter a new password (minimum 8 characters) and confirm it.
7. Confirm that your password is reset and you can now log in with the new password.
8. Verify that trying to reuse the same reset token fails with an error (single-use protection).
