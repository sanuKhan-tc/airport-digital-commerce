# Design inventory

| Surface | Planned screens | Reference | Status |
| --- | --- | --- | --- |
| Storefront | Home (design system, hero, campaigns, categories, featured products, shuttle services, brands, footer) | [Zayed V2](https://www.figma.com/design/mW08CjFVgPzMLOBagV3Xpg/Zayed-V2--Copy-?node-id=2746-4037) | Implemented (mock data, EN/AR + RTL) |
| Storefront | Catalog (`/shopping`), product detail (`/shopping/product/[slug]`), category/brand filters, search, sort, pagination | [Zayed V2](https://www.figma.com/design/mW08CjFVgPzMLOBagV3Xpg/Zayed-V2--Copy-?node-id=2746-4037) | Implemented (`FE-002`/`FE-003`, typed `PublicCatalogAdapter` mock mode, live WPGraphQL pending schema, EN/AR + RTL) |
| Storefront | Lounge, Shuttle booking steps | Project requirements | Design pending |
| Storefront | Cart, checkout, confirmation | Project requirements | Deferred (out of FE-001 scope) |
| Storefront | Account, travelers, addresses, history | Project requirements | Design pending |
| Staff | Dashboard and navigation | Evaly dashboard | Implemented (`ADM-001`) |
| Staff | Orders, customer and transaction details | Evaly plus workflows | Implemented (`ADM-001` mock views) |
| Staff | Catalog, categories, brands, coupons | Project requirements | Implemented (`ADM-001` products view) |
| Staff | Users and roles | Project requirements | Implemented (`ADM-001` mock view) |

## FE-001 Storefront Asset Inventory (`apps/storefront/public/assets/`)

| Asset path | Source | Purpose |
| --- | --- | --- |
| `public/assets/brand/favicon.png`, `og-default.png` | Zayed V2 brand package | Browser favicon and Open Graph social preview |
| `public/assets/badges/app-store-badge.png`, `google-play-badge.png` | Zayed V2 footer assets | AUH mobile app download badges in footer |
| `public/assets/shopping/campaign-bottles.png` | Zayed V2 Shopping campaign banner | Promotional campaign hero slider artwork |
| `public/assets/shopping/promo-ysl-libre.png` | Zayed V2 YSL Libre promo banner | Full-width feature promotional banner |
| `public/assets/shopping/category-fragrance.png`, `category-fragrance-v2.png`, `category-alcohols.png`, `category-alcohols-v2.png` | Zayed V2 Shop by Category cards | Category card photography over organic wave |
| `public/assets/shopping/products/*.png` (`montblanc`, `ysl-libre`, `sterling-reserve`, `chivas`, `martini`, `daura-damm`) | Zayed V2 Duty-Free product cards | Featured Duty-Free mock product catalog |
| `public/assets/shopping/brands/*.svg` (`balenciaga`, `boss`, `burberry`, `bvlgari`, `butlers`, `bedashing`) | Zayed V2 brand strip | Featured Duty-Free brand SVG wordmarks |
| `public/assets/lounges/*` | Zayed V2 lounge imagery | Staged for upcoming Phase 4 lounge discovery |

## FE-001 Visual Differences & Unresolved Design Gaps

- **Figma MCP Starter quota:** Automated live Figma MCP frame-by-frame diffing on `mW08CjFVgPzMLOBagV3Xpg` (`node-id=2746-4037`) could not complete due to the Starter plan tool-call limit; visual fidelity was verified from the delivered Zayed V2 package assets and rendered EN/AR headless Edge screenshots.
- **Arabic navigation & footer copy:** Hero, search, campaigns, categories, featured products, shuttle services, and promo banner are fully localized in English and Arabic (`dir="rtl"`). Primary mega-menu and footer sitemap link labels remain English pending approved Arabic IA translations from WordPress menus.
- **Live WooCommerce / Shuttle data:** Product pricing, badges, and Airport Express schedules use clearly labeled local mock data via `src/lib/adapters/homepage-adapter.ts` until Phase 3–4 backend contracts are approved.

For each screen record the Figma node, viewport, English and Arabic states, empty/loading/error states, keyboard behavior and approval link. Capture visual evidence during implementation.
