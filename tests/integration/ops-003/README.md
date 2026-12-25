# OPS-003 disposable WordPress integration test

This harness builds a throwaway WordPress Multisite with WooCommerce and the repository plugin. Docker volumes and a loopback-only HTTP port keep it separate from XAMPP, staging, production and the Git worktree. It creates only synthetic products, orders and staff users. The runner removes the named project and its volumes when it exits.

The test pins WordPress 7.2 / PHP 8.2, WooCommerce 11.4.1 and MariaDB 11.4. WordPress 7.2 and WooCommerce 11.4.1 are the latest stable releases verified on 2026-12-23 ([WordPress release](https://wordpress.org/documentation/wordpress-version/version-7-2/), [WooCommerce release](https://developer.woocommerce.com/2026/12/17/woocommerce-11-4-release-notes/)). Update these versions deliberately and rerun the suite when the supported matrix changes. No WPGraphQL or WooGraphQL plugin is installed by this harness.

## Run

Requirements: Docker Engine with Compose v2, Node 24, PHP 8.2 and Composer.

```sh
composer install --no-interaction --no-dev --optimize-autoloader --working-dir=plugins/airport-commerce
npm run build:admin
npm run package:plugin
npm run test:wordpress:integration
```

The runner provisions Multisite, installs and network-activates WooCommerce and Airport Commerce, creates an airport child site, and exercises `/app/staff/`, the admin asset, valid/missing/invalid/expired REST nonces, product/category/brand reads, variations, order collection/detail, object permissions, site isolation, HPOS on/off, activation, schema upgrade and per-site rewrite refresh. Test-only nonce lifetime changes live only in the mounted MU plugin inside this disposable stack.

`OPS003_PORT` may be set to a free loopback port (default `8183`). Passwords are generated per run in process environment variables; the test script does not print them or persist them to Git. The database is in the compose project's named Docker volume, which is removed in the runner's `finally` block.

The run is a compatibility/integration check, not a production deployment or approval of booking, identity, cart persistence or payment contracts. Provider-dependent operations remain disabled.
