# ADM-011 — Integration Foundation & Phase 3–8 Readiness Audit

## Scope (Phase 2 & Phase 3 Read-Only Contract Hardening)
Centralizes protected WordPress REST transport, mount configuration detection, error classification, and contract validation across all 9 Angular staff services:

- **Shared Transport & Fail-Closed Mount Client (`apps/admin/src/app/core/staff-http.client.ts`):**
  - `readWordPressMountConfig()` inspects all 10 WordPress mount attributes (`data-session-url`, `data-rest-nonce`, `data-catalog-url`, `data-orders-url`, `data-staff-users-url`, `data-shuttle-url`, `data-fulfillment-url`, `data-reporting-url`, `data-transactions-url`, `data-promotions-url`) and marks `isWordPressHost = true` whenever any attribute is present. Partial/incomplete WordPress configuration (e.g., missing nonce) **always fails closed** and never leaks synthetic preview data.
  - `fetchProtectedJson()` enforces `credentials: 'same-origin'`, `X-WP-Nonce`, `Accept: 'application/json'`, `cache: 'no-store'`, bounded timeout via `AbortController` (default 10s), offline detection, safe JSON parsing (`invalid-json`), distinct typed `StaffHttpError` kinds (`unauthorized` 401, `forbidden` 403, `not-found` 404, `validation` 400/422 with safe backend message extraction, `timeout`, `offline`, `server`, `misconfigured`), and bounded transient retry (1 retry on `502`/`503`/`504` GET responses only).
  - Contract-aligned query & path clamps (`clampPage` 1–10000, `clampPerPage` 1–100, `clampPositiveIntId`, `clampQueryText`).
- **All 9 Staff Services Migrated:**
  - `staff-session.service.ts` (+ `staff-session.ts`), `staff-catalog.service.ts`, `staff-orders.service.ts`, `staff-users.service.ts`, `staff-shuttle-operations.service.ts`, `staff-fulfillment.service.ts`, `staff-dashboard-reporting.service.ts`, `staff-transactions.service.ts`, and `staff-promotions.service.ts`.
- **Phase 3 (WP-002 & WP-003) Live Read-Only Compatibility:**
  - Verified against `docs/contracts/catalog-v1.yaml` and `docs/contracts/orders-v1.yaml`.
  - Tightened `parseCatalogProductPage`, `isValidInventory`, and `parseOrderPage` to enforce `Number.isInteger` / `Number.isFinite`.
  - No write/mutation endpoints exist in `catalog-v1.yaml` or `orders-v1.yaml`; catalog and order views remain strictly read-only.

## Phase 4–8 Blocker & Readiness Register
| Phase | Area | Status | Blocking Dependency |
| --- | --- | --- | --- |
| Phase 1 | ADM-010 review closure | **Complete** | Merged in [PR #33](https://github.com/sanuKhan-tc/airport-digital-commerce/pull/33) (`7daa181`), CI green. |
| Phase 2 | ADM-011 integration foundation | **Implemented** | This PR (`feature/adm-011-integration-foundation`). |
| Phase 3 | Catalog & orders (WP-002/003) | **Read-only verified; writes blocked** | Read-only live contracts verified & hardened; no approved write/mutation endpoints in `catalog-v1.yaml` or `orders-v1.yaml`. |
| Phase 4 | Shuttle & lounge operations | **Blocked** | `booking-v1.yaml` is draft; `shuttle-operations-contract-plan.md` is unimplemented; no live WordPress staff shuttle/lounge REST endpoints exist. Fail-closed in WP. |
| Phase 5 | Category fulfillment | **Blocked** | No approved fulfillment queue or transition REST contract or audit policy (`ADR-0005` defers transitions). Fail-closed in WP. |
| Phase 6 | Reporting & transactions | **Blocked** | Operations KPI definitions, reporting capabilities, and payment provider/webhook contracts are unapproved. Fail-closed in WP. |
| Phase 7 | Staff users & promotions | **Blocked** | Staff role matrix (`P1-04`), staff-user REST API, and commercial promotions/coupon policy & API are unapproved. Fail-closed in WP. |
| Phase 8 | Real WP staging verification | **Blocked on staging/disposable WP env** | Keyboard, modal focus, RTL, lazy loading, and simulated WP boundaries verified in CI; live WordPress multisite staging verification remains pending (`OPS-001`/`P1-02`). |

## Verification Evidence
| Check | Result |
| --- | --- |
| `npm run typecheck -w @airport/admin` | Pass |
| `npm test` | Pass (includes 4 new ADM-011 contract/transport/boundary tests in `scripts/adm-011-integration.test.mjs`) |
| `npm run build:admin` | Pass (lazy route chunks preserved) |
| `npm run test:admin:browser` | Pass — 3/3 |
| Task-specific admin E2E suites (ADM-004 through ADM-011) | Pass — 8/8 including `scripts/adm-011-integration-browser.e2e.mjs` |
| CI workflow | Added `Run ADM-011 integration boundary browser regression tests` to `.github/workflows/ci.yml` while preserving all existing steps |
