# Customer Account Foundation Integration Gaps (FE-010)

Status: **Synthetic customer account screens implemented under `/account/*`; live identity provider, server sessions, traveler profiles, and authoritative order/booking history remain pending Phase 5 backend contracts.**

## Scope Delivered in FE-010

- Synthetic Pages Router screens under `/account` (EN/LTR and `/ar/account` AR/RTL):
  - `/account` — Profile Overview
  - `/account/history` — Order & Booking History (Duty-Free Retail, Lounge, Shuttle filters + search + empty state)
  - `/account/preferences` — Language Preferences (EN/LTR ↔ AR/RTL via Next.js locale routing, zero browser storage)
  - `/account/login` — Sign In Preview (no real authentication or password collection)
  - `/account/register` — Registration Preview (no real account creation or traveler PII)
  - `/account/recover` — Password Recovery Preview (non-submitting preview guidance)
- Typed `CustomerAccountAdapter` (`apps/storefront/src/lib/adapters/account-adapter.ts`):
  - `MockCustomerAccountAdapter` (default) returning clearly labeled synthetic data with zero traveler PII.
  - `PendingLiveAccountAdapter` (`ACCOUNT_ADAPTER_MODE=live`) failing closed with `IDENTITY_CONTRACT_NOT_VERIFIED` without inventing GraphQL/REST identity endpoints.
- All account routes emit `noindex, nofollow` and `Cache-Control: private, no-store`, and write zero data to `localStorage`, `sessionStorage`, or cookies.

## Open Integration Gaps

| Area | Current State | Required Before Live Activation | Owner |
| --- | --- | --- | --- |
| **Customer Identity Provider & Server Sessions** | Synthetic preview notices only; password inputs disabled/omitted. | Approve customer identity provider, server-managed session cookies, CSRF protection, rate limits, and strict isolation from Faust editor authentication. | Human + Security + Codex |
| **Account Recovery & Verification** | Non-submitting preview message only. | Implement server-side non-enumerating recovery emails, short-lived single-use tokens, and abuse protection. | Codex + Security |
| **Saved Travelers, Addresses & Retention** | Excluded from FE-010 (no traveler PII or passport fields). | Obtain Legal & Security sign-off on data minimization, masking, passport handling (if ever approved), and retention schedules. | Legal + Security + Codex |
| **Authoritative Order & Booking History** | Synthetic preview records (`AUH-MOCK-*`). | Connect to authenticated server-side order & booking history APIs scoped to the active airport child site, with backend-authoritative return/cancellation/refund policies. | Codex + Operations |
| **Server-Persisted Locale Preferences** | Switches Next.js locale route without browser storage. | Persist customer language and supported currency preferences on the authenticated server profile in Phase 5. | Codex + Gemini |
