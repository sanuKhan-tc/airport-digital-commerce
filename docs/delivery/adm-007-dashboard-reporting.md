# ADM-007 — Dashboard Reporting Foundation

## Scope & Implementation
- **Branch:** `feature/adm-007-dashboard-reporting`
- **Route:** `/app/staff/` (`apps/admin/src/app/features/dashboard/dashboard.page.ts`)
- **UI & Accessibility:**
  - Synthetic and proposed sales & order summary cards (`DashboardCardComponent`) across selectable date ranges (`Last 7 days`, `Last 14 days`, `Last 30 days`).
  - Sales & order trend bar chart (`aria-hidden="true"`) paired with an accessible `DataTableComponent` for every trend data point.
  - Category-level fulfillment overview (`Duty Free Retail`, `Travel Retail`, `Airport Shuttle`) with visual share bars + accessible breakdown table linking to `/app/staff/fulfillment`.
  - Supports **loading**, **empty**, **error**, and **permission-denied / fail-closed** states, Zayed V2 styling, and RTL layout preview.

## Governance & Fail-Closed Boundaries
- All KPIs, trend series, and category metrics are explicitly labeled **Synthetic** and **Proposed** pending operations KPI sign-off and backend reporting contracts.
- No live reports, CSV/PDF exports, mutations, invented permissions, or browser storage are implemented.
- **Fail-closed in WordPress:** `resolveReportingBoundary()` enforces fail-closed behavior whenever `data-session-url` or `data-rest-nonce` is present without an approved `data-reporting-url`, rendering zero synthetic KPI cards.

## Pending Backend Contract (Live Mode)
When operations KPI definitions and backend reporting contracts are approved, WordPress will inject `data-reporting-url` on `<airport-admin>` pointing to a capability-protected, child-site-scoped, `private, no-store` REST endpoint (`GET {base}?range=7d|14d|30d`) returning `DashboardReportSnapshot`.

## Verification Evidence

| Check | Result |
| --- | --- |
| `npm run typecheck -w @airport/admin` (Node 26.5.0) | Pass — `ngc -p tsconfig.app.json --noEmit` |
| `npm test` (including `scripts/adm-007-dashboard.test.mjs`) | Pass — validates fail-closed boundary, date-range snapshots, schema validation, zero exports/PII/browser storage |
| `npm run build:admin` (Node 26.5.0) | Pass — Angular production build + `prepare-admin.mjs` |
| `npm run test:admin:browser` | Pass — existing shared admin E2E suite preserved |
| `node --test scripts/adm-007-dashboard-browser.e2e.mjs` | Pass — headless Chrome E2E verifying synthetic/proposed KPIs, `7d`→`30d` date range switch, accessible chart/category tables, RTL preview, loading/empty/error/forbidden states, and fail-closed WordPress session (0 mock cards); wired in `.github/workflows/ci.yml` |
