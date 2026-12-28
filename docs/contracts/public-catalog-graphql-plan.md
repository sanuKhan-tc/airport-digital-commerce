# Public Catalog GraphQL Integration Plan (FE-003)

Status: **Live integration pending verified WPGraphQL/WooGraphQL schema.**

## Verified Schema Evidence

1. `apps/storefront/possibleTypes.json` is currently `{}` — no live WPGraphQL/WooGraphQL schema has been introspected.
2. `docs/contracts/catalog-v1.yaml` (WP-002) defines capability-protected **staff REST** endpoints only and explicitly records that WPGraphQL and WooGraphQL are not installed in the available local test environment.
3. `docs/contracts/README.md` and `docs/decisions/0004-staff-catalog-contract.md` mandate that GraphQL operations must not be invented before installed plugin versions and introspected schemas are captured.

Accordingly, `apps/storefront/src/lib/adapters/public-catalog.ts` implements:
- `MockPublicCatalogAdapter` (`CATALOG_ADAPTER_MODE=mock`, default for local development and CI; keeps pages `noindex, nofollow`).
- `PendingGraphQLCatalogAdapter` (`CATALOG_ADAPTER_MODE=live`), which **fails closed** with typed error code `SCHEMA_NOT_VERIFIED` without issuing invented GraphQL queries.

OPS-005 adds a version-pinned disposable schema harness. It records field/type/argument signatures from the returned schema before constructing a synthetic product isolation probe from the exact introspected product connection, pagination argument, node shape and SKU field. The only fixed request is GraphQL's standard introspection query. Live catalog operations remain gated until the actual output is reviewed and approved.

## Required Public Catalog Capabilities & Domain Fields

Once WPGraphQL and WooGraphQL are installed on a target WordPress Multisite child site and introspected, the live `GraphQLPublicCatalogAdapter` (using Apollo Client 3 + FaustWP) will implement `PublicCatalogAdapter` with the following server-authoritative fields:

| Operation | Required Inputs | Required Authoritative Output Fields |
| --- | --- | --- |
| `listProducts` | `locale`, `category` (`product_cat` slug), `brand` (`product_brand` slug when registered), `q`, `sort`, `page`, `pageSize`, `timeoutMs` | `items[]` (see product fields below), `totalItems`, `page`, `pageSize`, `totalPages`, `availableBrands[]`, `categories[]` |
| `getProductBySlug` | `locale`, `slug`, `timeoutMs` | Single product or `null` (triggers HTTP 404 on `/shopping/product/[slug]`) |
| `listCategories` | `locale`, `timeoutMs` | `id`, `slug`, `label`, `description`, `image`, `count` (scoped to active child site) |
| `listBrands` | `locale`, `timeoutMs` | `id`, `slug`, `name`, `count`; returns `[]` cleanly if `product_brand` taxonomy is not registered |
| `getRelatedProducts` | `locale`, `product`, `limit`, `timeoutMs` | Bounded list of related products from the same category/child site |

### Product Fields Mapped to `AuthoritativeCatalogProduct`

- **Identity & taxonomy:** `id`, `slug`, `sku`, `name`, `brand`, `brandSlug`, `category`, `categoryLabel` (scoped strictly to the active child site ID).
- **Server-authoritative pricing (`priceSnapshot`):** `currency` (store currency code), `current`, `regular`, `sale` (nullable) — rendered directly from backend responses, never recomputed client-side.
- **Server-authoritative inventory (`availability`):** `status` (`in_stock` / `low_stock` / `out_of_stock` mapped from WooCommerce `instock` / `outofstock` / `onbackorder`), `quantity` (nullable), `managed`, `purchasable`.
- **Media & details:** `image`, `gallery[]`, `description`, `highlights[]`, `specs[]`, `collectionNote`.

## Activation Checklist for Live Integration

1. Install and activate approved versions of **WPGraphQL**, **FaustWP**, and **WooGraphQL** on the staging WordPress Multisite child site.
2. Run `npm run generate -w @airport/storefront` (`faust generatePossibleTypes`) against staging and commit the generated `apps/storefront/possibleTypes.json`.
3. Capture sanitized GraphQL schema evidence and approved field names in `docs/contracts/`.
4. Implement `GraphQLPublicCatalogAdapter` behind `PublicCatalogAdapter` using Apollo Client 3 (`@apollo/client` v3) with bounded `CATALOG_TIMEOUT_MS` and `AbortSignal`.
5. Verify EN/AR localization, ISR revalidation/cache invalidation, and `SITE_URL` canonical configuration before setting `CATALOG_ADAPTER_MODE=live`.

## Open Integration Gaps

- **WPGraphQL / WooGraphQL installation:** Not yet installed in local or staging environments.
- **Arabic localization tooling:** WPML / Polylang GraphQL schema extension is not yet chosen or verified.
- **Brand taxonomy:** `product_brand` registration varies by environment; adapter must tolerate an empty brand list.
- **Alcohol eligibility & compliance copy:** 21+ wording remains provisional mock content pending Legal and Operations approval and a backend policy contract.
- **Cart, checkout, and reservations:** Explicitly out of scope for FE-003 (scheduled for Phases 4–5).
