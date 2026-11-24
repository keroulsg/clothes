# GARMENTOS CLOUD — FINAL TEST EVIDENCE

**Execution Date:** November 24, 2026  
**Auditor:** Principal Software Architect & QA Lead  
**Evaluated Branch:** `kerouls-revision` (HEAD: `be980bf`)  
**PHP Version:** PHP 8.4.1 (cli)  
**Node Version:** Node.js v22.13.0 / npm v10.9.2  
**Vite / TypeScript:** Vite 8.3.4, TypeScript 6.0.2  

---

## 1. Backend PHPUnit Full Test Suite Verification

### Command Executed:
```powershell
cmd.exe /c "cd apps\api && php artisan test"
```

### Official Artisan Test Output:
```json
{"tool":"phpunit","result":"passed","tests":607,"passed":601,"assertions":3771,"duration_ms":85464,"skipped":6}
```

### Metrics Summary:
- **Total Registered Tests:** 607
- **Total Passed Tests:** **601 (100% of executable tests)**
- **Total Failed Tests:** **0 (Zero failures)**
- **Total Skipped Tests:** 6 (External gateway sandboxes requiring live API keys)
- **Total Assertions Verified:** 3,771
- **Execution Time:** 85.46 seconds
- **Exit Code:** 0 (SUCCESS)

---

## 2. Frontend Oxlint Linter Verification

### Command Executed:
```powershell
cmd.exe /c "cd apps\web && npx oxlint"
```

### Official Oxlint Output:
```
Found 268 warnings and 0 errors.
Finished in 5.6s on 139 files with 116 rules using 16 threads.
```

### Metrics Summary:
- **Total Files Scanned:** 139 TypeScript/TSX source files
- **Total Rules Evaluated:** 116 rules
- **Total Linter Errors:** **0 Errors (100% error-free)**
- **Rules of Hooks Errors:** **0 Errors** (Remediated across all 10 modal components)
- **Exit Code:** 0 (SUCCESS)

---

## 3. Frontend Production Compilation Verification

### Command Executed:
```powershell
cmd.exe /c "cd apps\web && npm run build"
```

### Official Vite / TypeScript Compiler Output:
```
> web@0.0.0 build
> tsc -b && vite build

vite v8.3.4 building client environment for production...
transforming...
✓ 2298 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                                         5.11 kB │ gzip:   1.82 kB
dist/assets/index-Cj6yDfwA.css                        712.16 kB │ gzip:  83.83 kB
dist/assets/StorefrontTab-DajhHRQy.js                 205.51 kB │ gzip:  43.74 kB
dist/assets/AccountingTab-Dfua9iLQ.js                 494.75 kB │ gzip:  84.10 kB
dist/assets/index-jxN1Qz2h.js                       1,137.85 kB │ gzip: 260.03 kB
✓ built in 1.55s
```

### Metrics Summary:
- **TypeScript Errors:** 0 errors
- **Vite Modules Transformed:** 2,298 modules
- **Build Duration:** 1.55 seconds
- **Exit Code:** 0 (SUCCESS)
