# RSSB ERP Continuous Architecture & Deployment Review Report

**Date:** July 7, 2026
**Reviewer:** Jules (Lead Architect)
**Project:** RSSB Pharmacy Counter Verification ERP

---

### 1. Executive Summary
The RSSB Pharmacy Counter Verification ERP has established a solid Clean Architecture foundation with a clear separation between the UI, Repository, and Service layers. Unit tests for core services are passing, and the build pipeline is stable. However, critical gaps remain in the implementation of Sprint 2 (Bulk Import) and Sprint 3 (Verification Workspace), specifically regarding data persistence, batch performance, and Row-Level Security (RLS) enforcement. The project is currently in a functional "Pilot" state but is not yet production-ready.

### 2. Requirement Compliance Report
| Requirement | Status | Note |
| --- | --- | --- |
| Bulk Import (Excel/CSV) | Partially Implemented | Excel parsing works; missing batch insertion and Storage integration. |
| Verification Workspace | Partially Implemented | UI exists; contains mock data fallbacks and logic leakage. |
| Audit Framework | Implemented | Audit logging service is active for core actions. |
| RBAC Enforcement | Implemented | Target roles synchronized; route guards active. |
| Performance Tracking | Partially Implemented | Schema exists; metrics calculation logic incomplete. |

### 3. Architecture Review
*   **Strengths:** Strict adherence to Repository/Service pattern in most modules. No direct Supabase queries in the `src/app` directory.
*   **Violations:**
    *   **Logic Leakage:** Verified amount calculation resides in `ClaimReviewPage.tsx` instead of `verificationService`.
    *   **Direct Auth Access:** `reset-password-form.tsx` bypasses `authService` to call `supabase.auth` directly.
    *   **Mock Fallbacks:** `ClaimReviewPage` contains hardcoded mock objects for when the database fails.

### 4. Database Health Report
*   **Schema Status:** 90% aligned with roadmap.
*   **Health Checks:**
    *   ✓ Foreign keys and indexes valid for `claims`, `findings`, and `audit_logs`.
    *   ✓ Pagination implemented using `.range()` in `claimRepository`.
    *   ⚠ Missing `investigations` table required for Sprint 6/7.
    *   ⚠ `drizzle-kit` configuration missing from `apps/web` root.

### 5. Supabase Readiness Report
*   **Auth:** Configured with singleton client and typed schema.
*   **RLS Policies:** **CRITICAL GAPS**. Current migration `20240702000000_enable_rls.sql` provides SELECT policies but lacks INSERT/UPDATE/DELETE policies for `claims`, `findings`, and `uploads`.
*   **Storage:** Buckets for `uploads` and `exports` are referenced in code but not defined in migrations.

### 6. Environment Review
*   **Status:** **PASS** (Post-fix).
*   **Improvements:** `apps/web/src/lib/env.ts` now enforces Zod validation for `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, and feature flags. `.env.example` has been synchronized with generic placeholders.

### 7. Build Validation Report
*   **ESLint:** PASS (4 minor warnings).
*   **Type-check:** PASS.
*   **Unit Tests:** PASS (9 tests).
*   **E2E Tests:** **FAIL**. Runner misconfiguration causes it to attempt parsing Vitest files.
*   **Build:** PASS (Next.js production build successful).

### 8. Deployment Risk Report
*   **Vercel:** Risk high if "Root Directory" is not set to `apps/web`. Missing root-level `vercel.json` makes auto-detection fragile.
*   **Runtime:** Node.js version mismatch (v22 in sandbox vs v20 in CI).
*   **Data Safety:** High risk due to missing write RLS policies.

### 9. Security Review
*   **Middleware:** Incomplete JWT verification. Currently checks cookie presence but doesn't verify signature on all routes.
*   **RBAC:** Correctly implemented in `auth-guards.ts` but bypassed in some UI components that use client-side state without server-side re-validation.
*   **Secrets:** Verified no secrets are exposed in the client-side bundle.

### 10. Performance Review
*   **N+1 Queries:** Identified in `importService.processImport`. It performs individual `insert` and `select` calls inside a loop.
*   **Optimization Required:** Must transition to `supabase.from('claims').insert([...])` for batching.

### 11. Future Sprint Compatibility
*   **Sprint 4 (Findings):** Compatible. Schema and service exist.
*   **Sprint 5 (Duplicates):** Compatible. Flags and scores present in `claims` table.
*   **Sprint 6/7 (Network):** **BLOCKER**. Missing `investigations` and network tables.

### 12. Technical Debt Register
| Issue | Severity | Classification |
| --- | --- | --- |
| Iterative DB inserts in Import | High | Performance |
| Missing Write RLS Policies | Critical | Security |
| UI Logic Leakage (Calculations) | Medium | Architecture |
| Hardcoded Case ID (0000...) | High | Code Quality |
| Broken Playwright Runner | Medium | QA |

### 13. Recommended Fixes
1.  **Security:** Add INSERT/UPDATE RLS policies for TECHNICAL_OFFICER and MANAGER roles.
2.  **Performance:** Refactor `importService` to use batch insertion and upload original files to Supabase Storage.
3.  **Architecture:** Move financial calculations from `ClaimReviewPage` to `verificationService`.
4.  **QA:** Update `playwright.config.ts` to exclude `src/**/*.test.ts` files.

### 14. Go / No-Go Decision
**STATUS: NO-GO**

**Reason:** Critical security gaps (missing write RLS policies) and architectural violations (logic leakage and iterative database calls) prevent production deployment. The build passes, but the application is not safely multi-tenant or performant enough for "thousands of records."
