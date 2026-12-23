# FE-006 — Shuttle Selection Preview Verification Record

- **Branch:** `feature/fe-006-shuttle-selection`
- **Base:** `master` (`0431fb9`)
- **Related assumptions:** [shuttle-discovery-assumptions.md](../contracts/shuttle-discovery-assumptions.md)

## Implemented Scope

- **Typed Adapter Extensions (`apps/storefront/src/lib/adapters/shuttle-adapter.ts`):**
  - Added `getSelectionDepartures(...)`, `buildSelectionSummary(...)`, `getSupportedSelectionDirections(...)`, and `validateShuttlePassengerCount(...)` (`MIN_PREVIEW_PASSENGERS = 1`, `MAX_PREVIEW_PASSENGERS = 6`).
  - `MockShuttleDiscoveryAdapter` serves synthetic departures (including deterministic `preview_unavailable` slots and empty schedules for `unavailable_preview` routes), swaps pickup/drop-off for return (`to_airport`) selections on bidirectional routes, computes indicative totals, and enforces `withShuttleTimeout` + `AbortSignal` cleanup.
  - `PendingLiveShuttleAdapter` fails closed with `CONTRACT_PENDING`.
- **Shuttle Selection Preview UI (`apps/storefront/src/components/storefront/ShuttleSelectionPreview.tsx` + `apps/storefront/src/pages/services/shuttle/[slug].tsx`):**
  - Embedded directly into the existing `/services/shuttle/[slug]` route detail page with an in-page jump link (`#shuttle-selection-preview`).
  - Supports direction selection, mock departure selection, keyboard-accessible passenger stepper + numeric input with inline validation (`role="alert"`, `aria-invalid`), unavailable departure alerts, timeout/unavailable error handling with retry, and a clearly labeled indicative summary.
  - Keeps all selection state strictly in React component memory (zero `localStorage`, `sessionStorage`, cookies, or passenger PII inputs).
  - Full EN/AR copy, RTL layout, and 390px mobile responsiveness using existing Zayed V2 components and CSS custom properties.

## Verification Results

| Check | Result |
| --- | --- |
| `npm run typecheck -w @airport/storefront` | Pass — 0 TypeScript errors |
| `npm run build -w @airport/storefront` | Pass — `next build --webpack` compiled cleanly |
| `npm test` | Pass — includes `scripts/fe-006-shuttle-selection.test.mjs` (directions, passenger bounds, EN/AR summary calculation, unavailable slot & invalid input rejection, live fail-closed, timeout, and no-storage/no-PII source guards) |
| `node scripts/verify-shuttle-selection-browser.mjs` | Pass — wired into `.github/workflows/ci.yml` after `npm run build` reusing `CHROME_PATH` with explicit missing-browser and missing-`.next/BUILD_ID` guards; verifies `noindex, nofollow`, zero storage writes, direction switching, unavailable departure alert, invalid passenger validation, indicative summary (`3 × 20 = 60 AED`), unavailable route empty state, timeout + retry recovery, AR/RTL, and 390px mobile zero overflow |
| Boundary compliance | Pages Router + FaustWP + Apollo Client 3 preserved; no real reservations, holds, payments, cart, passenger PII, live capacity claims, shared token edits, shared nav edits, Angular edits, or WordPress plugin edits |
