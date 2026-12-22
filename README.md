# Airport Digital Commerce

Monorepo foundation for the Abu Dhabi airport commerce storefront, staff application and WordPress integration. This is a scaffold. Checkout, bookings, catalog management and production integrations remain planned.

## Start locally

Use Node 24 and npm. Install with `npm ci`, then run `npm run dev:storefront` or `npm run dev:admin`.

The storefront runs on port 3000. Copy `apps/storefront/.env.example` to `apps/storefront/.env.local` and configure an authorized WordPress child site for Faust content. The home page is a static placeholder. Run `npm run generate -w @airport/storefront` after connecting the schema. The checked-in possible-types file is an empty bootstrap placeholder.

Angular development uses the CLI server, usually port 4200 under `/app/staff/`. Its local shell has no WordPress session. To test authentication, build and install the plugin into a WordPress environment.

## Validate

Run `npm run check` for TypeScript checks and Node tests. Run `npm run build` for both applications. The Angular build places deployable assets inside the plugin at `plugins/airport-commerce/admin/browser/`. PHP and WordPress integration checks require a separate WordPress test environment.

For the WordPress plugin, run `composer install`, `composer test` and `composer standards` from `plugins/airport-commerce`. `npm run package:plugin` creates the Composer autoloader for the release archive. Keep generated `vendor/`, Angular assets and release archives out of Git.

## Layout

| Path | Purpose | Owner |
| --- | --- | --- |
| apps/storefront | Next.js Pages Router, React, Faust | Gemini / Antigravity |
| apps/admin | Angular staff application | Gemini |
| plugins/airport-commerce | Custom WordPress plugin and REST boundaries | Codex |
| packages/contracts | Shared domain types and pure helpers | Codex with consumer review |
| packages/design-tokens | Shared provisional CSS tokens | Design review |
| docs | Project bible, decisions, plans and operations | Human + Codex review |
| scripts | Build preparation and foundation tests | Codex |

## Read first

Start with [AGENTS.md](AGENTS.md), [project bible](docs/PROJECT_BIBLE.md), [architecture](docs/architecture/overview.md), [delivery plan](docs/delivery/roadmap.md) and [progress](docs/delivery/progress.md).

## Deployment boundary

WP Engine hosts WordPress and the headless Node application. This repository contains custom plugins only, with no WordPress core or third-party plugin binaries. Build the admin before packaging the custom plugin. Configure environment-specific domains, secrets, dependencies and hosting through the approved WP Engine accounts. See [deployment](docs/operations/deployment.md). Run npm run package:plugin after building to create the plugin release archive.

## Current limitations

The storefront Figma file could not be accessed by the connected account. The shared tokens and shell are provisional. The dashboard reference was reviewed at overview level. No production deployment or live commerce transaction has been performed.
