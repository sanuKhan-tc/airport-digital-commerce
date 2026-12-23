# ADM-008 — Transactions Reporting Preview

## Scope
Upgrades the Angular staff admin shell with a read-only synthetic transactions reporting preview at `/app/staff/transactions` (and deep-linked `/app/staff/transactions/:id`):

- Synthetic transactions table (`apps/admin/src/app/features/transactions/transactions.page.ts`) with Zayed V2 styling, RTL Preview support, sortable columns, and pagination.
- Search, UTC date range (`all` / `7d` / `14d` / `30d` presets + custom `From`/`To` dates), Payment Status tabs, and WooCommerce Order Status filter.
- Accessible read-only detail drawer (`apps/admin/src/app/features/transactions/transaction-detail-drawer.component.ts`) with modal focus trap, Escape dismissal, `inert` background containment (`[attr.inert]` + `ModalStateService.setPageModalOpen`), and focus restoration on close.
- Explicit UI states: `loading`, `empty`, `error`, `not-found` (deep link), and `forbidden` (`Permission unavailable`).
- Strict separation between **Payment Status (Provider)** and **Order Status (WooCommerce)** in both the table and the detail drawer.
- Zero payment credentials (no PAN, CVV, auth tokens), zero refunds/captures/voids/mutations, zero PII, and zero browser storage (`localStorage`/`sessionStorage`).

## Fail-Closed Boundary & Pending Backend Contract
- `resolveTransactionsBoundary()` in `apps/admin/src/app/core/transactions.adapter.ts` serves synthetic preview rows **only** outside WordPress.
- Inside any WordPress-hosted session (`data-session-url` or `data-rest-nonce` present) where `data-transactions-url` is absent, the service fails closed (`TransactionsUnavailableError` -> `Permission unavailable`) and renders zero synthetic rows.
- Live integration requires:
  1. Operations approval of staff reporting capabilities and role matrix (no permissions invented in Angular).
  2. Approved payment provider & webhook reconciliation contract (Codex backend).
  3. Versioned WordPress REST endpoints injected via `data-transactions-url` (e.g., `GET /wp-json/airport-commerce/v1/staff/transactions` and `GET /wp-json/airport-commerce/v1/staff/transactions/{id}`) authenticated via same-origin cookie + `X-WP-Nonce` with `Cache-Control: private, no-store`.

### Expected Read-Only Payload Shape (`TransactionsPage` / `StaffTransaction`)
```json
{
  "items": [
    {
      "id": 9401,
      "transactionRef": "TXN-AUH-2026-9401",
      "orderId": 4101,
      "orderNumber": "AUH-2026-4101",
      "paymentStatus": "captured",
      "orderStatus": "processing",
      "reconciliationState": "matched",
      "currency": "AED",
      "grossAmount": 640.0,
      "netAmount": 626.4,
      "paymentMethodLabel": "Card Network (Synthetic)",
      "providerLabel": "Pending Provider Contract",
      "channelScope": "Duty Free",
      "createdAt": "2026-12-23T08:15:00Z",
      "settledAt": "2026-12-23T08:18:00Z",
      "airportSiteId": 1
    }
  ],
  "page": 1,
  "perPage": 6,
  "total": 12,
  "totalPages": 2
}
```

## Verification Evidence
| Check | Result |
| --- | --- |
| `npm run typecheck -w @airport/admin` (Node 26.5.0) | Pass (`ngc -p tsconfig.app.json --noEmit`) |
| `npm test` (Node 26.5.0) | Pass — 63/63 tests (includes 4 new ADM-008 unit/boundary tests in `scripts/adm-008-transactions.test.mjs`) |
| `npm run build:admin` (Node 26.5.0) | Pass (`585.31 kB` raw / `112.43 kB` transfer) |
| `npm run test:admin:browser` | Pass — 3/3 preserved shared admin browser E2E tests |
| `node --test scripts/adm-008-transactions-browser.e2e.mjs` | Pass — 1/1 headless Chrome CDP E2E (filters, RTL drawer + inert focus trap + Escape focus restore, loading/empty/error/forbidden states, WP fail-closed) |
| CI workflow | Added `Run ADM-008 transactions reporting browser regression tests` to `.github/workflows/ci.yml` after build without modifying existing suites |
