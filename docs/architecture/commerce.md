# Commerce and booking design

## Product flow

Browse a bounded catalog, select a valid variation, confirm availability and add to the airport cart. Search and filter parameters must be shareable and canonicalized. Return typed errors for unavailable products.

The plugin foundation adds airport child-site association, operational owner labels and pickup-location references through WooCommerce product metadata. The active child-site ID is assigned server-side. Pickup references are format-validated until a location registry contract is approved. Alcohol eligibility and shuttle availability remain backend policy and service responsibilities and are not represented as fixed product rules here.

Staff catalog read endpoints expose WooCommerce products, variations, product categories, the `product_brand` taxonomy when installed, current/regular/sale price strings and inventory state. Prices and inventory are read from WooCommerce CRUD objects on the active child site. Physical goods, fragrance and alcohol products use standard WooCommerce product records. No alcohol eligibility, age, destination, customs or quantity policy is implied; those rules remain pending operations/legal approval and a backend policy contract.

Staff order reads use WooCommerce CRUD APIs in the active multisite child site's request context and return an allowlisted order summary with line items, currency, WooCommerce order status and native fulfillment status when that API is available. The REST response does not expose customer/passenger identity, addresses, payment details, notes or arbitrary metadata. WooCommerce order status is not treated as fulfillment state; fulfillment status comes from the WooCommerce Fulfillments API and is nullable when unavailable. Airport category-fulfillment workflow and status definitions remain subject to Operations approval.

## Service flow

Lounge requires eligibility, guest count and slot capacity. Shuttle requires pickup, drop-off, date, time and seat capacity. A shared booking adapter should represent service, slot, airport, passengers, price snapshot and reservation expiry when supported.

## Checkout sequence

The WP-005 cart foundation is a draft-only, single-airport model. Future persistence must bind session state to trusted child-site context; changing airport rotates the session. Browser prices and airport IDs are never authoritative. See `docs/contracts/cart-v1-security.md`; session store, cookie lifetime, CSRF mechanism and idempotency retention require platform approval.

1. Load the server-authoritative cart and validate airport and currency.
2. Revalidate stock, capacity, coupons, policy and required traveler inputs.
3. Reserve resources according to the approved backend contract.
4. Create an idempotent order and payment session.
5. Verify payment server-side and finalize reservations idempotently.
6. Return one customer-facing order reference.

Handle expired holds, payment cancellation, duplicate callbacks and partial failures explicitly. Compensation and reconciliation require an agreed backend contract.

WP-006 records the proposed checkout attempt and payment boundary in [checkout-v1.yaml](../contracts/checkout-v1.yaml) and [checkout-v1-security.md](../contracts/checkout-v1-security.md). The cart and holds are revalidated on the server and totals are server-calculated. Provider-authenticated payment events and reconciliation remain separate boundaries; checkout and payment routes stay disabled until provider, identity and security decisions are approved.

WP-007 adds a pure `CheckoutTransition` and provider-neutral idempotency/reconciliation ports. The transition compares the cart's saved server snapshots with fresh server-resolved price snapshots and validates all lines against one trusted airport and clock. WP-007 does not provide a storage implementation, payment provider, live route or order/payment mutation; see [checkout readiness](../contracts/checkout-readiness-v1.md).

## Account and privacy

Customer authentication is separate from Faust editor authentication. Return the minimum authorized fields. Mask sensitive traveler data. Require reauthentication where the approved identity model demands it. Never persist sensitive traveler data in localStorage.
