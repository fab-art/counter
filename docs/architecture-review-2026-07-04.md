# RSSB ERP Architecture & Deployment Review — July 4, 2026

## 1. Executive Summary
This report provides a comprehensive architectural and deployment audit of the RSSB Pharmacy Counter Verification ERP. While the core foundation and verification workspace are functionally robust, several critical misalignments between the database schema and the Supabase type definitions, combined with incomplete Row Level Security (RLS) write policies and missing environment documentation, necessitate a **NO-GO** decision for production deployment. Immediate focus should be on synchronizing types and hardening security policies.

## 2. Requirement Compliance Report
*   **Implemented**: Sprint 1 (Auth, RBAC, Foundation) and Sprint 2 (Claim Import) are fully implemented. Sprint 3 (Verification Workspace) and Sprint 4 (Findings) are implemented and functional.
*   **Missing**: Automated duplicate detection (Sprint 5) and advanced network analysis (Sprint 7) are currently placeholders or in early planning.
*   **Partially Implemented**: Manager Review workflow (Sprint 4/Supervisor) is partially implemented with UI shells but lacks full state-machine enforcement.
*   **Future Recommendation**: Implement real-time notifications for case assignments and finding escalations.

## 3. Architecture Review
*   **Clean Architecture**: Generally followed. The Repository/Service layer correctly abstracts Supabase interactions.
*   **Violations**: Business logic for calculating claim totals (insurance amount minus findings) resides in `apps/web/src/app/cases/[id]/verification/[claimId]/page.tsx` instead of being centralized in `verificationService`.
*   **Separation of Concerns**: UI components are mostly presentation-focused, but some state management for complex verification flows is becoming overly complex within the page components.

## 4. Database Health Report
*   **Health Status**: MODERATE RISK.
*   **Mismatches**: Critical differences exist between `drizzle-orm` schema and `database.types.ts`.
    *   `audit_logs`: Schema uses `entityType`/`entityId`; types use `table_name`/`record_id`.
    *   `risk_scores`: Schema uses `reasons` (jsonb array); types use `reason` (string).
*   **Indexes**: Foreign key indexes are present for primary tables, but missing on `risk_scores(claim_id)` and `finding(createdBy)`.
*   **Rollback**: Migrations are linear; rollback strategy for jsonb schema changes is not documented.

## 5. Supabase Readiness Report
*   **RLS Policies**: INCOMPLETE. Only basic `SELECT` policies for authenticated users exist. Explicit `INSERT`/`UPDATE` policies for technical officers to create findings and update claim statuses are missing from the SQL migrations.
*   **Service Role**: Usage is restricted to server-side scripts (verify-supabase) which is correct.
*   **Storage**: Bucket policies for `uploads` and `exports` are not yet defined in the migration file.

## 6. Environment Review
*   **Status**: FAIL.
*   **Issues**: `.env.example` is missing from the repository root and `apps/web`.
*   **Validation**: `src/lib/env.ts` uses Zod but only validates a minimal set of public variables. `SUPABASE_SERVICE_ROLE_KEY` and feature flags are not validated.

## 7. Build Validation Report
*   **Linting**: PASS (with minor warnings in `ClaimReviewPage` regarding unused variables).
*   **Type-check**: PASS.
*   **Build**: SUCCESS. Production route manifest generated successfully.
*   **Tests**: PASS (9/9 unit tests passing).

## 8. Deployment Risk Report
*   **Risk**: HIGH.
*   **Factors**: Missing root-level `vercel.json` could cause deployment failures if the Vercel project is not explicitly configured to target `apps/web`. Lack of production-ready RLS policies poses a data integrity risk.
*   **Connectivity**: Prebuild script confirms Supabase connectivity is stable.

## 9. Security Review
*   **RBAC**: Enforced via `auth-guards.ts` and middleware.
*   **JWT Verification**: Middleware performs a cookie-based check and a database lookup for roles, but does not currently verify JWT signatures using the Supabase secret in the pilot configuration.
*   **Secrets**: No exposed secrets found in the codebase.

## 10. Performance Review
*   **Queries**: Offset-based pagination (`.range()`) is used in `claimRepository`, which is efficient for current volumes but may lag with millions of claims.
*   **Rendering**: Verification workspace uses `useCallback` for data fetching to prevent unnecessary re-renders.
*   **N+1**: No N+1 query patterns detected in core dashboards; relation joins are handled via Supabase `!inner` syntax.

## 11. Future Sprint Compatibility
*   **Compatibility**: HIGH. The current schema for `claims`, `findings`, and `metrics` provides a solid foundation for the remaining 6 sprints.
*   **Blockers**: None identified for the Duplicate Detection and Reporting sprints.

## 12. Technical Debt Register
*   **CRITICAL**: Database Schema vs. Type synchronization.
*   **HIGH**: Incomplete RLS write policies.
*   **MEDIUM**: Missing `.env.example` and environment documentation.
*   **LOW**: Unused variables in verification pages; UI-nested business logic.

## 13. Recommended Fixes
1.  Synchronize `apps/web/src/database/schema.ts` and `apps/web/src/lib/database.types.ts` to use identical column names (preferring snake_case for consistency with Postgres).
2.  Create a new migration to enable explicit `INSERT` and `UPDATE` RLS policies for technical officers and managers.
3.  Move claim total calculation logic from the UI to `verificationService`.
4.  Add `.env.example` with placeholders for all required keys.
5.  Enhance middleware to verify JWT signatures.

## 14. Go / No-Go Decision
**Status: NO-GO**

**Reason**: While the build is stable, the critical type mismatches and incomplete RLS write policies present significant risks to data integrity and security in a production environment. Once the recommended fixes (specifically 1 and 2) are applied, the project can be re-evaluated for a GO decision.
