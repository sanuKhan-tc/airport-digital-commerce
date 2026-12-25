# Verification log

## Integrated master — 2026-12-22

| Check | Result |
| --- | --- |
| WP-002 merge | Pass — [PR #6](https://github.com/sanuKhan-tc/airport-digital-commerce/pull/6), merge `54090c7` |
| FE-002 merge | Pass — [PR #5](https://github.com/sanuKhan-tc/airport-digital-commerce/pull/5), merge `3905878` |
| ADM-002 merge | Pass — [PR #4](https://github.com/sanuKhan-tc/airport-digital-commerce/pull/4), updated against both catalog merges, merge `b4b698c` |
| Chromium CI startup fix | Pass — [PR #7](https://github.com/sanuKhan-tc/airport-digital-commerce/pull/7), merge `53ff0b6`; headless DevTools startup wait increased to 30 seconds after intermittent 10-second timeouts |
| Storefront browser synchronization | Pass — [PR #9](https://github.com/sanuKhan-tc/airport-digital-commerce/pull/9), merge `73132a5`; waits for category results and retries transient page-context errors during navigation |
| Integrated GitHub Actions | Pass — [master run 51061716972](https://github.com/sanuKhan-tc/airport-digital-commerce/actions/runs/51061716972): PHP lint, Composer audit/validation/tests/standards, npm check/build, plugin packaging, admin browser tests and storefront browser tests |
| WordPress staging checks | Pending — deployment runbook still requires staging provisioning; no staging endpoint or WordPress environment variables are configured in the verification shell. The WP-002 local REST/product integration attempt timed out against XAMPP; rerun it after the site is responsive. |

## Initial scaffold

| Check | Result |
| --- | --- |
| npm ci | Pass on Node 24.24.0 |
| npm run check | Pass, both TypeScript checks and 2 Node tests |
| npm run build | Pass, Next.js and Angular production builds |
| npm run package:plugin | Pass, release archive created |
| Storefront HTTP smoke | Pass for English and Arabic placeholder routes on the final local build |
| npm audit --omit=dev | 0 reported vulnerabilities |
| npm audit | 4 moderate findings in the Faust CLI development dependency chain |
| PHP lint | Not run locally, PHP unavailable; configured in CI |
| WordPress integration | Pending staging environment |
| Figma storefront | Figma displayed a request-access screen |
| Figma admin | Dashboard overview inspected |

The full audit reports findings for @faustwp/cli, archiver, readdir-glob and minimatch. The suggested automatic fix downgrades the CLI across a major version. Keep the CLI in development dependencies, review upstream fixes and assess build-environment exposure before release. Audit results can change as advisories are updated.

No live WordPress, payment, booking or production deployment was tested.

## OPS-004 — WP Engine deployment readiness documentation

**Result: DOCUMENTATION REVIEW PASS; operational verification NOT VERIFIED.** The deployment runbook now contains a named environment/release gate table, a staging deployment sequence, secret inventory rules, smoke-test expectations, backup checkpoint requirements and a rollback procedure. It follows the project boundary that only custom plugin files and generated Angular assets are packaged; WordPress core and real secrets remain outside Git. It also records that no plugin-specific health endpoint exists and that CDN/header behavior, backup restore, capacity budgets and host runtime remain unverified.

The runbook was prepared from the latest `origin/master` commit `d2f1374` on 2026-12-23. The platform documentation confirms that a connected repository branch can trigger Headless Platform redeployment and that environment variable changes apply to later builds; this is why branch, environment and secret controls are explicit gates. Current guides reviewed: [deploy from an existing repository](https://developers.wpengine.com/docs/headless-platform/getting-started/deploy-from-existing-repo), [Headless environment variables](https://developers.wpengine.com/docs/headless-platform/platform-guides/environment-variables), and [WP Engine backup and restore](https://wpengine.com/support/restore/). Account-specific access, environment names, region, Node/PHP versions, connected branches, backup policy and restore procedure were not inspected.

No staging or production environment was accessed or changed. No deployment, backup, restore, environment setting, DNS or domain mapping was performed. `git diff --check` passed. The complete GitHub Validate workflow passed on [PR #39 run 51345242095](https://github.com/sanuKhan-tc/airport-digital-commerce/actions/runs/51345242095); this validates repository CI, not the unperformed WP Engine operational gates listed below.

| Gate | Status | Owner / next action |
| --- | --- | --- |
| WP Engine account, environment topology and least-privilege access | NOT VERIFIED | Platform owner: provide approved environment inventory and operator/approver roles. |
| Connected branch and auto-redeploy behavior | NOT VERIFIED | Platform owner: confirm the actual staging/production app branch mapping without changing it. |
| Runtime, build commands, ports and required values | NOT VERIFIED | Platform + Codex: compare the account configuration with the repository manifests and smoke-build staging. |
| Secret management, rotation and build-log redaction | NOT VERIFIED | Security + platform: approve storage/rotation procedure and verify server-only Faust key handling. |
| TLS, cache/CDN exclusions, response headers and health monitoring | NOT VERIFIED | Platform + security: provide edge configuration and approved probe/alert targets; the plugin has no dedicated health endpoint. |
| Backup retention, restore access and recovery test | NOT VERIFIED | Platform + operations: confirm current account policy and perform an authorized staging restore exercise. |
| Capacity budgets, observability and incident response | NOT VERIFIED | Operations + platform: approve service targets, dashboards, contacts and escalation. |
| Production release | NOT RUN | Human release owner: grant explicit approval only after every gate has evidence. |

## WP-001 — WordPress Plugin Foundation (`feature/wp-001-plugin-foundation`)

| Check | Result |
| --- | --- |
| PHP lint (PHP 8.2.12) | Pass for plugin entry point, source, and test fixtures |
| `composer test` (PHPUnit 10.5.67) | Pass, 14 tests and 43 assertions |
| `composer standards` (WordPress-Extra) | Pass |
| `composer validate --strict` | Pass |
| `composer audit --locked` | Pass, no advisories found |
| WordPress/WooCommerce staging integration | Pending; local XAMPP multisite evidence is recorded below |
| `npm ci`, `npm run check`, `npm run build`, `npm run package:plugin` (GitHub Actions, Node 24) | Pass, [CI run](https://github.com/sanuKhan-tc/airport-digital-commerce/actions/runs/51022526519) |

### Local XAMPP multisite

| Check | Result |
| --- | --- |
| Environment | Pass, PHP 8.2.12, [WordPress 7.2](https://wordpress.org/download/releases/), [WooCommerce 11.4.1](https://wordpress.org/plugins/woocommerce/), local multisite at `http://localhost:8080` |
| Plugin activation and child-site provisioning | Pass, Airport Commerce and WooCommerce network-active; child site `/airport-test/` created with a site-local audit table |
| Rewrite and REST authorization | Pass, `/app/staff/` returns the expected login redirect on main and child sites; unauthenticated staff REST requests return 401 on both |
| WooCommerce product save | Pass on child site, draft product saved with empty pickup reference, `_airport_site_id=2`, and one `product_saved` audit record |
| Rewrite refresh state | Pass, one-time pending option cleared on main and child sites after their route registration requests |

The local WordPress core lives under `C:\xampp\htdocs\airport-commerce-test` and is not tracked in Git. The plugin directory is junction-mapped to the repository plugin. Local admin credentials are stored outside the web root with an ACL restricted to the current user, SYSTEM, and local administrators.

## WP-002 — Catalog Contract and WooCommerce Backend Foundation (`feature/wp-002-catalog-foundation`)

| Check | Result |
| --- | --- |
| Branch base | Pass — based on `origin/master` at `2c95b3b0f813d9790acd12a7c39976c698f7864a` |
| Local schema inspection | Pass — XAMPP reports WordPress 7.2 and WooCommerce 11.4.1; WPGraphQL and WooGraphQL are absent; `product_cat` and `product_brand` are registered |
| GraphQL integration | Blocked by missing plugins/schema — no GraphQL operation or external field was invented; staff reads use versioned REST and WooCommerce CRUD |
| PHP lint | Pass — all 13 plugin PHP files, PHP 8.2.12 |
| `composer test` | Pass — 21 tests, 83 assertions; includes staff and product-object capability checks, child-site lookup, WooCommerce category query argument, variation, validation, safe error handling, price/stock and taxonomy cases |
| `composer standards` | Pass — WordPress-Extra |
| `composer validate --strict` | Pass |
| `composer audit --locked` | Pass — no advisories |
| `npm run check` | Pass — storefront and admin type checks; 14 Node tests |
| `npm run build` | Pass — Next.js and Angular production builds |
| `npm run test:admin:browser` | Pass — 1 browser test |
| `node scripts/verify-storefront-browser.mjs` | Pass — SEO, link, search, RTL and mobile menu checks; rerun passed after one transient browser assertion failure |
| `npm run package:plugin` | Pass — release archive contains catalog service, REST controller and Composer autoloader; Windows packaging now selects the native tar executable |
| Hosted GitHub Actions | Pass — [run 51052289963](https://github.com/sanuKhan-tc/airport-digital-commerce/actions/runs/51052289963), all checks green on rerun; the first attempt timed out waiting for Chromium DevTools during the admin browser test. GitHub also reports a non-blocking Node 20 deprecation warning for checkout/setup-node v4 |
| Live WP REST / WooCommerce product integration | Pending — WP-002 branch is not installed into XAMPP, and the local site REST/PHP bootstrap timed out during this run. The installed WooCommerce 11.4.1 source confirms `product_category_id` filters `product_cat` by `term_id`; rerun product-query integration after the local site is responsive |
| Staging | Pending — staging environment remains unavailable |
| Compliance and shared contract approval | Pending — airport-specific alcohol age, destination, customs and quantity policy; Gemini consumer review of catalog-v1 contract |

## ADM-001 — Angular Admin Foundation (`feature/adm-001-angular-shell`)

| Check | Result |
| --- | --- |
| Figma MCP inspection | Inspected Evaly `Dashboard` (`17:2902`), `Order Management` (`28:3067`), and `Menu` (`17:3827`) frames |
| `npm run check` (Node 26.5.0) | Pass — `@airport/storefront` + `@airport/admin` (`ngc`) typecheck and 8/8 Node tests (`scripts/airport.test.mjs`, `scripts/admin.test.mjs`) |
| `npm run build:admin` (Node 26.5.0) | Pass — Angular production build + `prepare-admin.mjs` asset rewrite (`337 kB` raw / `83.5 kB` transfer) |
| Headless Chrome visual & route verification | Pass — Verified rendered production bundle across `/app/staff/`, `/app/staff/orders`, `/app/staff/management/user`, `/app/staff/shuttle/routes`, and 390px mobile viewport against Evaly Figma layout |
| Security boundary check | Verified no `localStorage`/`sessionStorage` usage, WP REST nonce header boundary preserved, and synthetic-only mock datasets |
| Review fix regression suite (`npm test` + `npm run test:admin:browser`) | Pass — Verified mobile RTL drawer open/close geometry, `inert` closed drawer + Tab skip, modal focus trapping + inert background while open, Escape focus restoration, RTL Preview labeling (`lang="en"` preserved), and retail/shuttle-only mock scope; `test:admin:browser` runs explicitly after `npm run build` in CI without skipping |

## ADM-002 — Staff Catalog Read Management (`feature/adm-002-catalog-management`)

| Check | Result |
| --- | --- |
| `npm run typecheck -w @airport/admin` (Node 26.5.0) | Pass — Angular strict template & TypeScript compilation (`ngc -p tsconfig.app.json --noEmit`) |
| `npm test` (Node 26.5.0) | Pass — 17/17 tests including catalog adapter filtering, WP-002 payload validation, WP-001 metadata bounds, Zayed V2 token checks, and storage boundary checks |
| `npm run build:admin` (Node 26.5.0) | Pass — Angular production build + `prepare-admin.mjs` (`373.13 kB` raw / `90.93 kB` transfer) |
| `npm run test:admin:browser` (Node 26.5.0) | Pass — 2/2 headless Chrome E2E tests: preserved mobile RTL drawer focus containment + live WP-002 REST derivation from `data-session-url`, server-side pagination (`page=1` → `page=2`), numeric `/app/staff/products/:id` detail drawer with inert background landmarks & Tab trap, Escape focus restoration, and loading/empty/error/permission-unavailable states |

## ADM-003 — Staff Order Management (`feature/adm-003-order-management`)

| Check | Result |
| --- | --- |
| `npm run typecheck -w @airport/admin` (Node 26.5.0) | Pass — Angular strict template & TypeScript compilation (`ngc -p tsconfig.app.json --noEmit`) |
| `npm test` (Node 26.5.0) | Pass — 22/22 tests including WP-003 orders URL derivation, `OrderPage`/`StaffOrder` schema validation, status/search mock filtering, and PII/storage boundary checks |
| `npm run build:admin` (Node 26.5.0) | Pass — Angular production build + `prepare-admin.mjs` (`414.56 kB` raw / `96.19 kB` transfer) |
| `npm run test:admin:browser` (Node 26.5.0) | Pass — 3/3 headless Chrome E2E tests: mobile RTL drawer + catalog management + order management verified against exact WP-003 `orders-v1.yaml` fixtures (`id`, `number`, `createdAt`, `status`, `fulfillmentStatus`, `currency`, `total`, `lineItems`), `X-WP-Nonce` auth, status filter, `/app/staff/orders/3002` detail drawer with inert background & Tab trap, Escape focus restoration, 404 Not Found, and HTTP 403 Permission Denied |

## ADM-004 — Staff Users Management Foundation (`feature/adm-004-staff-users`)

Detailed verification evidence and required backend contract are recorded in [adm-004-staff-users.md](adm-004-staff-users.md).

## ADM-006 — Category Fulfillment Preview (`feature/adm-006-category-fulfillment`)

Detailed verification evidence and pending backend contract are recorded in [adm-006-category-fulfillment.md](adm-006-category-fulfillment.md).

## ADM-007 — Dashboard Reporting Foundation (`feature/adm-007-dashboard-reporting`)

Detailed verification evidence and pending backend contract are recorded in [adm-007-dashboard-reporting.md](adm-007-dashboard-reporting.md).

## ADM-008 — Transactions Reporting Preview (`feature/adm-008-transactions-reporting`)

Detailed verification evidence and pending backend contract are recorded in [adm-008-transactions-reporting.md](adm-008-transactions-reporting.md).

## ADM-009 — Promotions Management Preview (`feature/adm-009-promotions`)

Detailed verification evidence and pending backend contract are recorded in [adm-009-promotions-management.md](adm-009-promotions-management.md).

## ADM-010 — Admin Performance & Accessibility (`feature/adm-010-admin-perf-a11y`)

Detailed audit findings, before/after bundle measurements, and verification evidence are recorded in [adm-010-admin-perf-a11y.md](adm-010-admin-perf-a11y.md).

## ADM-011 — Integration Foundation (`feature/adm-011-integration-foundation`)

Detailed contract hardening, fail-closed boundary tests, and Phase 3–8 readiness/blocker status are recorded in [adm-011-integration-foundation.md](adm-011-integration-foundation.md).

## FE-001 — Storefront Design System and Homepage (`feature/fe-001-storefront-homepage`)

| Check | Result |
| --- | --- |
| Architecture compliance | Preserved Next.js Pages Router, `@faustwp/core` 4.1.2, and `@apollo/client` v3; removed conflicting App Router (`src/app/`), Apollo 4, checkout/account routes, and stray lockfiles |
| `npm run typecheck -w @airport/storefront` | Pass — 0 TypeScript errors |
| `npm run build -w @airport/storefront` | Pass — `next build --webpack` compiled in 4.6s, 6/6 static pages generated (`/`, `/[...wordpressNode]`, `/404`, `/api/faust/[[...route]]`) |
| `npm test` | Pass — 10/10 Node tests (`scripts/airport.test.mjs`, `scripts/admin.test.mjs`, `scripts/storefront.test.mjs`), verifying bilingual mock adapter, local `/assets/` disk presence, zero temporary Figma URLs, zero `next/navigation`, and zero browser storage |
| Production HTTP smoke (`next start -p 3101`) | Pass — `/` returned HTTP 200 (`dir="ltr"`, EN title) and `/ar` returned HTTP 200 (`dir="rtl"`, AR title) |
| Headless Edge visual verification | Pass — Captured and inspected desktop EN (`1440×1200`), desktop AR/RTL (`1440×1200`), and mobile EN (`390×900`) screenshots; added `<meta name="viewport">` in `_app.tsx` and `min-width: 0` grid guard after mobile inspection |
| Headless browser regression suite (`node scripts/verify-storefront-browser.mjs`) | Pass — Verified in live headless Edge (CDP) against production build: `noindex, nofollow` with no hardcoded canonical in mock mode, zero unimplemented internal links (all hash targets verified in DOM), search dialog `Tab`/`Shift+Tab` focus trap and `Escape` focus restoration, client-side `العربية` switch updating `html[dir="rtl"]`/`html[lang="ar"]` and localized Arabic services/pillars, and 390px mobile menu focus trap and restoration |
| Figma MCP live inspection | Blocked by Starter-plan monthly tool-call quota on `mW08CjFVgPzMLOBagV3Xpg`; sourced approved Zayed V2 tokens, fonts, and imagery from the user-extracted package |

## FE-002 — Zayed V2 Catalog and Product Details (`feature/fe-002-catalog-experience`)

| Check | Result |
| --- | --- |
| Figma MCP inspection (`mW08CjFVgPzMLOBagV3Xpg` / `2746:4037`) | Blocked by Starter-plan monthly tool-call quota; reused approved Zayed V2 tokens, fonts, and verified `/assets/shopping/` assets from `master` |
| `npm run typecheck -w @airport/storefront` | Pass — 0 TypeScript errors |
| `npm run build -w @airport/storefront` | Pass — `next build --webpack` compiled in 3.4s, 24/24 static Pages Router pages generated (`/`, `/shopping`, and 16 EN+AR `/shopping/product/[slug]` pages) |
| `npm test` | Pass — 15/15 Node tests (`scripts/airport.test.mjs`, `scripts/admin.test.mjs`, `scripts/storefront.test.mjs`), covering catalog category/brand filters, search, sorting, pagination, stock states, PDP lookup, gallery asset disk presence, and root-relative fragment links |
| `node scripts/verify-storefront-browser.mjs` | Pass — Verified in live headless Edge (CDP) against production build: `/shopping` `noindex, nofollow`, pagination (Page 1→2), Fragrance & Alcohol category filters, root-relative nested fragment link (`/#shuttle-services`), `/shopping/product/montblanc-star-oud` gallery thumbnail switching & stock state, alcohol PDP provisional mock 21+ notice, HTTP `404` + localized 404 page on `/shopping/product/does-not-exist`, `/ar/shopping` RTL, client-side EN→AR/RTL switch, and 390px mobile layout with zero horizontal overflow + focus traps |
| Boundary compliance | Pages Router + FaustWP + Apollo Client 3 preserved; mock pages remain `noindex, nofollow`; no cart, checkout, payment, booking, WordPress plugin, or Angular changes |

## WP-003 — Staff Order Read API (`feature/wp-003-staff-order-api`)

| Check | Result |
| --- | --- |
| PHP lint | Pass — all 15 plugin PHP files, PHP 8.2.12 |
| `composer test` | Pass — 28 tests, 138 assertions; regression coverage checks accepted native fulfillment filters, per-order collection authorization, authorized-only totals, and rejection before unsupported queries |
| `composer validate --strict` | Pass |
| `composer audit --locked` | Pass — no advisories |
| `composer standards` | Local Windows run blocked by CRLF line endings across tracked plugin PHP files; both new PHP source files pass targeted PHPCS. Hosted Linux CI remains the full WordPress-Extra standards check. |
| `npm run check` | Pass — storefront and admin TypeScript checks, 19 Node tests |
| `npm run build` | Pass — Next.js storefront and Angular admin production builds |
| `npm run test:admin:browser` | Pass — 2/2 browser tests |
| `node scripts/verify-storefront-browser.mjs` | Pass — storefront browser regression checks |
| `npm run package:plugin` | Pass — plugin release package created |
| Fulfillment query support | Verified against installed WooCommerce 11.4.1 source — both `WC_Order_Data_Store_CPT` and `OrdersTableDataStore` translate `fulfillment_status` through WooCommerce `FulfillmentUtils`; native `wc_get_orders()` filtering is used. The current developer query reference does not list this argument, so compatibility outside the verified implementation remains gated by WooCommerce's fulfillment utility. |
| Collection authorization and scale | Verified by unit test — each candidate order is checked with `edit_shop_order`; unauthorized orders are omitted and excluded from `total` / `totalPages`. The current exact-total contract requires scanning every matching order in 100-order batches on each request, so authorization work and query count grow linearly with the matching order set. This is unsuitable for high-volume sites. |
| Pagination follow-up | Before high-volume rollout, coordinate a versioned contract change with the admin client to use an opaque cursor and `hasMore` instead of exact `total` / `totalPages`. The server can then scan ordered candidate batches only until it has enough authorized orders for the requested page, while retaining per-order `edit_shop_order` checks. Validate cursor stability and behavior under concurrent order changes with HPOS integration tests. |
| Live WordPress/WooCommerce order integration | Pending — unauthenticated XAMPP REST probe timed out without a response; no staging endpoint is configured. Live HPOS behavior still needs request verification. |

## OPS-001 — WordPress Integration Verification (`test/ops-001-wordpress-integration`)

Evidence recorded 2026-12-23 against the local XAMPP install at `http://localhost:8080`. No settings were changed and no customer/payment data was read or written.

| Area | Result |
| --- | --- |
| Environment | PASS — WordPress 7.2 (database schema 64486), PHP 8.2.12, WooCommerce 11.4.1, MariaDB 10.4.32; WordPress Multisite with site IDs 1 (main) and 2 (`/airport-test/`). Airport Commerce 0.2.0 and WooCommerce are network-active. |
| Site configuration | PASS — `product_brand` is registered on both sites. HPOS is enabled on site 1 and disabled on site 2. Both sites have stored `/app/staff` rewrite rules. Existing sites only were inspected; no child site was created. |
| Staff route | PASS — anonymous requests to `/app/staff/` and `/airport-test/app/staff/` returned the WordPress login page (HTTP 200). This confirms the anonymous redirect-to-login behavior, not authenticated Angular boot or asset loading. |
| Anonymous REST security | FAIL on the currently installed merged-master plugin — 18/26 probes passed. All tested endpoints denied no-cookie requests on both sites. Missing-nonce errors from `/staff/me` and catalog endpoints lacked `private, no-store`; order endpoint errors had the headers. The OPS-001 branch adds one shared `rest_post_dispatch` filter and a PHPUnit regression test. The local XAMPP plugin junction still points at the pre-OPS-001 merged-master checkout, so this fix has not been live-installed or re-probed. |
| Nonce behavior | NOT VERIFIED — the probes sent no cookie with either no nonce or an invalid nonce. Valid-cookie/missing-nonce, invalid authenticated nonce and expired nonce behavior require an authorized synthetic staff session. |
| Staff Angular assets | NOT VERIFIED — unauthenticated requests stopped at the WordPress login page. |
| Product/catalog integration | NOT VERIFIED — no authenticated synthetic staff session was available for WooCommerce product creation, catalog REST, category/brand filtering, price, stock or variation checks. |
| Orders and HPOS | NOT VERIFIED — no authenticated synthetic order fixtures were used. HPOS is enabled on site 1 and disabled on site 2, but order collection/detail behavior, object permissions, pagination totals and cross-site order isolation were not exercised live. Per-order authorization and total filtering remain covered by PHPUnit tests. |
| Multisite provisioning and upgrade | NOT VERIFIED — existing child-site state and rewrites were read. New-site initialization and plugin upgrade behavior require a disposable local database/site clone; no upgrade or activation was performed on the existing site. |
| GraphQL discovery | PASS — WPGraphQL, FaustWP and WooGraphQL plugin directories are absent. No plugins were installed or activated; schema capabilities and fields are therefore unavailable to verify. |
| Repeatable probe | Added `npm run verify:wordpress:integration -- --base-url=http://localhost:8080 --child-prefix=/airport-test`. It performs anonymous staff-route, REST authorization and cache-header checks without credentials or writes. Current merged-master run result: 18 pass / 8 fail, matching the cache-header gap above. |
| Branch validation | PASS — `composer test` 29 tests / 142 assertions; `composer validate --strict`; `composer audit --locked` (no advisories); PHP lint; `npm run check` (24 tests); `npm run build` (Next.js storefront and Angular admin). Local `composer standards` remains blocked by tracked CRLF files on Windows; full hosted CI is required for WordPress-Extra standards evidence. |

### OPS-001 blockers and next actions

| Blocker | Owner | Next action |
| --- | --- | --- |
| Private cache headers missing on staff and catalog permission errors in the installed master plugin | Codex | Merge OPS-001 only after CI passes; then install the branch package into a disposable local clone and rerun the anonymous probe. No production/staging install. |
| No authenticated synthetic staff session or fixture IDs | Local WordPress administrator + Codex | Create a disposable test account with least-privilege staff and WooCommerce capabilities; rerun valid, missing, invalid and expired nonce, object-permission, CRUD and site-isolation checks. Keep credentials outside Git. |
| No disposable WordPress database clone | Local WordPress administrator + Codex | Clone the local multisite database and files, then test child-site provisioning and plugin upgrade against synthetic records only. |
| HPOS order path not exercised | Codex | Run synthetic order collection/detail tests on the clone with HPOS enabled, including authorized-only totals and performance measurements. |
| GraphQL plugins/schema absent | WordPress platform owner | Provide an authorized environment with installed target versions or sanitized schema artifacts; do not install plugins on shared staging for this task. |

## OPS-002 — Integration Verification (`test/ops-002-integration-verification`)

Evidence recorded 2026-12-23 from the latest `origin/master` (`3c7ab6ca2ce888392fccf5ef6cd67dad72894a44`). Environment discovery was read-only. The local XAMPP WordPress files identify WordPress 7.2 and WooCommerce 11.4.1, consistent with OPS-001. No records, settings, plugin state or database contents were changed or inspected.

Validation: `composer audit --locked`, `composer validate --strict`, `composer test` (35 tests / 183 assertions), and PHP lint passed locally. Local `composer standards` reports existing tracked CRLF line endings. `npm test` passed (77 tests); Windows `npm ci` hit `ENOTEMPTY` while removing `node_modules/lodash/fp`, so local build/package could not complete. Full hosted CI passed on [PR #34](https://github.com/sanuKhan-tc/airport-digital-commerce/actions/runs/51323612031), including standards, npm install/check/build, plugin packaging and all browser regression suites.

### PASS

| Check | Evidence |
| --- | --- |
| Environment identification | PHP CLI 8.2.12 and XAMPP WordPress 7.2 / WooCommerce 11.4.1 files found. OPS-001 previously recorded MariaDB 10.4.32, multisite sites 1 and 2, and HPOS enabled on site 1 / disabled on site 2; this task did not query current DB-backed state. |
| Cart and checkout domain validation | Existing deterministic PHPUnit coverage exercises airport isolation, empty carts, quantity and currency validation, booking hold references/expiry, changed prices, stable fingerprints across fresh quote timestamps, and idempotency conflicts. These are domain tests, not WordPress REST or persistence integration. |
| Reproducible anonymous probe | Existing `npm run verify:wordpress:integration -- --base-url=http://localhost:8080 --child-prefix=/airport-test` harness is available. It uses only anonymous GET requests and makes no writes. It did not complete because requests to the local WordPress install timed out. |

### FAIL

| Check | Evidence |
| --- | --- |
| Local WordPress HTTP/bootstrap availability | Anonymous route and REST probes timed out; a direct CLI `wp-load.php` bootstrap also timed out. The local Apache and MariaDB processes were present, but the WordPress environment did not answer. This blocks live integration testing; it is not evidence of an application authorization defect. |

### NOT VERIFIED

| Check | Missing evidence |
| --- | --- |
| Product and order reads | No authenticated synthetic staff session or product/order fixtures; catalog and order collection/detail endpoints were not exercised. |
| HPOS enabled and disabled | OPS-001 recorded both configurations on existing sites, but no authenticated order request was run in either configuration for this task. |
| Staff authentication and REST nonces | Missing, invalid, expired and valid nonce behavior with a logged-in synthetic user was not tested. |
| Cross-site isolation and object permissions | No two-site authenticated product/order requests or least-privilege/object-denial fixtures were exercised. |
| Plugin activation and upgrade | No activation, child-site provisioning, migration or upgrade was attempted. OPS-001 requires a disposable clone; this task did not establish that the existing local database is disposable. |
| Live cart/checkout | No live cart or checkout endpoints exist. Domain-only validation passed; provider-backed hold revalidation, persistence and payment are intentionally unavailable. |
| Provider and identity decisions | Booking provider semantics, staff/customer identity/session design, payment provider, reconciliation and operational policies remain unapproved and without integration credentials/contracts. |

### Reproduction and blockers

Run `composer test` in `plugins/airport-commerce` for deterministic domain and WordPress-mock tests. For live checks, first provide a responsive disposable multisite clone with synthetic-only records, a least-privilege staff test account, one authorized and one unauthorized order/product per site, and both HPOS configurations. Then run the anonymous probe above, add authenticated REST calls in a local-only harness using a cookie and REST nonce supplied through protected process environment (never command-line arguments or Git), and verify `Cache-Control: private, no-store` for successes and denials. Run activation and upgrade only on that disposable clone. Capture status codes, sanitized response keys, site IDs, capability outcomes and elapsed time without names, emails, addresses, tokens or payment data.

| Blocker | Owner | Next action |
| --- | --- | --- |
| Local XAMPP WordPress requests and CLI bootstrap time out | Local environment owner + Codex | Restore the disposable test site's database/bootstrap and HTTP health, then repeat probes; do not use shared staging as a substitute. |
| No authenticated synthetic fixtures/session | Local WordPress administrator + Codex | Provision a disposable test user and synthetic fixtures with narrowly scoped capabilities; provide no credentials in Git or chat logs. |
| Provider and identity contracts are unresolved | Operations, identity and provider owners | Approve contracts before enabling live booking, cart persistence or checkout/payment tests. |


## FE-003 — Public Catalog Integration Preparation (`feature/fe-003-live-catalog-adapter`)

| Check | Result |
| --- | --- |
| WPGraphQL / WooGraphQL schema evidence | Verified `apps/storefront/possibleTypes.json` is `{}` and `docs/contracts/catalog-v1.yaml` / `ADR 0004` confirm neither WPGraphQL nor WooGraphQL is installed in the local test environment. No GraphQL queries or field names were invented; live mode (`PendingGraphQLCatalogAdapter`) fails closed with `SCHEMA_NOT_VERIFIED` and integration plan is documented in `docs/contracts/public-catalog-graphql-plan.md` |
| `npm run typecheck -w @airport/storefront` | Pass — 0 TypeScript errors |
| `npm run build -w @airport/storefront` | Pass — `next build --webpack` compiled cleanly; `/shopping` uses server-side `getServerSideProps` delegating category/brand filters, search, sorting, and pagination directly to `PublicCatalogAdapter` with authoritative totals and facets |
| `npm test` | Pass — 21/21 Node tests (`scripts/airport.test.mjs`, `scripts/admin.test.mjs`, `scripts/storefront.test.mjs`), including FE-003 `MockPublicCatalogAdapter` authoritative price/availability contract tests, `PendingGraphQLCatalogAdapter` fail-closed tests, `withCatalogTimeout` timeout tests, and `UNAVAILABLE` error state tests |
| `node scripts/verify-storefront-browser.mjs` | Pass — Verified live headless Edge CDP regression suite across homepage, `/shopping`, `/shopping/product/[slug]`, HTTP 404 on unknown slugs, `/ar/shopping` RTL, EN→AR client switch, focus traps, and 390px mobile layout |
| Boundary compliance | Pages Router + FaustWP + Apollo Client 3 preserved; mock pages remain `noindex, nofollow`; no cart, checkout, payments, reservations, unapproved alcohol rules, Angular, or WordPress plugin modifications |

## FE-004 — Airport Shuttle Discovery (`feature/fe-004-shuttle-discovery`)

See dedicated verification record in [fe-004-shuttle-discovery.md](fe-004-shuttle-discovery.md) and assumptions in [shuttle-discovery-assumptions.md](../contracts/shuttle-discovery-assumptions.md).

## FE-005 — Airport Lounge Discovery (`feature/fe-005-lounge-discovery`)

Detailed verification evidence is recorded in [verification-fe-005.md](verification-fe-005.md) and integration gaps in [lounge-discovery-integration-gaps.md](../contracts/lounge-discovery-integration-gaps.md).

## FE-007 — Lounge Selection Preview (`feature/fe-007-lounge-selection`)

Detailed verification evidence is recorded in [verification-fe-007.md](verification-fe-007.md) and integration gaps in [lounge-selection-preview-gaps.md](../contracts/lounge-selection-preview-gaps.md).

## ADM-005 — Shuttle Operations Foundation (`feature/adm-005-shuttle-operations`)

See task-specific verification evidence in [adm-005-shuttle-operations-evidence.md](adm-005-shuttle-operations-evidence.md).

## WP-004 — Booking Contract Foundation

Draft-only contract and pure snapshot value objects. No endpoint is registered. Shuttle selection, lounge selection and staff fulfillment surfaces remain owned by FE-006, FE-007 and ADM-006 respectively; shared contract/docs edits should be rebased and reviewed by those PR owners. CI changes are coordinated through the existing workflow and do not alter frontend behavior.

`composer test`: 30 tests / 148 assertions. `composer validate --strict` and `composer audit --locked` pass. `npm run check`: pass, 39 tests. `npm run build`: pass, Next.js and Angular. Local `composer standards` is blocked by tracked CRLF line endings; hosted CI must provide the full standards result.

Pending Operations/provider approval: capacity fields and party rules, hold TTL and expiry release, cancellation eligibility, authoritative timezone, service eligibility, fare/tax composition, idempotency retention/replay behavior, and provider error mapping. No approved business rules are inferred by this draft.

## FE-006 — Shuttle Selection Preview (`feature/fe-006-shuttle-selection`)

See task-specific verification record in [fe-006-shuttle-selection.md](fe-006-shuttle-selection.md).

## WP-005 — Airport Cart Session Foundation

Draft contract and pure domain validation only. No session persistence, REST route, cart mutation, checkout, payment or live reservation is enabled. Provider-dependent service hold validation is fail-closed and requires approved WP-004 provider semantics. Session store, cookie lifetime, CSRF and idempotency-retention details remain deployment/platform decisions.

`composer test`: 31 tests / 153 assertions; `composer validate --strict` and `composer audit --locked` pass. Local `composer standards` is blocked by tracked CRLF line endings; hosted Validate workflow passed all checks on [PR #23](https://github.com/sanuKhan-tc/airport-digital-commerce/actions/runs/51274728416). `npm run check` passed (51 tests) and `npm run build` passed for Next.js storefront and Angular admin.

## WP-006 — Checkout Contract Foundation

Draft-only checkout contract and isolated `CheckoutAttempt` validation. It binds a cart to trusted airport scope, requires an idempotency key, and revalidates existing booking holds against one supplied clock. No route, order mutation, total calculation policy, payment callback or reconciliation job is enabled. Tax/fee/discount/rounding rules, identity, payment provider, idempotency storage and reconciliation ownership remain unresolved.

`composer test`: 33 tests / 162 assertions; `composer validate --strict` and `composer audit --locked` pass. Checkout attempts reject empty carts, airport mismatches, invalid idempotency keys and expired holds. Targeted PHPCS for `CheckoutAttempt.php` passes. Full local `composer standards` remains blocked by tracked CRLF line endings in existing plugin files. `npm run check`: pass, 59 tests; `npm run build`: pass for Next.js and Angular. Full hosted Validate CI, including Composer standards, packaging and browser regression suites, passed on [PR #26](https://github.com/sanuKhan-tc/airport-digital-commerce/actions/runs/51283514529). `npm ci` reports four moderate npm advisories; no dependency changes were made in this backend contract slice.

## WP-007 — Checkout Integration Readiness

Pure cart-to-checkout transition validates trusted airport scope, nonempty cart, current server prices/currencies, and hold expiry against a deterministic request clock. Provider-neutral idempotency storage and verified-payment reconciliation ports are defined without implementations. Synthetic tests cover changed prices, mixed currencies, cross-airport access, expiry and duplicate/replay/conflict behavior. OPS-001 has no authenticated live checkout or provider evidence; no persistence, endpoint or payment action is enabled.

## OPS-003 — Disposable Multisite Integration Harness

**Result: PASS** for the isolated Docker integration suite, run 2026-12-23 from `test/ops-003-disposable-multisite-harness` based on latest `origin/master` `24b6c9cca09c9018e5df300900f065a99ecf195c`. The disposable stack used WordPress 7.2 / PHP 8.2, WooCommerce 11.4.1 and MariaDB 11.4. It bound HTTP to loopback, used generated process-only passwords and synthetic products, orders and staff users, and removed its unique Compose project, containers, network and volumes in `finally`.

| Check | Result |
| --- | --- |
| Multisite install, network plugin activation, child-site provisioning and rewrite refresh | PASS — a new airport child site had pending rewrite refresh state before its first request; `/app/staff/` triggered the refresh, and the expected rewrite rule was present after the request. |
| Plugin schema/version upgrade behavior | PASS — on disposable synthetic data, a request advanced stored plugin and schema versions from simulated old values to current versions. |
| WooCommerce CRUD and protected catalog reads | PASS — synthetic simple and variable products, a variation, category, updated price and inventory were read through protected REST routes; category and brand collections returned successfully. WooCommerce correctly reduced stock for the synthetic order. |
| Orders and HPOS | PASS — order collection and detail returned minimal contract fields without customer/payment data. HPOS custom-table storage on the root site and legacy post storage on the child site both loaded synthetic orders. |
| Authentication, authorization and cache headers | PASS — valid cookie + REST nonce succeeded; missing, invalid and expired nonces were denied; a staff-capable user without product/order permissions was denied; successful and denied responses were private/no-store. |
| Airport/site isolation | PASS — root-site product and order IDs returned not found when requested from the child site; each site's own order was readable with authorized staff context. |
| Staff shell and Angular asset | PASS — `/app/staff/` served the packaged shell and its JavaScript asset over HTTP. |
| GraphQL availability | NOT VERIFIED beyond this disposable image — neither WPGraphQL nor WooGraphQL was installed in the harness; no schema or operations were created. |
| Shared staging / production | NOT RUN — no shared environment, settings or data were changed. |
| Booking, cart persistence and checkout/payment flows | NOT VERIFIED — these remain disabled pending provider, identity, security, Operations and commercial approvals. |

Reproduce with Docker Engine and Compose v2, Node 24 and the commands in [the OPS-003 harness README](../../tests/integration/ops-003/README.md). The harness uses a per-run random Compose project to prevent overlapping runs from deleting each other's resources. An available port can be supplied through `OPS003_PORT`.

Local `composer validate --strict`, `composer audit --locked` and `composer test` passed (35 tests, 183 assertions). The new PHP fixture passes targeted WordPress PHPCS and PHP lint. Full local `composer standards` reports pre-existing CRLF violations across tracked plugin PHP files on this Windows checkout; hosted Linux CI passed the repository-wide standards check. `npm run check` passed (83 tests), `npm run build` and `npm run package:plugin` passed, and all existing browser suites passed. One storefront browser run failed its search-dialog assertion, then passed when rerun alone. The disposable integration suite passed 13 checks locally and in [hosted Validate run 51342979437](https://github.com/sanuKhan-tc/airport-digital-commerce/actions/runs/51342979437). GitHub reports a Node.js 20 deprecation annotation for the existing `actions/checkout@v4` and `actions/setup-node@v4` actions; the job itself passed.

| Blocker | Owner | Next action |
| --- | --- | --- |
| Hosted CI and browser regression suite result | Codex | Open PR and inspect its Validate run; fix only regressions introduced by this change. |
| GraphQL schema unavailable in the disposable environment | API/platform owner | If GraphQL is selected, provide an authorized disposable site with the approved plugins and version; introspect and capture sanitized schema before writing operations. |
| Provider, identity, cart persistence, checkout and payment approvals | Operations, identity, security, Finance and provider owners | Approve contracts and provide disposable provider sandboxes before enabling Phase B–E integrations. |

## OPS-005 — GraphQL schema verification

**Result: HARNESS READY; actual GraphQL schema NOT VERIFIED.** PR #38 (OPS-003) and PR #39 (OPS-004) are merged: [#38](https://github.com/sanuKhan-tc/airport-digital-commerce/pull/38) at `e30abea2fbaa9382d74f228554bc3163d063b2be`, [#39](https://github.com/sanuKhan-tc/airport-digital-commerce/pull/39) at `efe4e37e74e68381211c8af34e6fe148d1cd454b`.

OPS-005 adds an optional version-pinned mode to the OPS-003 disposable Multisite harness. Exact WPGraphQL, FaustWP WordPress plugin and WooGraphQL versions must be supplied together; incomplete or non-exact values fail before Docker starts. If configured, WP-CLI installs and verifies those versions only in the disposable stack. The runner introspects the root and synthetic child-site GraphQL endpoints and can write a sanitized, filtered schema evidence file outside the repository. Its synthetic isolation probe is built at runtime only from the introspected product collection, pagination argument, connection shape and SKU field; no fixed catalog operation or unverified external field name is committed.

| Check | Result |
| --- | --- |
| PR #38 and #39 merged status | PASS — confirmed through GitHub PR metadata and current base commit. |
| OPS-005 harness and synthetic unit coverage | PASS — schema summarizer and exact-version preflight tests pass locally and run through `npm run check`. |
| Existing disposable WordPress/WooCommerce integration | PASS — `npm run test:wordpress:integration` passed 13 checks after Composer autoload and Angular assets were built. |
| Hosted GitHub Actions Validate | PASS — [PR #41 run 51773414136](https://github.com/sanuKhan-tc/airport-digital-commerce/actions/runs/51773414136), 3m23s. |
| Repository validation | `composer validate --strict`, `composer audit --locked`, `composer test` (35 tests / 183 assertions), `npm run check` (93 tests), `npm run build`, and `npm run package:plugin` passed. Local Windows `composer standards` reports pre-existing CRLF errors across tracked PHP files; Linux GitHub Validate remains the authoritative full standards check. `npm ci` reports four existing moderate npm advisories. |
| OPS-005 plugin-version preflight | BLOCKED as expected — schema mode stopped before Docker because no approved exact versions are recorded. |
| Approved GraphQL plugin versions | NOT VERIFIED — no approved version matrix was found. Public versions listed in the task note are candidates only. |
| Actual product, category, brand, price, inventory and pagination schema | NOT VERIFIED — no plugin versions were installed; see [OPS-005 harness instructions and blocker](ops-005-graphql-schema-verification.md). |
| GraphQL data isolation across child sites | NOT VERIFIED — the harness will query only introspected product collection/SKU fields after versions are approved. OPS-003's REST/data isolation evidence does not claim GraphQL data isolation. |
| Shared staging / production | NOT RUN. |

Blocker owner: Platform/API owner must approve plugin versions and source/license channel, including compatibility of WooGraphQL with the WordPress 7.2 / WooCommerce 11.4.1 disposable baseline. The existing `@faustwp/core` 4.1.2 pin is a separate JavaScript dependency. Codex's next action after approval is to run the isolated schema capture and attach sanitized evidence.

`composer test`: 35 tests / 183 assertions; `composer validate --strict` and `composer audit --locked` pass. Targeted PHPCS for new checkout classes passes; full local standards remains blocked by tracked CRLF line endings in existing plugin files. `npm run check`: pass, 70 tests; `npm run build`: pass for Next.js and Angular. These are deterministic domain tests, not authenticated WordPress/provider integration evidence.

## FE-008 — Mixed Cart Preview (`feature/fe-008-mixed-cart`)

See task-specific verification record in [fe-008-mixed-cart.md](fe-008-mixed-cart.md).

## FE-009 — Checkout Preview (`feature/fe-009-checkout-preview`)

See task-specific verification record in [fe-009-checkout-preview.md](fe-009-checkout-preview.md).

## FE-010 — Customer Account Foundation (`feature/fe-010-customer-account-foundation`)

Detailed verification evidence is recorded in [verification-fe-010.md](verification-fe-010.md) and integration gaps in [customer-account-integration-gaps.md](../contracts/customer-account-integration-gaps.md).

## FE-011 — Connected Commerce Journey (`feature/fe-011-commerce-journey`)

See task-specific verification record in [fe-011-commerce-journey.md](fe-011-commerce-journey.md).

## FE-012 — Commerce Journey Quality (`feature/fe-012-commerce-quality`)

See audit findings and verification record in [fe-012-commerce-quality.md](fe-012-commerce-quality.md).

## FE-013 — Storefront Integration Foundation (`feature/fe-013-integration-foundation`)

See audit, contract foundation, and Phase 3–8 blockers in [fe-013-integration-foundation.md](fe-013-integration-foundation.md).

## FE-014 — Live Catalog Adapter Preparation (`feature/fe-014-live-catalog-adapter`)

See schema-gated live catalog adapter, synthetic fixture verification, and OPS-005 dependency in [fe-014-live-catalog-adapter.md](fe-014-live-catalog-adapter.md).
