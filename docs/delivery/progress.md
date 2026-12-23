# Progress register

| Item | Status | Evidence |
| --- | --- | --- |
| P0-01 Monorepo and dependencies | Implemented | Root workspace and package lock |
| P0-02 Storefront scaffold | Implemented | apps/storefront |
| P0-03 Angular shell and staff route | Implemented | apps/admin and plugin mount |
| ADM-001 Angular Admin Foundation | Implemented | `feature/adm-001-angular-shell`: reusable standalone UI components, 7 staff routes, WP REST nonce session adapter, tests and build verified |
| ADM-002 Staff Catalog Read Management | Implemented | `feature/adm-002-catalog-management`: Zayed V2 branded catalog view, search/category/brand/stock filters, sortable paginated table, deep-linked read-only detail drawer, typed WP-002 adapter, loading/empty/error/permission-unavailable states, unit & browser E2E verified |
| ADM-003 Staff Order Management | Implemented | `feature/adm-003-order-management`: read-only order queue & `/app/staff/orders/:id` detail drawer, WP-003 ready typed REST adapter, search/status/sort/pagination, loading/empty/error/not-found/permission-denied states, inert modal focus management, unit & browser E2E verified |
| ADM-004 Staff Users Management Foundation | Implemented | `feature/adm-004-staff-users`: read-only `/app/staff/management/user` & `:id` drawer, fail-closed WP boundary, synthetic preview mocks; see [adm-004-staff-users.md](adm-004-staff-users.md) |
| ADM-006 Category Fulfillment Preview | Implemented | `feature/adm-006-category-fulfillment`: read-only `/app/staff/fulfillment` & `:id` category work queues, separate Woo/proposed status badges, fail-closed WP boundary; see [adm-006-category-fulfillment.md](adm-006-category-fulfillment.md) |
| ADM-007 Dashboard Reporting Foundation | Implemented | `feature/adm-007-dashboard-reporting`: upgraded `/app/staff/` synthetic/proposed KPI cards, date range filters, trend chart + accessible data tables, fail-closed WP boundary; see [adm-007-dashboard-reporting.md](adm-007-dashboard-reporting.md) |
| ADM-005 Shuttle Operations Foundation | Implemented | `feature/adm-005-shuttle-operations`: read-only routes, schedules & vehicles tables, search/filter/sort/pagination, accessible detail drawers, synthetic datasets & typed read-only adapter (`PendingBackendShuttleAdapter` fail-closed), loading/empty/error/permission states, Zayed V2 RTL, contract plan & [evidence](adm-005-shuttle-operations-evidence.md) |
| P0-04 WordPress capability boundary | Implemented, staging verification pending | plugins/airport-commerce |
| P0-05 Architecture and delivery documentation | Implemented | docs/ |
| P0-06 Automated checks | Implemented | scripts/ and CI workflow |
| FE-001 Storefront Design System and Homepage | Accepted | [PR #3](https://github.com/sanuKhan-tc/airport-digital-commerce/pull/3) merged (`5b33ffd`), CI verified |
| FE-002 Zayed V2 Catalog and Product Details | Accepted | [PR #5](https://github.com/sanuKhan-tc/airport-digital-commerce/pull/5) merged, CI verified |
| FE-003 Public Catalog Integration Preparation | Implemented (live GraphQL pending schema) | `feature/fe-003-live-catalog-adapter`: typed `PublicCatalogAdapter` boundary with authoritative price/availability snapshots, bounded timeout & error/unavailable states, `PendingGraphQLCatalogAdapter` failing closed without invented queries, documented schema plan (`docs/contracts/public-catalog-graphql-plan.md`), 21/21 unit tests + browser regression suite + build verified |
| FE-004 Airport Shuttle Discovery | Implemented (synthetic preview) | `feature/fe-004-shuttle-discovery`: `/services/shuttle` & `/services/shuttle/[slug]` SSR discovery views, typed `ShuttleDiscoveryAdapter`, EN/AR + RTL, evidence in [fe-004-shuttle-discovery.md](fe-004-shuttle-discovery.md) |
| FE-005 Airport Lounge Discovery | Implemented (synthetic preview; live contracts pending) | `feature/fe-005-lounge-discovery`: `/services/lounges` & `/services/lounges/[slug]` (HTTP 404 on unknown slug), responsive Zayed V2 cards, search + zone/concourse/amenity filters, EN/AR + RTL, typed `LoungeDiscoveryAdapter` failing closed in live mode, loading/empty/error/unavailable states, `noindex, nofollow`, [integration gaps](../contracts/lounge-discovery-integration-gaps.md), [verification evidence](verification-fe-005.md) |
| FE-006 Shuttle Selection Preview | Implemented (synthetic in-memory preview) | `feature/fe-006-shuttle-selection`: route-detail selection preview (direction, mock departures, 1–6 passenger count, indicative summary, timeout/unavailable/validation states, EN/AR + RTL, page-memory only), evidence in [fe-006-shuttle-selection.md](fe-006-shuttle-selection.md) |
| FE-007 Lounge Selection Preview | Implemented (synthetic preview; live contracts pending) | `feature/fe-007-lounge-selection`: lounge-detail preview journey with visit date & party size controls, mock visit options & indicative summary, unavailable/invalid/loading/error/timeout states, typed `LoungeSelectionPreviewAdapter` failing closed in live mode, EN/AR + RTL, keyboard & mobile 390px verified, `noindex, nofollow`, [integration gaps](../contracts/lounge-selection-preview-gaps.md), [verification evidence](verification-fe-007.md) |
| FE-008 Mixed Cart Preview | Implemented (synthetic in-memory preview; live pending WP-005) | `feature/fe-008-mixed-cart`: `/cart` mixed product/shuttle/lounge preview, quantity/remove controls, indicative totals, unavailable/expired states, single-airport isolation, EN/AR + RTL, `noindex, nofollow`, evidence in [fe-008-mixed-cart.md](fe-008-mixed-cart.md) |
| FE-009 Checkout Preview | Implemented (synthetic in-memory preview; no real payment/booking) | `feature/fe-009-checkout-preview`: `/checkout` 3-step synthetic order review, expired hold & unavailable recovery, non-sensitive collection preferences, mock confirmation, EN/AR + RTL, `noindex, nofollow`, `private, no-store`, evidence in [fe-009-checkout-preview.md](fe-009-checkout-preview.md) |
| P1-01 Storefront design access | In progress | Copied Zayed V2 link updated; delivered Zayed V2 assets integrated into FE-001; live Figma MCP inspection still gated by Starter-plan quota |
| P1-02 Hosting and domain configuration | Pending | WP Engine account configuration required |
| P1-03 Integration contracts | Pending | Schema and provider decisions required |
| P1-04 Staff role matrix | Pending | Operations approval required |
| WP-001 WordPress plugin foundation | Implemented | [PR #2](https://github.com/sanuKhan-tc/airport-digital-commerce/pull/2), local XAMPP multisite verified, staging pending |
| WP-002 Catalog Contract and WooCommerce Backend Foundation | Implemented | [PR #6](https://github.com/sanuKhan-tc/airport-digital-commerce/pull/6) merged; protected WooCommerce CRUD read service, catalog contract and PHPUnit coverage. Live REST/WooCommerce integration, staging, GraphQL schema and compliance policy remain pending in [verification](verification.md#wp-002--catalog-contract-and-woocommerce-backend-foundation) |
| WP-003 Staff Order Read API | Implemented; live WooCommerce/HPOS verification pending | Merged [PR #13](https://github.com/sanuKhan-tc/airport-digital-commerce/pull/13); protected HPOS-aware WooCommerce CRUD read endpoints, per-order authorization, and [verification evidence](verification.md#wp-003--staff-order-read-api) |
| OPS-001 WordPress Integration Verification | In progress — partial local evidence; authenticated checks blocked | [OPS-001 verification](verification.md#ops-001--wordpress-integration-verification): local XAMPP environment discovered, read-only multisite/GraphQL inspection and anonymous REST/cache probes recorded; authorized session, synthetic CRUD/order fixtures, HPOS and disposable upgrade checks remain pending |
| WP-004 Booking Contract Foundation | In progress; provider and Operations decisions pending | Draft [booking-v1](../contracts/booking-v1.yaml); no live routes, payment or booking mutations enabled |
| WP-005 Airport Cart Session Foundation | In progress; session provider decisions pending | Draft [cart-v1](../contracts/cart-v1.yaml), server-scoped domain models and validation tests; no live session/cart endpoints |
| WP-006 Checkout Contract Foundation | In progress; identity, provider and security decisions pending | Draft [checkout-v1](../contracts/checkout-v1.yaml), isolated checkout attempt validation and PHPUnit coverage; no live checkout/payment routes |

## Verification log

Record command, environment, result and PR or CI link for each change. Initial local validation results are recorded in docs/delivery/verification.md.

## Update procedure

Use Pending, In progress, Blocked, Implemented or Accepted. Accepted requires review evidence and acceptance criteria. Record blockers with an owner and next action. Move completed tasks only after review.
