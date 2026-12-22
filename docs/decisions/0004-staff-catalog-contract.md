# ADR 0004 — Staff catalog read boundary

Status: Accepted for WP-002 staff reads; public GraphQL integration remains pending schema verification.

Serve staff catalog reads from versioned WordPress REST endpoints protected by `manage_airport_staff` plus the relevant WooCommerce product capability. Collection and taxonomy reads also require `edit_products`; product detail reads require object-specific `edit_post`. Read products and variations through WooCommerce CRUD APIs on the active multisite child site. Use WooCommerce's current prices, store currency and inventory state as authoritative response values. Keep all staff catalog responses private and non-cacheable.

Expose product categories through WooCommerce's `product_cat` taxonomy and brands through `product_brand` only when registered in the active site. Do not hard-code brand plugin behavior or invent GraphQL fields. Public WPGraphQL/WooGraphQL operations require installed versions and schema evidence from each target environment.

Represent fragrance and alcohol as ordinary physical WooCommerce products. Age, destination, customs, quantity and eligibility rules require approved Legal/Operations policy and remain outside this contract. The staff read endpoints do not implement checkout or mutate catalog data.
