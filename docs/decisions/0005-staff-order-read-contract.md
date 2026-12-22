# ADR 0005 — Staff order read boundary

Status: Proposed for WP-003 review; category fulfillment policy remains open.

Serve staff order collection and detail reads from versioned WordPress REST on the active Multisite child site. Use `wc_get_orders()` and `wc_get_order()` so WooCommerce selects its configured data store, including HPOS. Require `manage_airport_staff` plus `edit_shop_orders` for collections; detail also checks object-specific `edit_shop_order`.

Return only order identifiers, creation time, WooCommerce order status, currency, total, product line items and native WooCommerce fulfillment status when available. Do not return customer identity, addresses, passenger inputs, payment data, transaction identifiers, notes or arbitrary metadata. Apply `private, no-store` to successful and error responses.

Filter against the active WooCommerce order-status registry. Use the native WooCommerce Fulfillments API for fulfillment status and filtering when installed; return null and reject fulfillment filters when it is unavailable. Do not map order/payment status to fulfillment status. Additional airport category fulfillment states require an approved operations contract.
