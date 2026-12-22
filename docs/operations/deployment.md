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
