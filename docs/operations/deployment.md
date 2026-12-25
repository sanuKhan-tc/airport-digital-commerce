# Deployment runbook

## Environments

Provision separate development, staging and production WordPress Multisite environments and corresponding WP Engine Headless Node applications. Confirm the WP Engine account supports the selected topology and Node version. Configure one child site per airport and approved domain mapping.

## WordPress prerequisites

Install licensed, compatible versions of WooCommerce, WPGraphQL, FaustWP and the selected WooGraphQL integration through the environment's approved plugin process. Enable multisite and configure child sites separately. Confirm plugin compatibility and schema on staging. Public introspection is needed for generation; restrict it according to the security policy.

## Build and package

1. Run npm ci, npm run check and npm run build.
2. Build output under plugins/airport-commerce/admin/browser is generated and ignored by Git.
3. Package the entire airport-commerce plugin directory, including generated admin assets, in the release artifact. Exclude source-only AGENTS.md if desired.
4. Deploy the plugin through the approved WP Engine WordPress deployment process. Do not upload WordPress core from this repository.
5. Activate per child site or network-wide. Activation provisions the current site or all existing child sites. Network-active plugins provision each newly initialized child site through the site initialization hook. The activation hook grants `manage_airport_staff` to the administrator role and prepares the local audit table. Each site refreshes rewrite rules once on its next request after registering the staff route.
6. Connect the storefront repository and workspace build commands in WP Engine Headless Platform. Configure working directory apps/storefront or use root workspace commands as supported by the account. Verify the Next.js build and workspace dependencies in the deployment artifact. Configure the start command as npm run start -w @airport/storefront and bind the platform-provided port.
7. Set NEXT_PUBLIC_WORDPRESS_URL to the approved child-site origin and FAUST_SECRET_KEY as a server-only secret. Configure separate secrets per environment. Never commit real values.
8. Generate possible types against the approved schema and review the generated changes. Confirm preview configuration and public domain routing.

## Smoke tests

- Open the storefront and a WordPress-owned public page.
- Sign in to the WordPress child site with an authorized staff account and open /app/staff/management/user.
- Verify a nonstaff user receives 403 and an anonymous user is redirected to login.
- Verify REST requests without a valid nonce or capability do not expose identity.
- Confirm static asset URLs resolve and the shell is excluded from CDN and page caches.
- Verify English and Arabic routes and airport isolation once implemented.

## Rollback

Retain the previous tested plugin artifact and storefront deployment. Roll back both when their contracts differ. Verify health and permissions after rollback. Use the platform backup process for database changes. This scaffold contains no migrations.

## Release controls

Use protected branches and human approval for production. Confirm staging evidence, release notes, dependency audit, security review and rollback ownership. No deployment is performed by the included CI workflow.

## Deployment readiness gates

Do not connect a Git branch to a live WP Engine environment until the application, WordPress environment, repository branch, region, root directory, build/start commands and deployment trigger have been reviewed by the platform owner. WP Engine Headless Platform can redeploy when code is pushed to its connected branch, so a production branch connection is a release control. The exact account topology and permissions are still unverified. See the current [existing repository deployment guide](https://developers.wpengine.com/docs/headless-platform/getting-started/deploy-from-existing-repo).

| Gate | Required evidence | Owner | Current state |
| --- | --- | --- | --- |
| Environment ownership | Named development, staging and production environments; platform administrators and approvers listed | Platform owner | Blocked: WP Engine account and environment details not available |
| Multisite topology | Staging and production child-site inventory, domain mapping, trusted host allowlist and routing ownership | Platform + WordPress owners | Blocked: topology/domain mapping not approved |
| Build/runtime | Supported Node and PHP versions, Headless root directory, build/start commands, platform port, WordPress version, plugin versions and package artifact recorded | Platform + Codex | Local CI passes; hosted account matrix unverified |
| Secrets/configuration | Environment variable names, owners, scope and rotation procedure reviewed; no values in Git or build logs | Platform + security | Names in `apps/storefront/.env.example`; values and hosting storage unconfigured |
| Security boundary | TLS/domains, CDN/page cache exclusions, REST nonce behavior, staff capability checks, object/site isolation and response headers pass staging checks | Security + Codex | Disposable integration evidence exists; staging and edge behavior pending |
| Data recovery | Backup access/retention confirmed; a pre-release checkpoint and restore/rollback exercise recorded | Platform + operations | Not verified in WP Engine |
| Observability | Health probe, deployment alerts, error ownership, log retention/redaction and incident contacts approved | Platform + operations + security | Not configured; plugin-specific health endpoint is not implemented |
| Capacity and service levels | Traffic/load budget, booking contention target, latency and availability targets approved and measured | Operations + platform | Pending; nonfunctional targets are proposals only |
| Release approval | CI green, staging smoke evidence, release notes, security/accessibility review, rollback owner and explicit human approval | Human release owner | Required before production |

WP Engine's Headless Platform documentation describes environment variables as environment-specific configuration that applies on subsequent builds. Configure values through the approved environment controls, keep `FAUST_SECRET_KEY` server-only, and treat `NEXT_PUBLIC_WORDPRESS_URL` and `SITE_URL` as public URLs rather than secret storage. Do not place a secret in any `NEXT_PUBLIC_*` variable. See [Headless environment variables](https://developers.wpengine.com/docs/headless-platform/platform-guides/environment-variables).

## Staging deployment procedure

1. Confirm the destination is the named disposable or staging environment and that no production branch or domain is selected.
2. Record the source commit, plugin package checksum, storefront build/commit, environment variable names (never values), WordPress/WooCommerce versions and release owner.
3. Require the full GitHub Validate workflow to pass. Keep generated WordPress core, local databases, `.env` values, customer data and secrets out of the artifact and Git.
4. Confirm the prior plugin artifact and storefront build are retained. On the WordPress environment, create a pre-change backup checkpoint through the platform's approved process before a migration or state-changing update. Confirm who can restore it.
5. Deploy only the plugin artifact containing the custom plugin files and generated Angular assets, and deploy the storefront through its reviewed Headless Platform branch/build configuration. Do not deploy WordPress core.
6. Run this document's smoke tests on staging. Run the OPS-003 integration harness only in its disposable local/CI Docker environment; it creates and tears down its own stack and is not a staging test. Use authorized synthetic-data staging checks for child-site routing, `/app/staff/`, Angular assets, authentication and REST nonce behavior, capability denials, private cache headers, site isolation, catalog/order reads, and configured HPOS behavior.
7. Capture status codes, response keys, build IDs and timings only. Do not capture cookies, nonce values, customer/order personal data or secrets in evidence.
8. Record PASS, FAIL and NOT VERIFIED separately. Any failed security/isolation check blocks promotion. Production requires a separate human release approval.

The WP Engine platform provides backup/restore controls, but project access, backup retention and restore scope must be checked for the actual account before relying on them. Create and verify a restore point before changes and run a restore exercise in staging; do not assume a database rollback is safe for concurrent orders. See [WP Engine backup and restore](https://wpengine.com/support/restore/).

## Rollback procedure

1. Declare the incident and stop further deployment attempts. Record affected environments, current release commit/artifact and the approving incident owner.
2. If the failure is limited to code and the data schema is backward compatible, redeploy the previously tested plugin artifact and matching storefront build. Keep frontend/backend contract versions compatible.
3. If a database migration or content/configuration change must be reversed, pause writes only under an Operations-approved plan. A restore can replace current database/file state; the data loss window and effect on orders must be assessed and explicitly approved by the human incident owner before any production restore.
4. Run the staging smoke checklist on the rollback version, then verify production health and staff authorization under the approved incident procedure.
5. Preserve sanitized logs, timestamps and artifact hashes for review. Never include credentials, nonce/cookies or customer data. Document cause, recovery point and follow-up actions.

No restore, migration, environment setting or production action is authorized by this document.
