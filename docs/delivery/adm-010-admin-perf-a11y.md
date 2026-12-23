# ADM-010 — Admin Performance & Accessibility

## Bundle Size Measurement (Before vs. After)
Measured via `npm run build:admin` (`@angular/build:application` production build + `scripts/prepare-admin.mjs`, Node 26.5.0):

| Metric | Before ADM-010 | After ADM-010 | Delta |
| --- | ---: | ---: | ---: |
| `main-*.js` (raw) | 619.85 kB | 280.81 kB | **-339.04 kB (-54.7%)** |
| `main-*.js` (estimated transfer) | 114.26 kB | 74.23 kB | **-40.03 kB (-35.0%)** |
| `styles-*.css` (raw / transfer) | 6.68 kB / 1.72 kB | 6.68 kB / 1.72 kB | 0 kB |
| **Initial Total (raw)** | **626.52 kB** | **287.48 kB** | **-339.04 kB (-54.1%)** |
| **Initial Total (transfer)** | **115.98 kB** | **75.95 kB** | **-40.03 kB (-34.5%)** |
| Lazy Route Chunks | 0 | 15 | Route-level code splitting |

## Audited Findings & Fixes (ADM-001–009)
1. **Route-Level Lazy Loading (`apps/admin/src/app/app.routes.ts`):**
   - *Finding:* All 11 feature pages (plus their drawers, adapters, and synthetic datasets) were eagerly imported into `main.js`.
   - *Fix:* Converted all 11 routes to `loadComponent: () => import(...)` while preserving every route matcher (`products`, `orders`, `management/user`, `fulfillment`, `transactions`, `promotions`) and route metadata. Standard ES module dynamic imports resolve relative to `main-*.js` inside `__AIRPORT_ADMIN_ASSETS__/`.
2. **Fail-Closed WordPress Boundary Gap in ADM-005 (`apps/admin/src/app/core/shuttle-operations.adapter.ts`, `apps/admin/src/app/core/staff-shuttle-operations.service.ts`):**
   - *Finding:* `StaffShuttleOperationsService` unconditionally instantiated `SyntheticShuttleOperationsAdapter`, bypassing `PendingBackendShuttleAdapter` even inside a WordPress-hosted session (`data-session-url` or `data-rest-nonce` present).
   - *Fix:* Exported `resolveShuttleBoundary()` and wired `StaffShuttleOperationsService` to fail closed via `PendingBackendShuttleAdapter` in WordPress-hosted sessions while keeping local preview functional.
3. **Table ARIA & Keyboard Horizontal Scroll (`apps/admin/src/app/shared/components/data-table/data-table.component.ts`):**
   - *Finding:* Non-sortable `<th>` cells emitted `aria-sort="none"` and `.table-scroll` lacked keyboard scrollability on narrow viewports.
   - *Fix:* Restricted `aria-sort` to sortable columns (`col.sortable ? getAriaSort(col.key) : null`) and added `role="region"`, `[attr.aria-label]="caption()"`, and `tabindex="0"` to `.table-scroll`.
4. **Pagination Unique IDs, RTL Chevron Mirroring & Windowing (`apps/admin/src/app/shared/components/pagination/pagination.component.ts`):**
   - *Finding:* Hardcoded `id="admin-page-size"` risked duplicate DOM IDs; Previous/Next chevrons did not mirror under `dir="rtl"`; large `totalPages` rendered unbounded page buttons.
   - *Fix:* Assigned unique per-instance select IDs (`admin-page-size-N`), mirrored `.nav-chevron` under `:host-context([dir='rtl'])`, and added `buildPaginationTokens()` to window page buttons with `…` ellipses when `totalPages > 7`.
5. **Document Title & Screen-Reader Route Announcements (`apps/admin/src/app/app.component.ts`):**
   - *Finding:* Route transitions updated the top-bar heading without updating `document.title` or announcing navigation to assistive technology.
   - *Fix:* Synced `document.title = '<Route> · Airport Staff'` on `NavigationEnd` and added a polite `aria-live="polite"` route status region.
6. **Reduced Motion & Search Clear Overlap (`apps/admin/src/app/shared/components/state-panel/state-panel.component.ts`, `apps/admin/src/app/shared/components/search-filter-bar/search-filter-bar.component.ts`):**
   - *Finding:* Loading skeleton shimmer ignored `@media (prefers-reduced-motion: reduce)` and `.search-input` text overlapped `.clear-btn`.
   - *Fix:* Disabled shimmer animation under `prefers-reduced-motion: reduce` and increased `.search-input` `padding-inline-end` to `3.75rem`.

## Verification Evidence
| Check | Result |
| --- | --- |
| `npm run typecheck -w @airport/admin` | Pass (`ngc -p tsconfig.app.json --noEmit`) |
| `npm test` | Pass — 81/81 unit tests (includes 4 new ADM-010 regression tests in `scripts/adm-010-perf-a11y.test.mjs`) |
| `npm run build:admin` | Pass — Initial bundle reduced from `626.52 kB` → `287.48 kB` raw (`115.98 kB` → `75.95 kB` transfer) |
| `npm run test:admin:browser` | Pass — 3/3 (ADM-001/002/003) |
| Task-specific admin E2E suites (ADM-004 through ADM-010) | Pass — 7/7 including `scripts/adm-010-perf-a11y-browser.e2e.mjs` |
| CI workflow | Added `Run ADM-010 admin performance & accessibility regression tests` to `.github/workflows/ci.yml` while preserving all existing steps |
