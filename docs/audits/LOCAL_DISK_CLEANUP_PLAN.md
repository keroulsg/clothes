# GARMENTOS CLOUD — LOCAL DISK CLEANUP PLAN

**Date:** November 24, 2026  
**Auditor:** Principal Software Architect & QA Lead  
**Workspace:** `C:\Users\HP\Downloads\clothes`  
**Parent Directory:** `C:\Users\HP\Downloads`  
**Current Status:** **AUDITED — PENDING OWNER APPROVAL (STOP GATE ENFORCED)**  

---

## 1. Local Storage Measurement Breakdown

| Target Directory / File | Path | Size (MB) | Purpose | Classification | Action Proposed |
| :--- | :--- | :---: | :--- | :---: | :--- |
| **Frontend Dependencies** | `apps/web/node_modules` | **203.63 MB** | NPM package dependencies for Vite & React. | **A — Safe to regenerate** | Safe to delete AFTER GitHub sync. Can be recreated anytime via `npm install`. |
| **Backend Dependencies** | `apps/api/vendor` | **46.47 MB** | Composer packages for Laravel 13 & PHPUnit. | **A — Safe to regenerate** | Safe to delete AFTER GitHub sync. Can be recreated anytime via `composer install`. |
| **Temporary Scratch Folder** | `scratch/` | **25.95 MB** | Test logs, temporary chrome profile, inspect scripts. | **B — Safe to remove after sync** | Safe to delete after GitHub sync. Contains zero project source code. |
| **Frontend Build Output** | `apps/web/dist` | **4.77 MB** | Compiled Vite production bundles. | **A — Safe to regenerate** | Safe to delete. Rebuildable via `npm run build`. |
| **Downloads Zip Backup** | `C:\Users\HP\Downloads\AutoERP-Complete-Audit-Source.zip` | **2.33 MB** | Historical zip export from previous session. | **D — Requires owner approval** | Keep or delete at owner discretion. |
| **Git Metadata** | `.git/` | **24.72 MB** | Local repository commit history, refs, objects. | **C — MUST PRESERVE** | **NEVER DELETE** prior to full verified remote sync. |
| **Storage Uploads / Proofs** | `apps/api/storage/app/public` | **61.14 MB** | Uploaded InstaPay proofs, fabric images, invoices. | **C — MUST PRESERVE** | **NEVER DELETE.** Contains actual customer test/business uploads. |
| **Local SQLite Database** | `apps/api/database/database.sqlite` | **36.39 MB** | Local test database with seeded factory catalog. | **C — MUST PRESERVE** | Keep for local test execution; do not delete unless full reset is requested. |
| **Documentation & Reports** | `docs/` | **24.68 MB** | Complete forensic audit and implementation records. | **C — MUST PRESERVE** | Preserved in Git. |
| **Application Source Files** | `apps/api/app`, `apps/web/src` | **12.40 MB** | Core application PHP and TypeScript code. | **C — MUST PRESERVE** | Preserved in Git. |

---

## 2. Disk Space Recovery Potential

### Option 1: Conservative Pruning (Zero Impact on Project Code)
- Delete `scratch/` (temporary test logs & chrome-profile): **~26.0 MB**
- Delete `apps/web/dist/` (rebuildable build output): **~4.8 MB**
- Delete `apps/api/storage/logs/*.log` (runtime logs): **~0.2 MB**
- **Estimated Space Recovered:** **~31.0 MB** (Project remains immediately runnable).

### Option 2: Full Dependency Pruning (Post-GitHub Sync)
- Delete Option 1 targets: **~31.0 MB**
- Delete `apps/web/node_modules`: **~203.6 MB**
- Delete `apps/api/vendor`: **~46.5 MB**
- **Estimated Space Recovered:** **~281.1 MB** (~64% of total project footprint).
- *Recovery Procedure:* Can be re-installed at any time with `npm install` and `composer install`.

### Option 3: Full Local Clone Removal (Owner Request in Phase 8)
- Delete entire local directory `C:\Users\HP\Downloads\clothes`: **~438.2 MB**
- **Prerequisite:** Remote branch `origin/kerouls-revision` must be verified 100% synchronized with commit `be980bf` on GitHub.
- *Recovery Procedure:* Can be re-cloned from GitHub at any time via:
  ```bash
  git clone https://github.com/keroulsg/clothes.git
  ```

---

## 3. Absolute Safeguards Observed

1. **NO FILES HAVE BEEN DELETED YET.**
2. Under no circumstances will `.env`, credentials, database files, or user uploads be deleted without separate explicit authorization.
3. Disk cleanup will only proceed upon owner's explicit written approval of the selected option.
