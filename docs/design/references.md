# Design references

## Storefront

[Zayed V2](https://www.figma.com/design/mW08CjFVgPzMLOBagV3Xpg/Zayed-V2--Copy-?node-id=2746-4037) is the customer design reference. Direct Figma MCP inspection on the connected Starter-tier account hit the monthly tool-call quota, so FE-001 and FE-002 ported and extended the approved Zayed V2 design tokens (`#002a26`–`#f3fbf9` brand teal, `#232a54` action indigo, `#f3c14c` accent gold, `#746661` taupe wordmark, `#efeeed` surface band), self-hosted `Graphik` and `Graphik Arabic` font families, SVG icons, and static imagery from the delivered Zayed V2 storefront package into `packages/design-tokens/tokens.css` and `apps/storefront/public/assets/` (including `/shopping` catalog listing and `/shopping/product/[slug]` detail views).

## Staff

[Evaly dashboard](https://www.figma.com/design/t9I2kHAX9R47Ny4P9tqJfa/Evaly-e-commerce-dashboard--Community-?node-id=0-1) was inspected through its `Dashboard` (`17:2902`), `Order Management` (`28:3067`), and `Menu` (`17:3827`) frames via Figma MCP. Extracted layout rules applied in `apps/admin` (`ADM-001`):

- **Navigation shell**: `260px` (`16.25rem`) collapsible left sidebar with grouped section labels (`MAIN MENU`, `COMMERCE`, `SHUTTLE OPERATIONS`, `ADMINISTRATION`), rounded active pills, and responsive mobile slide-over drawer.
- **Top bar**: `64px` sticky header with page title, airport context pill (`AUH · Abu Dhabi`), EN/LTR & AR/RTL direction preview switcher, operational notices popover, and authenticated staff identity chip.
- **Cards & tables**: `16px` (`1rem`) rounded white surfaces on soft neutral canvas (`#f6f7fb`), KPI cards with inline sparklines and trend deltas, status tab strips, search/filter toolbars, sortable responsive data tables, WCAG AA semantic status badges, pagination (`Showing [N] of Total`), and skeleton/empty/error state panels.
- **Branding & tokens**: Consumes provisional shared tokens from `packages/design-tokens/tokens.css` with logical CSS properties for RTL. Evaly logo, sample customer names, and sample metrics were replaced with Abu Dhabi Airport Digital Commerce branding and clearly labeled synthetic mock data.

## Design process

1. Verify frame access and identify desktop, mobile and Arabic states.
2. Extract approved tokens, font licenses and exported assets.
3. Map components and interaction states to a reviewed inventory.
4. Validate keyboard focus, contrast, zoom, reduced motion and RTL.
5. Review screenshots against the source frames and record acceptance.

Shared tokens live in packages/design-tokens/tokens.css. Replace provisional values only after design approval. Use logical CSS properties for RTL.
