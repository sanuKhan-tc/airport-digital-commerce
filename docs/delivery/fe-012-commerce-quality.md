# FE-012 — Commerce Journey Quality Audit & Verification Record

- **Branch:** `feature/fe-012-commerce-quality`
- **Base:** `master` (`3c7ab6c`)

## Audit Findings & Fixes (FE-001–FE-011)

| Area | Actual Finding | Fix Applied |
| --- | --- | --- |
| Keyboard navigation & focus restoration | Transitioning Checkout steps (1→2→3 / Back), triggering Checkout validation errors, generating a Shuttle indicative summary, or clearing the Mixed Cart dropped keyboard focus to `document.body`. | Added `tabIndex={-1}` + refs in `CheckoutPreview.tsx`, `ShuttleSelectionPreview.tsx`, and `MixedCartPreview.tsx` to move focus cleanly to active step headings, validation alerts, summary headings, and empty cart containers. |
| Accessibility of selection controls | Checkout Step 2 terminal collection desk options used `aria-pressed` buttons without `radiogroup`/`radio` semantics or arrow-key navigation. | Upgraded Step 2 desk options to `role="radiogroup"` / `role="radio"` / `aria-checked` with `ArrowUp`/`ArrowDown`/`ArrowLeft`/`ArrowRight` keyboard navigation. |
| EN/AR & RTL consistency | Switching EN ↔ AR after adding user items to the in-memory cart left stale English/Arabic `kindLabel`, `statusLabel`, and `unitLabel` badges on line items. | Re-localized `kindLabel`, `statusLabel`, and `unitLabel` dynamically in `buildMixedCartSnapshot(locale, ...)` (`mixed-cart-adapter.ts`). |
| Mobile overflow & responsive layouts | Shared `button-styles.ts` used fixed heights (`h-9`/`h-11`) without `max-w-full`, risking vertical clipping or horizontal overflow when long EN/AR labels wrap on 390px screens. | Switched to `min-h-*` with vertical padding and `max-w-full` in `button-styles.ts`. |
| Rendering performance | `_app.tsx` keyed `<Component>` on full `router.asPath`, causing full-page unmount/remount on query-param filter changes (`/shopping?category=...`, `/services/shuttle?region=...`). | Keyed `<Component>` on `${locale}:${router.asPath.split('?')[0]}` so dynamic route/locale changes reset cleanly while filter query updates preserve DOM & focus. |

## Verification Results

| Check | Result |
| --- | --- |
| `npm run typecheck -w @airport/storefront` | Pass — 0 TypeScript errors |
| `npm run build -w @airport/storefront` | Pass — `next build --webpack` compiled cleanly |
| `npm test` | Pass — includes `scripts/fe-012-commerce-quality.test.mjs` |
| `node scripts/verify-commerce-quality-browser.mjs` | Pass — wired into `.github/workflows/ci.yml` preserving all 16 existing browser suites (17 total); verifies Checkout/Shuttle/Cart focus management, ArrowDown radio selection, EN→AR user-added badge re-localization, and an 8-route 390px mobile + `noindex, nofollow` + zero-storage sweep |
| Boundary compliance | Synthetic-only behavior, `noindex, nofollow`, zero browser storage, Pages Router, FaustWP, and Apollo Client 3 preserved |
