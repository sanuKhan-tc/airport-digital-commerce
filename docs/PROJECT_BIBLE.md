# Project bible

## Purpose

Deliver an airport-specific digital commerce platform for passengers and operational staff. Launch with one airport while retaining a path to additional airport child sites. The Abu Dhabi project name and Zayed V2 design are working references. Confirm production naming and brand assets with the client.

## Approved baseline

| Area | Decision |
| --- | --- |
| Platform | WordPress Multisite, one child site per airport, shared codebase |
| Storefront | Next.js Pages Router, React, TypeScript, Faust, Apollo Client 3 |
| Backend | WordPress/WooCommerce with WPGraphQL, FaustWP, WooGraphQL and custom plugins |
| Staff | Separate Angular application mounted in WordPress route space |
| Staff entry | /app/staff/ and /app/staff/management/user |
| Hosting | WP Engine WordPress and Headless Platform, subject to account configuration |
| Launch operations | Category-based fulfillment, no vendor portal |
| Checkout | One airport cart, one checkout, one payment, one customer-facing order number |
| Delivery | Gemini / Antigravity for storefront, Gemini for Angular, Codex for backend |
| Review | Human plus Codex review |

## Customer scope

Airport-specific CMS pages, navigation, branding and promotions; retail and duty-free catalog; search, filters, product details, availability and coupons. Lounge and Shuttle service discovery, availability, traveler inputs, reservation and confirmation. A mixed product/service cart within one airport. Checkout may require passenger, flight, pickup or delivery data when the backend supports it.

Accounts include registration, login, recovery, profile, saved travelers and addresses, order and booking history, language and supported currency preferences. Passport data requires legal and technical approval. Display return, cancellation and refund options only from backend policies.

## Staff scope

Plan dashboard metrics, order management and details, customers, transactions, coupons, categories, brands, products and variations, staff users and roles. Add service capacity and category fulfillment workflows as contracts are approved. Staff permissions are enforced by WordPress. Dashboard metrics and statuses must be defined with operations before implementation.

## Boundaries

Each airport owns its domain, catalog, content, pricing, inventory, currency, customers, orders and operations. Airport resolution comes from trusted domain configuration. Changing airport creates a new cart session. No cross-airport cart, vendor self-service portal, loyalty or native mobile app in Phase 1.

WordPress/WooCommerce owns content and commerce records. Custom plugins or enterprise services own booking capacity, reservation lifecycle, flight validation and category fulfillment rules. The storefront renders authoritative responses. Payment and enterprise integrations require approved contracts.

## Security and privacy

Authenticate customers independently of Faust editor authentication. Use secure server-managed sessions, CSRF protection, authorization and rate limits. Never trust browser prices, capacity, status or totals. Protect payment callbacks with provider verification and idempotency. Minimize traveler data, restrict access and define retention with the client.

## Acceptance

A slice needs typed contracts, loading/empty/error/success states, keyboard accessibility, English and Arabic/RTL behavior, tests and a review record. Public pages require canonical URLs on the airport storefront domain. Protected data must never enter public caches.

## Open decisions

Confirm identity provider and session model, payment provider and webhook contract, booking engine and reservation semantics, airport domain mapping, inventory authority, staff role matrix, data retention, localization tooling, analytics consent and hosting topology. Obtain storefront Figma access and approved branding. Record each decision in an ADR before dependent implementation.
