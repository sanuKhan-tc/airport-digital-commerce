# Lounge Discovery Integration Gaps (FE-005)

Status: **Discovery UI implemented with clearly labeled synthetic data; live CMS, GraphQL, and Phase 4 booking/availability contracts pending.**

## Scope Delivered in FE-005

- Public lounge discovery directory at `/services/lounges` (EN/LTR and `/ar/services/lounges` AR/RTL).
- Lounge detail view at `/services/lounges/[slug]` (returning HTTP 404 for unknown slugs).
- Typed `LoungeDiscoveryAdapter` boundary (`apps/storefront/src/lib/adapters/lounge-adapter.ts`):
  - `MockLoungeDiscoveryAdapter` (`LOUNGE_ADAPTER_MODE=mock`, default) serving clearly labeled synthetic Zayed V2 lounge previews using local assets under `apps/storefront/public/assets/lounges/`.
  - `PendingLiveLoungeAdapter` (`LOUNGE_ADAPTER_MODE=live`) failing closed with `CONTRACT_NOT_VERIFIED` without inventing GraphQL fields or live availability endpoints.
- Search, travel zone (`departures`, `arrivals`, `transit`), concourse/location, and amenity filters delegated through the adapter via `getServerSideProps`.
- Loading, empty, error/timeout, and temporarily-unavailable lounge states.
- Mock pages enforce `noindex, nofollow` and `Cache-Control: private, no-store`.

## Open Integration Gaps

| Area | Current State | Required Before Live Activation | Owner |
| --- | --- | --- | --- |
| **Lounge CMS / GraphQL Schema** | `apps/storefront/possibleTypes.json` is `{}`; no WordPress custom post type or WPGraphQL schema exists for airport lounges. | Provision WordPress Multisite lounge CPT/taxonomies (zone, concourse, amenities), install WPGraphQL/FaustWP on staging, run `npm run generate -w @airport/storefront`, and review schema in `docs/contracts/`. | Codex + Gemini |
| **Bilingual Localization Tooling** | Synthetic EN/AR copy lives in `lounge-adapter.ts`. | Approve WordPress localization plugin (WPML/Polylang) and verify localized GraphQL fields and Arabic IA/navigation labels. | Human + Codex |
| **Live Capacity, Pricing & Reservations** | Explicitly excluded from FE-005; no booking, checkout, payments, or cart actions exist. | Approve Phase 4 booking engine contract (real-time slot availability, traveler inputs, reservation holds, expiry, and cancellation/refund policy) behind the server BFF. | Human + Codex |
| **Operational Status & Hours Authority** | Static synthetic opening hours and one synthetic `temporarily_unavailable` lounge (`diamond-transit-suite`). | Connect operational hours and refurbishment/closure status to airport operations feed or WordPress child-site authoritative records. | Operations + Codex |
| **Access Eligibility & Pass Programs** | Placeholder discovery notice only. | Confirm airline tier, lounge pass, and walk-in eligibility rules with Airport Operations and Legal. | Operations + Human |
| **Shared Navigation Entry** | Shared homepage and navigation files (`src/data/navigation.ts`) were intentionally left unmodified in FE-005. | Wire the primary navigation `Lounges` link to `/services/lounges` in a coordinated navigation update once approved. | Gemini + Human |
| **Production SEO & Canonical Domain** | Mock pages emit `noindex, nofollow` with no canonical URL. | Configure `SITE_URL` / `NEXT_PUBLIC_SITE_URL` per airport child-site domain and switch `LOUNGE_ADAPTER_MODE=live` only after live data verification. | Codex + Operations |
