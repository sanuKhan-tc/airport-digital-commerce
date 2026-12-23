# ADM-009 — Promotions Management Preview

## Scope
Adds a read-only synthetic promotions and coupon management preview at `/app/staff/promotions` (and deep-linked `/app/staff/promotions/:id`) in the Angular staff application:

- Synthetic promotions & coupons table (`apps/admin/src/app/features/promotions/promotions.page.ts`) with Zayed V2 styling, RTL Preview support, sortable columns, and pagination.
- Search, promotion status tabs (`all` / `active` / `scheduled` / `paused` / `expired` / `draft`), schedule window presets (`all` / `active_now` / `upcoming` / `expired_window`), custom UTC date range overlap inputs, and channel scope filter.
- Accessible read-only detail drawer (`apps/admin/src/app/features/promotions/promotion-detail-drawer.component.ts`) with modal focus trap, Escape dismissal, `inert` background containment (`[attr.inert]` + `ModalStateService.setPageModalOpen`), and focus restoration on close.
- Explicit UI states: `loading`, `empty`, `error`, `not-found` (deep link), and `forbidden` (`Permission unavailable`).
- Zero coupon creation, zero real cart discount application, zero permission changes, zero live mutations, zero PII, and zero browser storage.

## Fail-Closed Boundary & Pending Backend Contract
- `resolvePromotionsBoundary()` in `apps/admin/src/app/core/promotions.adapter.ts` serves synthetic preview rows **only** outside WordPress.
- Inside any WordPress-hosted session (`data-session-url` or `data-rest-nonce` present) where `data-promotions-url` is absent, the service fails closed (`PromotionsUnavailableError` -> `Permission unavailable`) and renders zero synthetic rows.
- Live integration requires:
  1. Commercial and operations approval of coupon/promotion eligibility, stacking, and staff capability rules.
  2. Codex backend REST contract injected via `data-promotions-url` (e.g., `GET /wp-json/airport-commerce/v1/staff/promotions` and `GET /wp-json/airport-commerce/v1/staff/promotions/{id}`) authenticated via same-origin cookie + `X-WP-Nonce` with `Cache-Control: private, no-store`.

### Expected Read-Only Payload Shape (`PromotionsPage` / `StaffPromotion`)
```json
{
  "items": [
    {
      "id": 8101,
      "code": "SYNTH-DF15",
      "name": "Winter Fragrance Duty Free Preview",
      "promotionType": "percentage_discount",
      "discountLabel": "15% off (Synthetic)",
      "status": "active",
      "channelScope": "Duty Free",
      "minSpendCurrency": "AED",
      "minSpendAmount": 350.0,
      "redemptionCount": 142,
      "redemptionLimit": 500,
      "startsAt": "2026-12-01T00:00:00Z",
      "endsAt": "2026-12-31T23:59:59Z",
      "stackable": false,
      "governanceNote": "Synthetic campaign preview.",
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
| `npm test` (Node 26.5.0) | Pass (includes 4 new ADM-009 unit/boundary tests in `scripts/adm-009-promotions.test.mjs`) |
| `npm run build:admin` (Node 26.5.0) | Pass (Angular production build + `prepare-admin.mjs`) |
| `npm run test:admin:browser` | Pass — 3/3 preserved shared admin browser E2E tests |
| `node --test scripts/adm-009-promotions-browser.e2e.mjs` | Pass — 1/1 headless Chrome CDP E2E (filters, RTL drawer + inert focus trap + Escape focus restore, loading/empty/error/forbidden states, WP fail-closed) |
| CI workflow | Added `Run ADM-009 promotions management browser regression tests` to `.github/workflows/ci.yml` after build without modifying existing suites |
