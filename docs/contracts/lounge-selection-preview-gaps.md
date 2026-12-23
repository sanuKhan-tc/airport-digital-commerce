# Lounge Selection Preview Integration Gaps (FE-007)

Status: **Synthetic preview journey implemented on lounge detail; live capacity, eligibility, reservation holds, and checkout remain pending Phase 4–5 backend contracts.**

## Scope Delivered in FE-007

- Interactive synthetic preview journey starting directly from lounge detail (`/services/lounges/[slug]` and `/ar/services/lounges/[slug]`) via the `Preview visit options` anchor and inline `LoungeSelectionPreview` experience.
- Visit date picker (`YYYY-MM-DD`, validated for calendar validity, non-past dates, and 180-day preview horizon) and keyboard-accessible party size steppers (adults 1–8, children 0–6, total guests capped at 8).
- Typed `LoungeSelectionPreviewAdapter` (`apps/storefront/src/lib/adapters/lounge-selection-adapter.ts`):
  - `MockLoungeSelectionPreviewAdapter` (default) returning clearly labeled synthetic visit options (`standard-3h`, `extended-6h`, `family-bundle`, `quiet-suite`), unavailable option rules, and indicative AED estimates.
  - `PendingLiveLoungeSelectionAdapter` (`LOUNGE_SELECTION_ADAPTER_MODE=live`) failing closed with `CONTRACT_NOT_VERIFIED` without inventing GraphQL or REST booking endpoints.
- Explicit handling for unavailable options, temporarily unavailable lounges, invalid dates, loading, error, and timeout states (with retry recovery).
- Full EN/AR localization, RTL support, keyboard operability, mobile 390px layout, and `noindex, nofollow` on mock pages.
- Zero real bookings, eligibility decisions, cart mutations, payments, or passport collection.

## Open Integration Gaps

| Area | Current State | Required Before Live Activation | Owner |
| --- | --- | --- | --- |
| **Live Slot Capacity & Holds** | Synthetic visit options (`preview_available` / `unavailable`) with static rules. | Approve Phase 4 booking engine contract for real-time slot capacity, temporary holds, and hold expiry behind the server commerce BFF. | Human + Codex |
| **Authoritative Pricing & Currency** | Indicative synthetic AED amounts only. | Return server-authoritative pricing snapshots per airport child site, stay duration, and passenger category from the backend booking service. | Operations + Codex |
| **Eligibility & Partner Rules** | Explicitly excluded; no airline tier, membership, or flight validation occurs. | Define backend eligibility evaluation contract (flight/airline/card/pass validation) without exposing business rules client-side. | Operations + Codex |
| **Mixed Cart & Checkout Integration** | Explicitly excluded from FE-007. | Wire confirmed lounge slot selections into the airport-scoped mixed cart and single-checkout flow in Phases 4–5. | Codex + Gemini |
| **Traveler Data & Privacy** | No passenger names, flight numbers, or passport details collected. | Obtain legal and security sign-off on minimum traveler inputs, server-only storage, and retention policy before collecting traveler details. | Legal + Security + Codex |
