# RSSB Counter Verification ERP — Architecture & Deployment Review

**Date:** July 11, 2026
**Auditor:** Lead Software Architect
**Status:** NO-GO

---

## 1. EXECUTIVE SUMMARY

The current implementation of the RSSB Pharmacy Counter Verification ERP has made significant progress in establishing a repository/service-based architecture and successfully passing build validations. However, critical gaps remain that prevent a "GO" decision. The most severe issues include **missing write RLS policies**, **database schema mismatches**, **performance bottlenecks in the import service**, and **business logic leakage in UI components**. While the application builds and passes basic tests, it is not production-ready from a security and scalability perspective.

---

## 2. REQUIREMENT COMPLIANCE REPORT

| Feature | Status | Notes |
| --- | --- | --- |
| Authentication | Implemented | Supabase auth integrated; middleware protection exists. |
| RBAC | Partially Implemented | Role helpers exist, but role names in schema/types are inconsistent. |
| Claim Import | Implemented | Excel processing works but has N+1 performance issues. |
| Verification Workspace | Implemented | Review page exists with findings and adjustments. |
| Reporting Module | Implemented | Support for PDF/Excel exports found. |
| Audit Framework | Implemented | Centralized audit service and repository used. |

**Missing:**
- Automated duplicate detection engine.
- Cross-facility matching logic.
- Investigation and fraud alert modules.

---

## 3. ARCHITECTURE REVIEW

**Observations:**
- **Clean Architecture:** Mostly followed; repositories and services are well-defined.
- **Logic Leakage:** High violation in `ClaimReviewPage.tsx` where financial calculations (`verifiedAmount`) are performed in the UI rather than the service layer.
- **Service Separation:** `authService` is bypassed in `reset-password-form.tsx`.
- **Middleware:** Direct use of `supabase` client in middleware for database queries instead of a dedicated auth/user service.

**Flags:**
- [CRITICAL] Financial logic in UI components.
- [MEDIUM] Direct Supabase calls in UI for auth updates.

---

## 4. DATABASE HEALTH REPORT

**Observations:**
- **Schema Mismatches:** `schema.ts` is missing `reference_medicines` and `claim_medicines` tables found in `database.types.ts`.
- **Sprint Compatibility:** Missing `investigations` and `fraud_alerts` tables required for Sprints 6 & 7.
- **Indexes:** Foreign key indexes are mostly present, but missing on high-frequency query columns in `audit_logs` and `risk_scores`.

**Status:** Critical gaps in schema synchronization and future compatibility.

---

## 5. SUPABASE READINESS REPORT

**Observations:**
- **RLS Policies:** `20240702000000_enable_rls.sql` only contains `SELECT` policies. **No INSERT, UPDATE, or DELETE policies exist** for core tables (`claims`, `findings`, `uploads`), which means authenticated users cannot write data through the API.
- **Storage:** No RLS policies or bucket configurations found in migrations.
- **Service Role:** Correctly restricted to server-side/internal scripts.

**Status:** NO-GO due to incomplete RLS coverage.

---

## 6. ENVIRONMENT REVIEW

**Observations:**
- **Missing Files:** No `.env.example` file provided in the repository root or `apps/web/`.
- **Validation:** `env.ts` correctly uses Zod but allows empty strings for Supabase URL/Key, which could bypass validation until runtime.
- **Node.js Version:** Current environment uses v22.22.1; project requirement specifies v24.

---

## 7. BUILD VALIDATION REPORT

- **`npm install`:** SUCCESS
- **`npm run lint`:** SUCCESS (with warnings in `ClaimReviewPage.tsx`)
- **`npm run type-check`:** SUCCESS
- **`npm run test`:** SUCCESS (9 tests passed)
- **`npm run build`:** SUCCESS

---

## 8. DEPLOYMENT RISK REPORT

- **Risk 1:** Middleware performance. Every request performs a database lookup for roles. Recommendation: Use JWT claims or caching.
- **Risk 2:** Vercel Configuration. `vercel.json` lacks `rootDirectory: "apps/web"`, which might cause deployment failures in a monorepo setup.
- **Risk 3:** Supabase Edge Runtime. Build warning regarding `@supabase/supabase-js` usage of `process.version` in Edge.

---

## 9. SECURITY REVIEW

- **Issue 1:** Missing write RLS policies (as noted in Phase 5).
- **Issue 2:** Incomplete JWT verification in middleware (commented out as "pilot").
- **Issue 3:** `reset-password-form.tsx` directly exposes Supabase client interaction.

---

## 10. PERFORMANCE REVIEW

- **N+1 Queries:** `importService.ts` performs iterative database inserts and lookups inside a loop. This will cause timeouts for large imports.
- **In-memory Aggregation:** `getOfficerPerformance` calculates metrics in the application layer. Recommendation: Move to database views or specialized metrics tables.

---

## 11. FUTURE SPRINT COMPATIBILITY

- **Sprint 6/7:** Currently blocked by missing `investigations` and `fraud_alerts` tables.
- **Sprint 5:** Duplicate detection logic is not yet centralized in a service.

---

## 12. TECHNICAL DEBT REGISTER

| Issue | Severity | Type |
| --- | --- | --- |
| Missing Write RLS Policies | CRITICAL | Security |
| Financial logic in UI | HIGH | Architecture |
| N+1 in Import Service | HIGH | Performance |
| 32 instances of `: any` | MEDIUM | Type Safety |
| Schema/Type Mismatch | MEDIUM | Data Integrity |

---

## 13. RECOMMENDED FIXES

1. **Security:** Implement `INSERT`, `UPDATE`, and `DELETE` RLS policies for all tables.
2. **Architecture:** Move financial calculations from `ClaimReviewPage.tsx` to `verification.ts` service.
3. **Performance:** Refactor `importService.ts` to use batch insertions (`supabase.from().insert([...])`).
4. **Data:** Synchronize `schema.ts` with `database.types.ts` and add missing tables for future sprints.
5. **Environment:** Create a `.env.example` file.

---

## 14. GO / NO-GO DECISION

**Decision:** **NO-GO**

The project cannot proceed to production or the next sprint until the **RLS security gaps** and **architectural logic leakage** are resolved. The N+1 performance bottleneck in imports is also a significant blocker for real-world usage.
