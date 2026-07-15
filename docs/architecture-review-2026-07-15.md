# RSSB ERP Architecture & Deployment Review — 2026-07-15

## 1. Executive Summary

The RSSB Pharmacy Counter Verification ERP has made significant progress in implementing the core functionalities for Sprint 1 and 2, including authentication, dashboard shells, case management, and claim import workflows. However, the system currently fails the production-readiness audit with a **NO-GO** decision. The primary blockers are critical security gaps (missing write RLS policies), a major architectural/deployment risk in the middleware (Edge Runtime incompatibility), and significant performance bottlenecks in the import and analytics services.

## 2. Requirement Compliance Report

| Status | Feature | Evidence |
| --- | --- | --- |
| Implemented | Authentication | Supabase-backed login and password reset flows. |
| Implemented | Dashboard Shells | Executive, Facility, and Medicine dashboards exist. |
| Implemented | Case Management | Case listing, creation, and detail pages. |
| Implemented | Claim Import | Excel parsing via `xlsx` in `importService.ts`. |
| Implemented | Verification Workspace | Queue and review pages implemented. |
| Missing | Source File Storage | `importService` does not currently upload original files to Supabase Storage. |
| Missing | Investigation Module | Required for later sprints, no schema/UI found. |

## 3. Architecture Review

*   **Clean Architecture**: Mostly followed, but violations exist.
*   **Violations**:
    *   `apps/web/src/middleware.ts` performs direct database queries via the Supabase client.
    *   `apps/web/src/app/(auth)/reset-password/reset-password-form.tsx` uses the Supabase client directly instead of delegating to `authService`.
*   **Layer Separation**: Service and Repository layers are well-defined but inconsistent in usage.

## 4. Database Health Report

*   **Schema**: Drizzle-based schema in `schema.ts`.
*   **Indexes**: Basic indexes exist for `claims`, `cases`, and `audit_logs`.
*   **Gaps**:
    *   Missing tables: `investigations`, `fraud_alerts`.
    *   Missing indexes: `imports` (createdBy), `officer_metrics` (officerId, metricDate).
*   **Migrations**: Only one migration file exists (`20240702000000_enable_rls.sql`).

## 5. Supabase Readiness Report

*   **Authentication**: Configured and working.
*   **Storage**: Buckets mentioned in documentation but not integrated into the import workflow.
*   **RLS Policies**: **CRITICAL FAILURE**.
    *   Only `SELECT` policies are defined for most tables.
    *   `INSERT`, `UPDATE`, and `DELETE` policies are missing for `claims`, `cases`, `findings`, `uploads`, etc.
    *   This allows any authenticated user to potentially bypass application logic if RLS is the only line of defense.

## 6. Environment Review

*   **Validation**: Zod-based validation in `env.ts` is robust.
*   **Documentation**: **FAIL**. `.env.example` files are missing from the repository root and `apps/web/`.
*   **Safety**: No secrets exposed in the codebase.

## 7. Build Validation Report

*   **Command**: `npm run build`
*   **Status**: **PASS (with warnings)**
*   **Findings**:
    *   Type-check: PASS
    *   Lint: PASS
    *   Tests: PASS (9/9)
    *   Build: PASS, but issued a critical warning regarding Node.js API usage (`process.version`) in the Edge Runtime via `@supabase/supabase-js`.

## 8. Deployment Risk Report

*   **Vercel Compatibility**: Root `vercel.json` is missing, which may cause auto-detection issues in monorepos.
*   **Edge Runtime Blocker**: The `middleware.ts` imports the singleton Supabase client which is incompatible with Vercel's Edge Runtime due to Node.js API dependencies. This will likely break production deployments unless the middleware is refactored or moved to a Node.js-compatible environment.

## 9. Security Review

*   **RBAC**: Enforced in middleware but using a non-scalable database query pattern.
*   **RLS**: Critical lack of write policies (see Phase 4).
*   **Data Integrity**: Zod schemas are used in `validations.ts` for server-side validation, which provides some protection.

## 10. Performance Review

*   **N+1 Queries**: **CRITICAL**. `importService.processImport` performs individual duplicate checks and repository calls inside a loop. This will fail for large Excel files.
*   **In-Memory Calculations**: `dataService.getExecutiveStats` fetches all claims to calculate sums in-memory. This is not scalable for production data volumes.
*   **Pagination**: Implemented in `claimRepository` but not consistently used across all data-heavy views.

## 11. Future Sprint Compatibility

*   **Sprint 3-5**: Data model is compatible.
*   **Sprint 6-7**: Missing `investigations` and `fraud_alerts` tables.
*   **Scalability**: The current architecture will struggle with Sprint 6+ (Cross-Facility Matching) without moving logic to the database layer (Views/Functions) or optimized background jobs.

## 12. Technical Debt Register

*   **Any Types**: ~32 instances in `src/`.
*   **Hardcoded Values**: Hardcoded case ID (`0000...0001`) in `BulkImportPage` and unit tests.
*   **Architectural Violations**: Middleware direct DB access.

## 13. Recommended Fixes

1.  **Security**: Immediately implement comprehensive write RLS policies for all tables.
2.  **Architecture**: Refactor `middleware.ts` to avoid direct database queries. Use a lightweight JWT verification or a dedicated edge-compatible auth check.
3.  **Deployment**: Add a root-level `vercel.json` and resolve the Edge Runtime compatibility issue.
4.  **Performance**: Refactor `importService` to use batch insertions and `getExecutiveStats` to use SQL aggregations.
5.  **Documentation**: Restore `.env.example` files.

## 14. Go / No-Go Decision

**Status: NO-GO**

**Reasoning**: The missing write RLS policies and the Edge Runtime incompatibility in the middleware are critical blockers that prevent a safe and stable production deployment. The performance issues in the import service also pose a significant risk for the pilot phase.
