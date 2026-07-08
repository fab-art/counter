# RSSB ERP Continuous Architecture & Deployment Review

**Date:** July 8, 2024
**Audit ID:** `REV-2024-07-08`
**Status:** **NO-GO**

---

## 1. Executive Summary
The RSSB Pharmacy Counter Verification ERP has established a strong technical foundation with a functional build, passing tests, and a Clean Architecture-inspired repository layer. However, the project remains at a **NO-GO** status for production deployment due to critical architectural violations (logic leakage in UI), security gaps (missing write RLS policies), and data integrity risks (schema/type synchronization mismatches).

## 2. Requirement Compliance Report
| Requirement | Status | Note |
| --- | --- | --- |
| Authentication | Implemented | Functional login/forgot password/reset password. |
| RBAC Enforcement | Partial Implemented | Roles defined in schema but logic mismatch in Middleware. |
| Claim Import | Partial Implemented | Functional but lacks batching and storage integration for source files. |
| Verification Workspace | Implemented | Claim review and finding creation functional. |
| Audit Framework | Implemented | Service-level auditing active for key actions. |
| Reporting Module | Implemented | Support for PDF/Excel/CSV exports. |
| Facility/Medicine Analytics| Implemented | UI mocks for dashboards with some repository support. |

**Missing:** Batch insertion in `importService`, centralized financial logic in `verificationService`.

## 3. Architecture Review
*   **Violations:**
    *   `ClaimReviewPage.tsx`: Financial calculations for `verifiedAmount` and `totalAdjustments` are performed directly in the UI instead of the `verificationService`.
    *   `reset-password-form.tsx`: Directly invokes `supabase.auth` instead of using `authService`.
*   **Successes:**
    *   Repository pattern implemented for most core entities (`claim`, `finding`, `audit`, `facility`).
    *   Service layer handles most business logic (e.g., `verificationService`, `importService`).

## 4. Database Health Report
*   **Health:** **POOR** (Sync Issues)
*   **Gaps:**
    *   `audit_logs`: Column names in `schema.ts` (`entityType`/`entityId`) do not match `database.types.ts` (`table_name`/`record_id`).
    *   `risk_scores.reasons`: Defined as `string[]` in schema but `string | null` in Supabase types.
    *   `roleEnum`: Mismatch between schema (`ADMIN`, `MANAGER`, `TEAM_LEAD`, `OFFICER`, `AUDITOR`) and types (`ADMIN`, `MANAGER`, `LEAD_OFFICER`, `TECHNICAL_OFFICER`, etc.).
    *   **Indexes:** Missing indexes for `audit_logs(entity_id)` and several foreign keys in analytics tables.

## 5. Supabase Readiness Report
*   **Auth:** Functional.
*   **Storage:** **MISSING**. `importService` does not currently upload original files to a bucket.
*   **RLS:** Migration `20240702000000_enable_rls.sql` exists but **only provides SELECT/READ policies**. No INSERT, UPDATE, or DELETE policies are defined for core tables.

## 6. Environment Review
*   **Status:** **WARNING**
*   **Check:**
    *   `env.ts`: Zod validation is robust and handles build-time placeholders.
    *   `.env.example`: Missing from root and `apps/web`.
    *   Secrets: No hardcoded secrets found in versioned files.

## 7. Build Validation Report
*   **Status:** **PASS**
*   **Build:** `npm run build` succeeds with zero errors.
*   **Tests:** `vitest` passes 9/9 unit tests.
*   **Type-Check:** `tsc` passes with zero errors.

## 8. Deployment Risk Report
*   **Vercel Configuration:** `vercel.json` exists in root, but Vercel dashboard must be explicitly set to `apps/web` root directory to avoid serving the repository root.
*   **Node.js:** Current env uses v22.22.1; target requirement is Node 24. Build succeeds on v22 but may face minor differences on v24.

## 9. Security Review
*   **RBAC:** Middleware performs shallow JWT presence check; role verification logic uses hardcoded 'ADMIN' string for guards.
*   **RLS:** Critical gap—write operations are permitted by service role in tests but will fail for authenticated users in production due to missing policies.
*   **Auth Leakage:** Direct `supabase.auth` calls in UI bypass potential service-level security enhancements.

## 10. Performance Review
*   **N+1 Risks:** `importService` iterates over rows and performs individual `maybeSingle()` and `create()` calls. Needs transition to batch processing.
*   **Queries:** Pagination implemented via `.range()` in `claimRepository`.

## 11. Future Sprint Compatibility
*   **Sprint 3/4:** Verification workspace is ready but schema needs alignment for findings.
*   **Sprint 5/6:** `claims` table includes flags for duplicate and cross-facility detection, supporting upcoming engine implementations.

## 12. Technical Debt Register
*   **CRITICAL:** Logic leakage for financial calculations in UI (`ClaimReviewPage.tsx`).
*   **HIGH:** Schema/Type mismatch causing developer friction and potential runtime bugs.
*   **MEDIUM:** Hardcoded '0000' caseID in `BulkImportPage`.
*   **LOW:** Missing `.env.example`.

## 13. Recommended Fixes
1.  **Refactor:** Move financial summary logic from `ClaimReviewPage.tsx` to `verificationService.calculateVerifiedAmount`.
2.  **Auth Alignment:** Update `ResetPasswordForm` to use `authService`.
3.  **Schema Sync:** Regenerate `database.types.ts` from the Drizzle `schema.ts` to resolve `audit_logs` and `role` enum mismatches.
4.  **Security:** Add INSERT/UPDATE RLS policies for `claims`, `findings`, and `uploads` in a new migration.
5.  **Import Engine:** Update `importService.processImport` to use `supabase.from('claims').insert(batch)` for better performance.

## 14. Go / No-Go Decision
**Decision:** **NO-GO**

**Reasoning:** The application cannot be safely deployed until write-level RLS policies are implemented and financial calculation logic is centralized to prevent discrepancies.
