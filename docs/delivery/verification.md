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

## ADM-001 — Angular Admin Foundation (`feature/adm-001-angular-shell`)

| Check | Result |
| --- | --- |
| Figma MCP inspection | Inspected Evaly `Dashboard` (`17:2902`), `Order Management` (`28:3067`), and `Menu` (`17:3827`) frames |
| `npm run check` (Node 26.5.0) | Pass — `@airport/storefront` + `@airport/admin` (`ngc`) typecheck and 8/8 Node tests (`scripts/airport.test.mjs`, `scripts/admin.test.mjs`) |
| `npm run build:admin` (Node 26.5.0) | Pass — Angular production build + `prepare-admin.mjs` asset rewrite (`337 kB` raw / `83.5 kB` transfer) |
| Headless Chrome visual & route verification | Pass — Verified rendered production bundle across `/app/staff/`, `/app/staff/orders`, `/app/staff/management/user`, `/app/staff/shuttle/routes`, and 390px mobile viewport against Evaly Figma layout |
| Security boundary check | Verified no `localStorage`/`sessionStorage` usage, WP REST nonce header boundary preserved, and synthetic-only mock datasets |
| Review fix regression suite (`npm test` + `npm run test:admin:browser`) | Pass — Verified mobile RTL drawer open/close geometry, `inert` closed drawer + Tab skip, modal focus trapping + inert background while open, Escape focus restoration, RTL Preview labeling (`lang="en"` preserved), and retail/shuttle-only mock scope; `test:admin:browser` runs explicitly after `npm run build` in CI without skipping |
