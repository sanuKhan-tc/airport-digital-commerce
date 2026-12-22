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
