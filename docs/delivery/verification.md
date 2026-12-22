# Verification log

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
