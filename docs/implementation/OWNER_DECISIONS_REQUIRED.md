# GARMENTOS CLOUD — OWNER DECISIONS REQUIRED

**Audit Date:** November 24, 2026  
**Auditor:** Principal Software Architect & CTO  
**Target Audience:** Repository Owner & Business Stakeholders

The technical team has completed the forensic repository audit. To transition from audit phase to implementation and production staging, **only 5 strategic business decisions** require explicit owner sign-off:

---

## Decision 1: Branch Reconciliation & Git Main Fast-Forward

- **Context:** The forensic audit proved that branch `kerouls-revision` is a clean, unbroken linear superset containing 100% of historical commits from all branches plus 29 latest verified production commits. Local `main` and `origin/main` are currently behind.
- **Decision Required:**  
  Do you approve promoting `kerouls-revision` to `main` and fast-forwarding `origin/main` on GitHub?
  - [ ] **Option A (Recommended):** Yes, fast-forward `origin/main` to `kerouls-revision` (`7597f58`) so the repository has a single clean source of truth.
  - [ ] **Option B:** Keep `main` at `64663c5` and maintain `kerouls-revision` as a parallel release branch.

---

## Decision 2: Cloud Persistent Storage Provider

- **Context:** GarmentOS currently stores uploaded InstaPay receipts, fabric photos, and customer invoices on the local filesystem. For a distributed cloud deployment on Kubernetes/Docker, an S3-compatible cloud bucket is required.
- **Decision Required:**  
  Which cloud storage provider should be configured in `.env`?
  - [ ] **Option A (Recommended):** **Cloudflare R2** (Zero egress fees, high performance, cost-effective for Middle East / Egypt).
  - [ ] **Option B:** **AWS S3** (Standard AWS infrastructure).
  - [ ] **Option C:** Local Docker persistent volume on a single dedicated server.

---

## Decision 3: Commercial Online Payment Gateway

- **Context:** GarmentOS currently implements an InstaPay / Bank Transfer workflow where subscribers upload payment proof and the Platform Super Admin audits and approves them manually. Paymob and Stripe HMAC webhook handlers are architecturally prepared in `.env.example`.
- **Decision Required:**  
  What is the commercial launch payment policy?
  - [ ] **Option A (Recommended for Egypt Market):** Launch with **InstaPay & Bank Transfer** proof upload, as it is the most popular B2B payment method for Egyptian garment factories.
  - [ ] **Option B:** Enable automated credit card gateway via **Paymob** (requires business commercial registration and merchant account credentials).
  - [ ] **Option C:** Enable international credit cards via **Stripe**.

---

## Decision 4: Waslat Worsh 60-Minute Fair Bidding Window

- **Context:** The specification defines a 60-minute fair bidding window after an RFQ is published to allow smaller workshops to submit competitive quotes before the client can award. However, Enterprise VIP factories requested an instant "Direct Acceptance" feature.
- **Decision Required:**  
  How should the bidding timer behave?
  - [ ] **Option A (Recommended):** Strictly enforce the 60-minute window for standard client award (`acceptBid`), but allow Enterprise VIP factories to use **Direct Acceptance** (`directAcceptRfq`) to claim urgent cutting jobs instantly.
  - [ ] **Option B:** Enforce the 60-minute window unconditionally on all requests without exception.
  - [ ] **Option C:** Remove the 60-minute timer entirely and allow immediate awards at any time.

---

## Decision 5: Factory Trial & Registration Policy

- **Context:** Initial prototypes had a 14-day free trial (`status: 'trial'`). Subsequent hardening updated the registration to `status: 'pending_payment'` so no factory can access the system without choosing a plan and submitting payment proof.
- **Decision Required:**  
  What is the onboarding policy for new factories?
  - [ ] **Option A (Recommended):** **Mandatory Prepayment (`pending_payment`)** with manual or automated activation upon payment review. (Protects SaaS from free abuse).
  - [ ] **Option B:** **14-Day Free Trial** with auto-expiration after 14 days unless upgraded.
