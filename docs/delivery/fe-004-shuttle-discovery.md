# FE-004 — Airport Shuttle Discovery Verification Record

- **Branch:** `feature/fe-004-shuttle-discovery`
- **Design reference:** [Zayed V2](https://www.figma.com/design/mW08CjFVgPzMLOBagV3Xpg/Zayed-V2--Copy-?node-id=2746-4037) (reused existing Zayed V2 components and design tokens; shared tokens unmodified)
- **Assumptions & backend dependencies:** [shuttle-discovery-assumptions.md](../contracts/shuttle-discovery-assumptions.md)

## Implemented Scope

- `/services/shuttle` (`apps/storefront/src/pages/services/shuttle/index.tsx`): SSR (`getServerSideProps`) shuttle route discovery with Zayed V2 route cards, region pills, travel direction filter, debounced search, synthetic schedule preview slots, indicative mock fares, loading/empty/error/timeout states, EN/AR + RTL, and `noindex, nofollow`.
- `/services/shuttle/[slug]` (`apps/storefront/src/pages/services/shuttle/[slug].tsx`): SSR route detail page with breadcrumb, schedule preview table, pickup/drop-off points, ordered stops, amenities, synthetic disclaimer (no live seat availability claims), and HTTP `404` on unknown slugs.
- Typed adapter (`apps/storefront/src/lib/adapters/shuttle-adapter.ts`): `MockShuttleDiscoveryAdapter` (default) + `PendingLiveShuttleAdapter` (fails closed with `CONTRACT_PENDING`) + bounded `withShuttleTimeout` with `AbortSignal` cleanup in `finally`.
- Homepage Airport Express CTA and shuttle cards wired to `/services/shuttle` and `/services/shuttle/[slug]` without modifying shared navigation, design tokens, Angular, or WordPress plugins.

## Verification Results

| Check | Result |
| --- | --- |
| `npm run typecheck -w @airport/storefront` | Pass — 0 TypeScript errors |
| `npm run build -w @airport/storefront` | Pass — `next build --webpack` compiled cleanly (`ƒ /services/shuttle`, `ƒ /services/shuttle/[slug]`) |
| `npm test` | Pass — includes task-specific `scripts/fe-004-shuttle.test.mjs` (adapter filtering, search, detail lookup, fail-closed live mode, timeout & abort cleanup, `noindex`/`404` guards) |
| `node scripts/verify-shuttle-browser.mjs` | Pass — wired into `.github/workflows/ci.yml` after `npm run build` reusing `CHROME_PATH` with explicit missing-browser and missing-`.next/BUILD_ID` guards; verifies Homepage CTA → `/services/shuttle`, Dubai region filter, `/services/shuttle/auh-dubai-ibn-battuta` schedule table & disclaimer, HTTP `404` on unknown slug, `/ar/services/shuttle` RTL, and 390px mobile zero overflow |
| `node scripts/verify-storefront-browser.mjs` | Pass — shared storefront regression runner remains green |
| Boundary compliance | Pages Router + FaustWP + Apollo Client 3 preserved; no reservations, cart, payment, live seat claims, shared token edits, shared nav edits, WordPress plugin edits, or Angular edits |
