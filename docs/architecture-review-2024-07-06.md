# RSSB ERP Continuous Architecture & Deployment Review Report (2024-07-06)

## 1. Executive Summary
The RSSB Pharmacy Counter Verification ERP has been subjected to a comprehensive architecture and deployment audit. While the core build pipeline, type-safety, and unit tests are stable and passing, several critical gaps remain in security (RLS write policies), data integrity (schema/type mismatches), and architectural alignment (logic leakage in UI). The project is functional as a pilot but requires hardening before production deployment.

**Status: NO-GO**

---

## 2. Requirement Compliance Report

| Status | Feature | Evidence | Gap |
| --- | --- | --- | --- |
| Implemented | Authentication | `authService.ts`, `login/page.tsx` | Full RBAC enforced in services but middleware needs hardening. |
| Implemented | Case Management | `/cases` routes, `caseRepository.ts` | Functional CRUD and assignment. |
| Partially Implemented | Dashboard Foundation | `/dashboard/page.tsx`, `dataService.ts` | Uses Repository layer but includes hardcoded category data and mock activity history. |
| Partially Implemented | Verification Workspace | `/cases/[id]/verification` | Functional queue and finding entry. |
| Missing | Excel Import Engine | `import.ts` service exists | No UI for file selection, parsing, or validation feedback in the app surface. |
| Missing | Supervisor Review | `/supervisor/review` exists | Workflow for technical officer -> manager approval is not fully wired to state transitions. |

---

## 3. Architecture Review
*   **Clean Architecture:** Generally followed with a Repository/Service/UI split.
*   **Business Logic Leakage:** CRITICAL. `ClaimReviewPage` in `apps/web/src/app/cases/[id]/verification/[claimId]/page.tsx` contains manual summation logic for claim totals and adjustment calculations. This should be moved to `verificationService.ts`.
*   **Data Access:** Centralized in repositories under `apps/web/src/repositories`.
*   **UI/UX:** Component library (shadcn) usage is consistent. Mobile responsiveness for complex tables is partial.

---

## 4. Database Health Report
*   **Drizzle Schema vs Types:** Gaps identified. `audit_logs` table in `schema.ts` uses `entityType`/`entityId` while `database.types.ts` uses `table_name`/`record_id`.
*   **Indexes:** Core tables (`claims`, `cases`, `findings`) have appropriate indexes on foreign keys and status columns.
*   **Constraints:** Foreign key constraints are valid and enforced.
*   **Migrations:** Order is correct, but migrations are missing for newer tables like `risk_scores` and `facility_metrics`.

---

## 5. Supabase Readiness Report
*   **RLS Policies:** CRITICAL GAP. Migration `20240702000000_enable_rls.sql` only defines SELECT policies for core tables. No INSERT, UPDATE, or DELETE policies exist for technical officers to submit findings or update claim statuses.
*   **Service Role:** Correctly restricted to server-side/scripts.
*   **Storage:** Buckets for `uploads` are defined in the schema but policies are not implemented.

---

## 6. Environment Review
*   **Validation:** `src/lib/env.ts` uses Zod for validation but is missing `SUPABASE_SERVICE_ROLE_KEY`.
*   **Documentation:** `.env.example` is missing from both the root and `apps/web/` directories.
*   **Hardcoded Credentials:** None found; uses environment variables for Supabase connectivity.

---

## 7. Build Validation Report
*   **Lint:** PASS (with 4 warnings in `ClaimReviewPage` and `offline-sync.ts`).
*   **Type-Check:** PASS.
*   **Tests:** PASS (9/9 Vitest unit tests).
*   **Build:** PASS (Completed in ~60s using Next.js 14).

---

## 8. Deployment Risk Report
*   **Monorepo Configuration:** `apps/web/vercel.json` is present.
*   **Root Directory:** If Vercel Root Directory is not set to `apps/web`, the build will fail or serve 404s.
*   **JWT Verification:** Middleware performs a weak check (cookie presence + `getUser`). It does not verify JWT signatures on every request, creating a session hijacking risk.

---

## 9. Security Review
*   **RBAC:** Defined in `auth-guards.ts` but needs integration with every Server Action and API Route.
*   **SQL Injection:** Low risk due to Supabase PostgREST and Drizzle ORM usage.
*   **Write Access:** Currently blocked by default RLS (missing policies), which is "secure" but renders the app non-functional for writes.

---

## 10. Performance Review
*   **Query Patterns:** No N+1 queries detected in core repositories.
*   **Pagination:** Implemented for `claimRepository` and `dataService`.
*   **Rendering:** Dashboard uses `next/dynamic` for Recharts to optimize bundle size.

---

## 11. Future Sprint Compatibility
*   **Duplicate Detection:** `claims` table already includes `duplicate_flag` and `duplicate_score`.
*   **Fraud Modules:** `findings` table supports `FRAUD` category.
*   **Reporting:** `src/lib/export-utils.ts` provides a solid foundation for PDF/Excel exports.

---

## 12. Technical Debt Register
*   **Critical:** Missing write RLS policies for `claims`, `findings`, and `uploads`.
*   **High:** Architectural violation (logic leakage) in `ClaimReviewPage`.
*   **Medium:** Synchronization gap between Drizzle `schema.ts` and Supabase `database.types.ts`.
*   **Low:** 4 Lint warnings for unused variables.

---

## 13. Recommended Fixes
1.  **Security:** Implement comprehensive INSERT/UPDATE/DELETE RLS policies for `claims`, `findings`, `cases`, and `uploads`.
2.  **Architecture:** Refactor `ClaimReviewPage` to use a centralized calculation method in `verificationService.ts`.
3.  **Data Integrity:** Synchronize `schema.ts` and `database.types.ts` column naming conventions (specifically `audit_logs`).
4.  **DevOps:** Create `.env.example` and add `SUPABASE_SERVICE_ROLE_KEY` to Zod validation.
5.  **Build:** Upgrade ESLint to 9+ and migrate to `eslint.config.mjs` for long-term support.

---

## 14. Go / No-Go Decision

**Status: NO-GO**

**Reasoning:** The absence of write RLS policies means the application cannot safely handle data persistence in a production or multi-user environment. Furthermore, architectural leakage in the verification workspace compromises maintainability as the project scales into future sprints.
