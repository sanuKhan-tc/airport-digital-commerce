# FE-010 Verification Evidence — Customer Account Foundation

Branch: `feature/fe-010-customer-account-foundation`

## Implemented Scope

- Synthetic Pages Router account screens under `/account/*` (EN/LTR and `/ar/account/*` AR/RTL):
  - `/account` — Profile Overview
  - `/account/history` — Order & Booking History (Duty-Free, Lounge, Shuttle filters, search, empty state)
  - `/account/preferences` — Language Preferences (EN/LTR ↔ AR/RTL via Next.js locale routing, zero browser storage)
  - `/account/login` — Sign In Preview (no real auth or password inputs)
  - `/account/register` — Registration Preview (no real account creation or traveler PII)
  - `/account/recover` — Password Recovery Preview (non-submitting preview guidance)
- Typed `CustomerAccountAdapter` (`apps/storefront/src/lib/adapters/account-adapter.ts`):
  - `MockCustomerAccountAdapter` (default) returning clearly labeled bilingual synthetic data.
  - `PendingLiveAccountAdapter` (`ACCOUNT_ADAPTER_MODE=live`) failing closed with `IDENTITY_CONTRACT_NOT_VERIFIED`.
- All account routes emit `noindex, nofollow` and `Cache-Control: private, no-store`, and never write to `localStorage`, `sessionStorage`, or cookies.
- Integration gaps documented in [customer-account-integration-gaps.md](../contracts/customer-account-integration-gaps.md).

## Verification Results

| Check | Result |
| --- | --- |
| `npm run typecheck -w @airport/storefront` | Pass — 0 TypeScript errors |
| `npm run build -w @airport/storefront` | Pass — `next build --webpack` compiled cleanly; all 6 `/account*` routes built as dynamic Pages Router routes |
| `npm test` | Pass — 63/63 Node tests (including `scripts/account-foundation.test.mjs` covering both `mock` and fail-closed `live` modes) |
| `node scripts/verify-account-browser.mjs` | Pass — Verified mock mode previews (profile overview, login/register/recover previews, history filters & empty state, EN→AR/RTL language switching) AND live mode (`ACCOUNT_ADAPTER_MODE=live`) fail-closed enforcement across all 6 routes without exposing mock UI or mock success, plus `Cache-Control: private, no-store`, `noindex, nofollow`, zero password inputs, zero browser storage, and 390px mobile zero horizontal overflow |
| GitHub Actions CI (`.github/workflows/ci.yml`) | Runs `node scripts/verify-account-browser.mjs` after `npm run build`, reusing configured Chromium/`CHROME_PATH` and preserving all existing browser suites |

## Scope Boundaries Verified

- Preserved Next.js Pages Router, `@faustwp/core`, and `@apollo/client` v3.
- No real authentication, passwords, traveler PII, passport fields, browser storage, or invented GraphQL/REST identity endpoints.
- Owned account feature files only; zero changes to shared design tokens, homepage, navigation, catalog, shuttle, lounge, cart, Angular admin, or WordPress plugins.
