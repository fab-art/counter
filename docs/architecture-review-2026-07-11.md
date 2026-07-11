# Architecture & Deployment Review Report — RSSB Pharmacy Counter Verification ERP
**Audit Date:** 2026-07-11
**Status:** **NO-GO**

---

### 1. Executive Summary
This review performed a comprehensive audit of the RSSB Pharmacy Counter Verification ERP as of July 11, 2026. While the project demonstrates a stable build and core unit testing suite, critical gaps remain in security (RLS write policies), performance (N+1 imports), and architectural purity (logic leakage in UI). The system is not yet production-ready for automated deployments.

### 2. Requirement Compliance Report
*   **Implemented:**
    *   Auth service with Supabase integration.
    *   Core repository layer for Claims, Facilities, and Findings.
    *   Basic Reporting module with PDF/Excel/CSV exports.
    *   Verification Workspace (Sprint 3) UI and basic flow.
*   **Missing:**
    *   Sprint 6/7 Detection Engines (Investigations, Fraud Alerts).
    *   Supabase Storage integration for original import files.
    *   Comprehensive RBAC middleware enforcement across all routes.
*   **Partially Implemented:**
    *   Bulk Data Import (functional but suboptimal performance and hardcoded IDs).
    *   Officer Performance Metrics (uses static dashboards).
*   **Future Recommendation:**
    *   Implement worker-based processing for large Excel imports.
    *   Centralize all financial calculations in a dedicated `CalculationService`.

### 3. Architecture Review
*   **Clean Architecture:** Partial violation. Logic for `verifiedAmount` is calculated directly in `ClaimReviewPage.tsx` and `dataService.ts` instead of a central service.
*   **UI Logic:** Violation. UI components directly invoke multiple repositories in `useEffect` instead of a single service orchestration.
*   **Separation of Concerns:** Services and Repositories are well-structured, but the "Service" layer sometimes acts as a thin wrapper over Supabase instead of holding business logic.

### 4. Database Health Report
*   **Schema:** `investigations` and `fraud_alerts` tables are missing.
*   **Indexes:** Standard indexes for `claim_number` and `patient_id` exist. Missing indexes on `audit_logs` for `created_at` and specialized analytics joins.
*   **Migrations:** Current migrations do not reflect the latest Drizzle schema additions (e.g., foreign key indexes).
*   **Analytics Support:** Current schema supports basic aggregation but lacks materialized views for high-performance executive dashboards.

### 5. Supabase Readiness Report
*   **Authentication:** Functional.
*   **Storage:** BUCKETS ARE NOT CONFIGURED. Import service currently skips storing original files.
*   **RLS Policies:** CRITICAL FAILURE. `20240702000000_enable_rls.sql` lacks INSERT/UPDATE/DELETE policies for authenticated users on `claims`, `findings`, and `uploads`.
*   **Service Role:** Usage is correct in scripts but environment validation for it is missing in `env.ts`.

### 6. Environment Review
*   **env.ts:** Uses Zod validation. Robust against build-time failures.
*   **.env.example:** MISSING. New developers have no template for local setup.
*   **Hardcoded Credentials:** None found in source code, but hardcoded fallback UUIDs exist in UI components.

### 7. Build Validation Report
*   **npm install:** Pass.
*   **npm run lint:** Pass.
*   **npm run type-check:** Pass.
*   **npm run test:** Pass (9 tests passed).
*   **npm run build:** Pass (using build-time placeholders).

### 8. Deployment Risk Report
*   **Vercel:** `vercel.json` is correctly configured for monorepo.
*   **Data Integrity:** Risks identified in `importService` where partial failures during bulk insert are not wrapped in transactions (Supabase limitation, should use RPC).
*   **Connectivity:** Build-time check `verify-supabase.ts` is in place.

### 9. Security Review
*   **RBAC:** Weak enforcement. Middleware only guards `/users` and `/settings` for ADMIN. Other protected routes rely solely on client-side checks and (broken) RLS.
*   **Token Verification:** Middleware performs `getUser(token)` check only on specific routes.
*   **SQL Injection:** Mitigated by Supabase/PostgREST.

### 10. Performance Review
*   **N+1 Queries:** CRITICAL. `importService.processImport` performs iterative `insert` and `select` calls inside a loop.
*   **Memory Usage:** `dataService.getExecutiveStats` fetches all claims to calculate savings in-memory. This will crash for datasets > 50k records.
*   **Pagination:** Implemented in repository layer using `.range()`.

### 11. Future Sprint Compatibility
*   **Sprint 4-7:** Data model for findings is compatible, but missing table definitions for investigations will block Sprint 6.
*   **Sprint 8:** Export utilities are ready.
*   **Sprint 10:** Current executive stats logic is not scalable for real-time dashboards.

### 12. Technical Debt Register
*   **Critical:** Missing RLS Write Policies.
*   **High:** N+1 Insertion in Import Service.
*   **High:** Hardcoded CaseID/UserID fallbacks.
*   **Medium:** 42 `any` type usages in core logic.
*   **Low:** Missing `.env.example`.

### 13. Recommended Fixes
1.  **Security:** Update RLS migrations to include `FOR INSERT`, `FOR UPDATE` policies for `authenticated` roles.
2.  **Performance:** Refactor `importService` to use a single `.insert([...])` call or a Supabase RPC for batch processing.
3.  **Architecture:** Move `verifiedAmount` and `totalSavings` logic to `verification.ts` service.
4.  **DevOps:** Create `.env.example` and document all required bucket names.
5.  **Security:** Expand `middleware.ts` to verify roles for all `/dashboard` sub-routes.

### 14. Go / No-Go Decision
**Decision:** **NO-GO**

**Reason:** Critical security gap (missing RLS write policies) and performance bottleneck (N+1 inserts) pose a high risk to production stability and data integrity. Fixes for these must be implemented before Sprint 2 can be considered complete.
