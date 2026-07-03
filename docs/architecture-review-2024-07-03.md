# RSSB Pharmacy Counter Verification ERP — Architecture & Deployment Review

Date: 2024-07-03
Status: REVIEW COMPLETED

---

## 1. Executive Summary

The RSSB Pharmacy Counter Verification ERP has reached a stable foundation (Phase 2 completion). The application successfully implements core authentication, bulk claim import from Excel, a functional verification workspace, and a robust repository layer. The build is passing, and the architecture adheres to Clean Architecture principles. However, critical discrepancies between the database schema and type definitions, along with missing RLS for several core tables, present a moderate risk for production deployment.

---

## 2. Requirement Compliance Report

| Status | Feature | Implementation Details |
| --- | --- | --- |
| **Implemented** | Authentication & RBAC | Supabase Auth integrated with custom Role-based access logic. |
| **Implemented** | Bulk Claim Import | Excel/CSV parsing via `xlsx` library with row-level validation. |
| **Implemented** | Verification Workspace | Paginated queue and detail view for claim verification. |
| **Implemented** | Repository Layer | Centralized data access for Claims, Facilities, Findings, and Metrics. |
| **Partially Implemented** | Reporting | Basic reports available; advanced analytics and export scheduled for later sprints. |
| **Missing** | Duplicate Detection | Schema exists, but detection engine is not yet active. |
| **Missing** | Network Analysis | Planned for Sprint 7. |

---

## 3. Architecture Review

*   **Clean Architecture:** Maintained. Business logic is separated into `services/`, and data access into `repositories/`.
*   **UI/Logic Separation:** High. Dashboard and monitoring pages consume data through the repository layer.
*   **Folder Structure:** Standard Next.js App Router structure.
*   **Scalability:** The repository pattern ensures the system can scale as new data sources are added.

---

## 4. Database Health Report

*   **Schema (Drizzle):** Comprehensive, covering all sprints up to Sprint 10.
*   **Indexes:** Optimized for `claims` (claim_number, patient_id), `cases` (case_number), and `audit_logs`.
*   **Foreign Keys:** Valid and consistent across all primary tables.
*   **Type Alignment:** **CRITICAL ISSUE.** `database.types.ts` and `schema.ts` have naming and type discrepancies (e.g., `audit_logs` column names, `risk_scores` JSONB vs string).
*   **Migrations:** Basic RLS migration exists; table creation migrations are not fully synchronized.

---

## 5. Supabase Readiness Report

*   **Authentication:** Fully integrated.
*   **RLS Policies:** Enabled on core tables. Basic policies allow authenticated access, but granular RBAC policies for manager/admin roles are still in progress.
*   **Storage:** Upload bucket referenced in code but requires manual creation or SQL-based bucket configuration in migrations.
*   **Connectivity:** Build-time verification script (`verify-supabase.ts`) is functional and passing.

---

## 6. Environment Review

*   **Validation:** `src/lib/env.ts` uses Zod for validation.
*   **Production Variables:** `.env.local` contains all necessary keys.
*   **Gap:** Several production-critical variables (e.g., `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_UPLOAD_BUCKET`) are present in `.env.local` but missing from Zod validation in `env.ts`.

---

## 7. Build Validation Report

*   **npm run lint:** PASS (with minor warnings in `page.tsx` and `offline-sync.ts`).
*   **npm run type-check:** PASS.
*   **npm run test:** PASS (9 tests).
*   **npm run build:** PASS.
*   **Node.js Version:** Running on v22.22.1 (Target: v24).

---

## 8. Deployment Risk Report

*   **Vercel Configuration:** `apps/web/vercel.json` is correctly configured.
*   **Monorepo Detection:** Risk of 404 if Vercel Root Directory is not explicitly set to `apps/web`.
*   **Data Integrity:** Mismatched types between TypeScript and Database could lead to runtime errors in production.

---

## 9. Security Review

*   **RBAC:** Enforced at the middleware level for `/users` and `/settings`.
*   **JWT Verification:** Middleware currently checks for cookie presence and user retrieval but does not perform full signature verification.
*   **RLS:** Basic "viewable by authenticated users" policies are too broad for a production ERP handling medical data.

---

## 10. Performance Review

*   **Queries:** Efficiently using Supabase's `.range()` for pagination.
*   **N+1 Issues:** Not detected in current repository implementations.
*   **Search:** Indexed `ilike` queries used for claim and case searching.

---

## 11. Future Sprint Compatibility

*   **Sprint 3-10:** The data model already includes `fraud_alerts`, `investigations`, `network_nodes`, and `facility_metrics`, ensuring smooth progression into future sprints without schema churn.

---

## 12. Technical Debt Register

| Severity | Issue | Description |
| --- | --- | --- |
| **Critical** | Type Discrepancy | `schema.ts` and `database.types.ts` are out of sync. |
| **High** | Granular RLS | RLS policies need refinement to restrict data based on role (e.g., OFFICER vs AUDITOR). |
| **Medium** | Lint Warnings | Unused variables in verification and supervisor pages. |
| **Low** | Test Coverage | Lack of integration tests for `importService`. |

---

## 13. Recommended Fixes

1.  **Sync Types:** Manually update `database.types.ts` or regenerate from a live database to match `schema.ts` exactly.
2.  **Harden RLS:** Update `20240702000000_enable_rls.sql` to include role-based checks for viewing claims and findings.
3.  **Update Env Validation:** Add `SUPABASE_SERVICE_ROLE_KEY` and bucket names to `src/lib/env.ts`.
4.  **Clean Up Lint:** Remove unused variables in `apps/web/src/app/cases/[id]/verification/[claimId]/page.tsx`.

---

## 14. Go / No-Go Decision

**Status: GO (WITH CONDITIONS)**

The system is architecturally sound and the build is stable. The project is ready for deployment to a **STAGING** environment. However, the **Production Go-Live** is contingent on resolving the Critical Type Discrepancies and hardening RLS policies.

**Decision: GO** for Staging / **NO-GO** for Production.
