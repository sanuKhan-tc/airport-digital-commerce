# FE-008 — Mixed Cart Preview Verification Record

- **Branch:** `feature/fe-008-mixed-cart`
- **Base:** `master` (`1aaf10e`)
- **Related contracts:** [booking-v1.yaml](../contracts/booking-v1.yaml), [shuttle-discovery-assumptions.md](../contracts/shuttle-discovery-assumptions.md)

## Implemented Scope

- **Typed Mixed Cart Preview Adapter (`apps/storefront/src/lib/adapters/mixed-cart-adapter.ts`):**
  - Supports mixed `product`, `shuttle`, and `lounge` line items with per-item quantity bounds, `preview_available` / `preview_unavailable` / `preview_expired` statuses, indicative subtotal computation excluding blocked items, single-airport isolation (`switchAirportContext` resets to empty; `addPreviewItem` rejects cross-airport items with `AIRPORT_MISMATCH`), and `withMixedCartTimeout` with `AbortSignal` cleanup.
  - `PendingLiveMixedCartAdapter` fails closed with `CONTRACT_PENDING` pending **WP-005** backend contracts.
- **Mixed Cart Preview Page & UI (`apps/storefront/src/pages/cart.tsx`, `apps/storefront/src/components/storefront/MixedCartPreview.tsx`, `apps/storefront/src/components/storefront/MixedCartPreview.module.scss`):**
  - Server-rendered `/cart` route (`getServerSideProps`) with `Cache-Control: private, no-store` and `noindex, nofollow`.
  - In-memory React state only: zero browser storage, zero cookies, zero passenger PII, zero real checkout/holds/payments.
  - Single-airport scope bar (`AUH` / `AAN` preview switch), quantity stepper + numeric input with validation, per-item remove, 1-click blocked-item cleanup, indicative summary breakdown, empty state with recovery & browse links, timeout/error state with retry, full EN/AR copy, RTL layout, and 390px mobile responsiveness.

## Verification Results

| Check | Result |
| --- | --- |
| `npm run typecheck -w @airport/storefront` | Pass — 0 TypeScript errors |
| `npm run build -w @airport/storefront` | Pass — `next build --webpack` compiled cleanly (`ƒ /cart`) |
| `npm test` | Pass — includes `scripts/fe-008-mixed-cart.test.mjs` (mixed totals, quantity validation, blocked cleanup, single-airport isolation, live fail-closed pending WP-005, timeout, and zero-storage/no-PII/noindex guards) |
| `node scripts/verify-mixed-cart-browser.mjs` | Pass — wired into `.github/workflows/ci.yml` after `npm run build` reusing `CHROME_PATH` with explicit missing-browser and missing-`.next/BUILD_ID` guards; verifies `noindex, nofollow`, zero storage writes, product+shuttle+lounge items, qty update (`460 → 880` AED), blocked-item removal, single-airport isolation reset & restore, timeout + retry recovery, AR/RTL (`/ar/cart`), and 390px mobile zero overflow |
| Boundary compliance | Pages Router + FaustWP + Apollo Client 3 preserved; no real checkout, holds, payments, passenger PII, shared token edits, shared nav edits, Angular edits, or WordPress plugin edits |
