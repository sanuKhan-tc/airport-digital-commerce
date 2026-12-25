# FE-014 — Live Catalog Adapter Preparation

- **Branch:** `feature/fe-014-live-catalog-adapter`
- **Base commit:** `efe4e37` (`origin/master`)
- **Scope:** Storefront only (`apps/storefront`), tests (`scripts/`), CI wiring (`.github/workflows/ci.yml`), and delivery documentation (`docs/delivery/`). No Angular or WordPress plugin files were modified.

## Summary of Changes

1. **Typed Live Catalog Mapper (`apps/storefront/src/lib/adapters/live-catalog-mapper.ts`)**
   - `isVerifiedCatalogSchemaEvidence()` enforces an explicit schema-verification gate requiring both `verifiedByOps005 === true` and non-empty `possibleTypes` entries (`apps/storefront/possibleTypes.json` remains `{}`).
   - `mapVerifiedCatalogRecordToProduct()` and `mapVerifiedCatalogPage()` enforce strict `airportSiteId` isolation (failing closed to `null` if any record belongs to another airport site), authoritative ISO currency & price parsing, WooCommerce stock status mapping (`instock` / `outofstock` / `onbackorder` + `manageStock` thresholds), and safe image URL validation (allowing only `/assets/` or `https://`, rejecting temporary `figma.com` URLs).
2. **Schema-Gated Live Catalog Adapter (`apps/storefront/src/lib/adapters/live-catalog-adapter.ts`)**
   - Defines `VerifiedCatalogTransport` as the Apollo Client 3 / FaustWP integration boundary without inventing any GraphQL queries or field names.
   - `LivePublicCatalogAdapter` implements `PublicCatalogAdapter` (`mode = 'live'`) and fails closed with `SCHEMA_NOT_VERIFIED` (`retryable: false`) unless both OPS-005 schema evidence and a verified transport are supplied.
   - Preserves bounded timeouts, `AbortSignal` propagation and listener cleanup in `finally`, safe error classification, and unknown-slug `{ ok: true, data: null }` mapping (preserving HTTP `404` on `/shopping/product/[slug]`).
3. **Public Catalog Factory Wiring (`apps/storefront/src/lib/adapters/public-catalog.ts`)**
   - `createPublicCatalogAdapter('live')` now instantiates `LivePublicCatalogAdapter` with unverified `{}` schema evidence and `transport: null`, keeping live mode fail-closed while preserving mock mode for local development.
4. **Tests & CI**
   - Unit tests (`scripts/fe-014-live-catalog-adapter.test.mjs`) using clearly labeled **synthetic schema fixtures** (not live WordPress evidence) covering schema gating, EN/AR mapping, unknown-slug `null` (`404`), airport isolation, safe image/price validation, timeout/cancellation, and zero-invented-GraphQL guardrails.
   - Browser regression suite (`scripts/verify-live-catalog-prep-browser.mjs`, ports `3119`/`3120`, CDP `9240`) wired into `.github/workflows/ci.yml` alongside all 20 existing browser suites (21 total).

## Dependency on OPS-005 (Blocking Live GraphQL Operations)

Per `docs/contracts/public-catalog-graphql-plan.md`, `AGENTS.md`, and `docs/decisions/0004-staff-catalog-contract.md`, **no WPGraphQL/WooGraphQL queries (`gql\``) or field names were invented in FE-014** because `apps/storefront/possibleTypes.json` is `{}` and OPS-005 has not yet delivered verified schema evidence.

| Dependency | Owner | Required Evidence Before Enabling Live Queries |
| --- | --- | --- |
| WPGraphQL & WooGraphQL plugin versions | Platform / OPS-005 | Approved versions installed in an authorized disposable/staging multisite environment |
| Sanitized schema introspection & `possibleTypes.json` | OPS-005 + Codex | Committed `apps/storefront/possibleTypes.json` and verified field names for products, prices, stock, `product_cat`, `product_brand`, and airport scoping |
| Arabic localization strategy | Codex + Operations | Confirmed WordPress multilingual plugin/taxonomy mapping for `en` and `ar` GraphQL queries |
| Alcohol compliance policy | Legal + Operations | Approved eligibility/disclaimer rules before replacing provisional mock copy |

## Verification

- `npm run typecheck -w @airport/storefront` — Pass (`tsc --noEmit`)
- `npm run build -w @airport/storefront` — Pass (`next build --webpack`, all 22 static + dynamic Pages Router routes built cleanly)
- `npm test` — Pass (98/98 tests including all FE-014 synthetic schema fixture tests and preserved FE-003 live fail-closed tests)
- `node scripts/verify-live-catalog-prep-browser.mjs` — Pass (EN/AR mock catalog, RTL, HTTP 404 unknown slugs, and live-mode fail-closed `noindex` + zero fake items verified in headless browser)
- GitHub Actions `Validate` — Pending PR push
