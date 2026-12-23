# Architecture

## System topology

```mermaid
flowchart TD
  Customer[Customer browser] --> Storefront[Next.js Pages Router]
  Staff[Staff browser] --> WordPress[WordPress child site]
  WordPress --> Admin[Angular staff shell]
  Admin --> Rest[Protected WordPress REST]
  Storefront --> Faust[Faust and WPGraphQL]
  Faust --> WordPress
  Storefront --> BFF[Server commerce boundary]
  BFF --> APIM[Enterprise integration layer]
  APIM --> WordPress
  APIM --> Services[Booking and payment services]
  Rest --> WordPress
```

The integration layer is a target boundary. Its deployment and provider contracts remain open. The starter implements the staff mount and a read-only session endpoint. It does not implement the commerce BFF or payment services.

## Route ownership

| Route | Owner | Purpose |
| --- | --- | --- |
| / | Next.js | Placeholder home, later approved storefront landing |
| WordPress public URI | Faust catch-all | Verified CMS and commerce templates |
| /api/faust/* | Faust | Editor authentication and preview support |
| /app/staff/* | WordPress + Angular | Authenticated staff shell and client routes |
| /app/staff/management/user | Angular | Staff user management placeholder |
| /wp-json/airport-commerce/v1/staff/me | WordPress | Capability-protected session identity |
| /wp-json/airport-commerce/v1/staff/catalog/* | WordPress + WooCommerce | Staff-only child-site catalog reads |
| /wp-json/airport-commerce/v1/staff/orders | WordPress + WooCommerce | Protected, active-child-site order reads |
| /wp-json/airport-commerce/v1/staff/orders/{order_id} | WordPress + WooCommerce | Protected, object-authorized order detail |

The staff route lives on the WordPress child-site origin. Configure ingress so the WordPress origin owns this path and the storefront domain routing is explicit. A separate public storefront domain may link staff to the WordPress origin. Same-origin proxying requires an approved cookie and routing design.

## Data and cache boundaries

Resolve a single airport from trusted host configuration. Scope sessions and cache keys by child site and locale. Public CMS content may use ISR after invalidation is verified. Prices, stock and slots require authoritative revalidation. Never publicly cache carts, checkout, account, booking or staff responses.

## Backend integration

Use verified WPGraphQL/WooGraphQL schema for public content and products. Route sensitive mutations through a server boundary with protected credentials. Define typed adapters for cart, booking and payment. Store raw tokens only in the approved server session mechanism. Preserve a single customer order while tracking category fulfillment internally.

Staff catalog reads use WooCommerce CRUD APIs in the active multisite child site's request context. The `edit_products` capability protects product, category and brand endpoints. REST responses are private and non-cacheable. No WPGraphQL or WooGraphQL operations may be added until those plugins and their installed schema are verified in the target environment.

## Failure handling

Use bounded timeouts, correlation IDs and safe error messages. Retry only safe operations or idempotent requests. Fail closed for unknown airport, missing permissions, expired reservations and unverified payment callbacks. Monitor latency, error rates, checkout failures and capacity conflicts without logging personal data.

## Security boundaries

WordPress validates cookie authentication and REST nonces. The plugin checks manage_airport_staff before rendering or responding. Staff catalog collections also require WooCommerce edit_products; product detail reads check object-specific edit_post. Future endpoints must check resource ownership and finer capabilities. Public static assets carry no secrets. The application shell is marked no-store and noindex. Production requires TLS, cache exclusions and security review.

The Airport Commerce plugin uses Composer PSR-4 autoloading and boots its staff, product and audit modules after dependency checks. Audit and future schema changes use a per-child-site database version. The product metadata hook writes the active site ID on WooCommerce CRUD objects, keeping it compatible with HPOS. Release packaging generates the production autoloader and excludes development dependencies.
