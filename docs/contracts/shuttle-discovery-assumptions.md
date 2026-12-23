# Airport Shuttle Discovery — Assumptions & Backend Dependencies (FE-004)

Status: **Discovery UI implemented with synthetic mock data; live schedules, seat availability, reservations, and payments pending Phase 4 contracts.**

## Scope Delivered in FE-004

- `/services/shuttle` — Server-rendered (`getServerSideProps`) Airport Express shuttle discovery page backed by `ShuttleDiscoveryAdapter` (`apps/storefront/src/lib/adapters/shuttle-adapter.ts`).
- `/services/shuttle/[slug]` — Server-rendered route detail page with pickup/drop-off points, ordered stops, amenities, synthetic schedule preview table, indicative mock fare, and HTTP 404 for unknown slugs.
- Full English & Arabic (`dir="rtl"`) support, responsive desktop/tablet/mobile layouts, and `noindex, nofollow` + `Cache-Control: private, no-store` while mock data or errors are active.
- Homepage Airport Express CTA and shuttle cards wired directly to `/services/shuttle` and `/services/shuttle/[slug]`.

## Working Assumptions

1. **Synthetic schedules & indicative fares:** All route codes, departure times, boarding bays, and AED fares in `MockShuttleDiscoveryAdapter` are synthetic previews. They do **not** represent live operational timetables or seat availability.
2. **No reservations, cart, or payment:** Discovery pages intentionally omit booking CTAs, seat counters, and payment flows until Phase 4–5 backend contracts are approved.
3. **Fail-closed live mode:** Setting `SHUTTLE_ADAPTER_MODE=live` activates `PendingLiveShuttleAdapter`, which returns typed `CONTRACT_PENDING` errors rather than calling unverified endpoints.
4. **Shared navigation preserved:** FE-004 wires homepage Airport Express links only and avoids modifying shared header/footer navigation.

## Backend Dependencies Required for Live Integration (Phase 4)

| Dependency | Authority | Required Contract Details |
| --- | --- | --- |
| Shuttle route catalog | Backend shuttle service / WordPress child site | Airport-scoped route IDs, slugs, origin/destination labels (EN/AR), stops, boarding bays, operating hours, and active/suspended status |
| Live departure schedules & seat capacity | Enterprise booking/transport service (via BFF) | Real-time departure slots in airport local time (`Asia/Dubai`), authoritative seat availability, and hold expiry semantics |
| Authoritative fares & passenger classes | Backend pricing service | Currency, adult/child/round-trip fare rules, and tax/fee breakdown |
| Reservation & mixed-cart integration | Backend BFF + WooCommerce order orchestration | Idempotent seat hold, expiry recovery, mixed product+shuttle cart isolation per airport child site |
| Localization | CMS / translation service | Approved Arabic route names, stop labels, and operational notices |
