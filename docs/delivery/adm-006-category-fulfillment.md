# ADM-006 — Category Fulfillment Preview

## Scope & Implementation
- **Branch:** `feature/adm-006-category-fulfillment`
- **Routes:** `/app/staff/fulfillment` and deep-linked read-only detail `/app/staff/fulfillment/:id` (`fulfillmentRouteMatcher` in `apps/admin/src/app/app.routes.ts`)
- **Navigation:** Added `Fulfillment` under `Main Menu` in `apps/admin/src/app/core/navigation.config.ts`.
- **UI & Accessibility:**
  - Read-only category fulfillment work queues (`Duty Free Retail`, `Travel Retail`, `Airport Shuttle`) with 4-tile summary strip, queue tabs, search, separate WooCommerce Order Status and Proposed Fulfillment State filters, sortable paginated table, and Zayed V2 styling with RTL layout preview.
  - Accessible read-only `FulfillmentDetailDrawerComponent` (`role="dialog"`, `aria-modal="true"`, logical `inset-inline-end`, Tab/Shift+Tab focus trap, Escape dismissal, `ModalStateService` background `inert`, and `afterNextRender()` focus restoration).
  - Supports **loading**, **empty**, **error**, **not-found**, and **forbidden / fail-closed** states.

## Status Separation & Security Boundaries (ADR-0005)
- WooCommerce order status (`wooOrderStatus`) is displayed strictly separately from proposed airport category fulfillment states (`proposedFulfillmentState`) and is never mapped or conflated.
- No status mutations, refunds, payment changes, or invented role permissions are implemented.
- **Fail-closed in WordPress:** `resolveFulfillmentBoundary()` enforces fail-closed behavior whenever `data-session-url` or `data-rest-nonce` is present without an approved `data-fulfillment-url`, rendering zero mock rows.
- Clearly labeled synthetic preview data is served **only** outside WordPress (local preview).

## Pending Backend Contract (Live Mode)
When operations and backend contracts are approved, the WordPress plugin will inject `data-fulfillment-url` on `<airport-admin>` pointing to a capability-protected, child-site-scoped, `private, no-store` REST endpoint supporting:
- `GET {base}?page=&per_page=&search=&category_queue=&woo_order_status=&fulfillment_state=` → `FulfillmentPage`
- `GET {base}/{id}` → `FulfillmentWorkItem`

## Verification Evidence

| Check | Result |
| --- | --- |
| `npm run typecheck -w @airport/admin` (Node 26.5.0) | Pass — `ngc -p tsconfig.app.json --noEmit` |
| `npm test` (including `scripts/adm-006-fulfillment.test.mjs`) | Pass — validates fail-closed boundary, status separation, schema validation, queue filtering, zero PII, and zero browser storage |
| `npm run build:admin` (Node 26.5.0) | Pass — Angular production build + `prepare-admin.mjs` |
| `npm run test:admin:browser` | Pass — existing shared admin E2E suite preserved |
| `node --test scripts/adm-006-fulfillment-browser.e2e.mjs` | Pass — headless Chrome E2E verifying category queue filter, separate Woo/proposed status badges, RTL deep-link detail drawer (`/app/staff/fulfillment/6002`), inert background, Tab trap, Escape focus restoration, loading/empty/error/forbidden states, and fail-closed WordPress session (0 mock rows); wired in `.github/workflows/ci.yml` |
