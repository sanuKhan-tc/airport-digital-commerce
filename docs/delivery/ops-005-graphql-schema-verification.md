# OPS-005 — GraphQL schema verification

**Status: HARNESS READY; live schema verification NOT VERIFIED.**

## Base and prerequisites

- Branch: `feature/ops-005-graphql-schema-verification`
- Base: `origin/master` at `efe4e37e74e68381211c8af34e6fe148d1cd454b`
- Disposable base image: WordPress 7.2 / PHP 8.2, WooCommerce 11.4.1, MariaDB 11.4, inherited from OPS-003.
- Runtime: Docker Engine with Compose v2, Node 24, PHP 8.2 and Composer.

The OPS-003 WordPress/WooCommerce integration suite is unchanged in its default mode. OPS-005 runs that same isolated multisite with three additional plugins installed at exact versions supplied by the operator. Plugin downloads, activation and synthetic data remain inside the uniquely named Compose project. Volumes are removed in the runner's `finally` block.

No approved version matrix was found in the project documents or repository. `@faustwp/core` 4.1.2 is pinned in the storefront, but that is the JavaScript package and does not approve the WordPress plugin version. Public registry pages currently list WPGraphQL 2.32.0, the FaustWP WordPress plugin 1.9.1, and WPGraphQL for WooCommerce 1.0.3; those are discovery candidates only, not project approvals. The WooGraphQL plugin readme lists WordPress 7.0 as tested, while this harness baseline is WordPress 7.2, so platform approval must also confirm the intended compatibility target. [WPGraphQL plugin](https://wordpress.org/plugins/wp-graphql/), [FaustWP plugin](https://wordpress.org/plugins/faustwp/), [WooGraphQL readme](https://github.com/wp-graphql/wp-graphql-woocommerce/blob/develop/README.txt)

## Run after platform approval

In PowerShell, set the exact approved plugin versions and choose a new evidence path outside the repository:

```powershell
$env:OPS005_WPGRAPHQL_VERSION = '<approved exact version>'
$env:OPS005_FAUSTWP_VERSION = '<approved exact version>'
$env:OPS005_WOOGRAPHQL_VERSION = '<approved exact version>'
$env:OPS005_EVIDENCE_PATH = 'C:\temp\ops-005-schema-evidence.json'
npm run test:wordpress:graphql
```

The runner rejects partial or non-exact version configuration before starting Docker. WP-CLI verifies the installed versions after install. The schema check sends the GraphQL standard introspection request to the main and synthetic child-site endpoints. It reports product, category, brand, price, inventory and pagination capabilities, plus category/brand filter input fields when exposed. Missing brand support is recorded as unavailable rather than treated as an error because `product_brand` registration is optional. After introspection confirms the product collection, first-page argument, connection shape and SKU field, the harness constructs a synthetic product isolation query from those returned names and verifies that each site sees only its own seeded SKU.

The JSON evidence contains the test platform versions, approved plugin versions, site paths, a SHA-256 hash of each introspected schema, and filtered type/field/argument signatures for the catalog capabilities. It omits hostnames, credentials, customer data and the full schema. The destination must not already exist; use a fresh path for each run.

## Current results and limits

| Check | Result | Evidence |
| --- | --- | --- |
| PR #38 / OPS-003 merge state | PASS | PR #38 merged 2026-12-25 at `e30abea2fbaa9382d74f228554bc3163d063b2be`. |
| PR #39 / OPS-004 merge state | PASS | PR #39 merged 2026-12-25 at `efe4e37e74e68381211c8af34e6fe148d1cd454b` (current base). |
| Repeatable isolated multisite harness | PASS | `npm run test:wordpress:integration`: 13 checks passed, including multisite rewrites, activation/upgrade, synthetic product/order reads, HPOS on/off, auth, nonce behavior and airport isolation. |
| Composer | PASS except local standards line endings | `composer validate --strict`, `composer audit --locked` and `composer test` passed (35 tests, 183 assertions). Local `composer standards` fails on existing tracked CRLF endings across plugin PHP files on Windows; no plugin PHP was changed. |
| npm | PASS | `npm run check` passed (93 tests); `npm run build` and `npm run package:plugin` passed. `npm ci` reported the existing 4 moderate npm audit advisories. |
| OPS-005 approved-version preflight | BLOCKED as expected | `npm run test:wordpress:graphql` exited before Docker because approved WPGraphQL, FaustWP WordPress plugin and WooGraphQL versions are not recorded. |
| Actual WPGraphQL, FaustWP and WooGraphQL versions | NOT VERIFIED | No approved version matrix is recorded. No GraphQL plugin was installed or activated for this task. |
| Product/category/brand/price/inventory/pagination schema capabilities | NOT VERIFIED | Requires approved versions and the live disposable schema output. No fixed catalog operation or unverified external field name is committed; the runtime isolation probe uses names returned by introspection. |
| GraphQL data-level child-site isolation | NOT VERIFIED | The version-pinned runner will construct a synthetic SKU query only from introspected fields and test both site directions. No GraphQL plugin version was installed for this run. |
| Shared staging or production | NOT RUN | No shared WordPress environment was accessed or changed. |

## Blocker and owner

**Blocker:** Platform/API owner must approve exact WPGraphQL, FaustWP WordPress plugin and WooGraphQL versions, the WooGraphQL source/license channel, and compatibility with the project's WordPress/WooCommerce baseline. The existing Node package pin for `@faustwp/core` does not settle the WordPress plugin pin.

**Next action:** Platform/API owner records the approved values in the repository's supported environment matrix. Codex runs the version-pinned harness, reviews the sanitized output, and updates the public catalog plan and contract only with fields present in that captured schema. If WooGraphQL is not approved for WordPress 7.2, the owner also selects a compatible disposable WordPress baseline before schema verification.

## Automated coverage

`scripts/graphql-schema.test.mjs` tests exact-version preflight, schema capability extraction, pagination signatures and an unregistered brand taxonomy. These tests use synthetic introspection fixtures and are unit coverage only; they do not count as live GraphQL verification. They run through the repository's existing `npm test` / `npm run check` CI step.
