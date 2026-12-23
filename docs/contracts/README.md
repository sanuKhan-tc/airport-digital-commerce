# Contract register

## Implemented

GET /wp-json/airport-commerce/v1/staff/me requires a logged-in WordPress user with manage_airport_staff and a valid REST nonce for cookie authentication. Returns id and displayName. The shell supplies the endpoint and nonce. This is a starter identity endpoint, not a staff directory.

The WooCommerce product editor stores `_airport_site_id` from the active WordPress child site, plus optional `_airport_operational_owner` and `_airport_pickup_location_id` references. Owner labels are plain text capped at 100 bytes. Pickup references accept a 1–64 character airport-local key using letters, numbers, hyphens and underscores. Product metadata changes require an edit capability and a dedicated nonce. The pickup reference is format-validated only. A location registry and cross-record reference check require an approved pickup contract.

Audit foundation records actor ID, child-site ID, event key, object type and object ID in a site-prefixed table. It does not accept arbitrary payloads and never records field values, credentials or customer contact data. Audit retention and access policy remain pending approval.

## Pending contracts

The staff catalog read contract is defined in [catalog-v1.yaml](catalog-v1.yaml). Collection and taxonomy reads require both `manage_airport_staff` and WooCommerce's `edit_products`; product detail also checks the current user's object-specific `edit_post` capability for that product. Reads use WooCommerce on the active child site. Price and stock fields are authoritative snapshots and must not be used as client-controlled inputs. This contract does not define write operations, checkout, payment, age checks or alcohol eligibility.

The WP-003 staff order read contract is proposed in [orders-v1.yaml](orders-v1.yaml). Order collections require `manage_airport_staff` and `edit_shop_orders`; detail also checks object-specific `edit_shop_order`. Reads use WooCommerce CRUD APIs on the active child site and return only order identifiers, status, currency, totals and physical order line items. Customer identity, passenger/contact data, addresses, payment data and arbitrary metadata are excluded. Fulfillment status comes from WooCommerce's Fulfillments API when available and is null otherwise. This contract does not add fulfillment mutations, booking/reservation behavior or payment operations.

| Contract | Authority | Required evidence |
| --- | --- | --- |
| Airport context | Multisite and ingress | Approved domains, site IDs, currencies, time zones |
| Public storefront catalog GraphQL | WPGraphQL/WooGraphQL | Installed plugin versions, introspected schema and verified product types, variations and taxonomy; local test site currently has neither GraphQL plugin |
| Catalog compliance | Legal/Operations + backend | Approved alcohol eligibility, age, destination and quantity policy by airport |
| Cart | WooGraphQL or Store API | Session header, rotation, mutation behavior and isolation |
| Booking | Custom service | Slots, capacity, hold expiry, release and confirmation (see [shuttle-operations-contract-plan.md](shuttle-operations-contract-plan.md)) |
| Shuttle operations | WordPress + fleet/booking services | Read-only route/schedule/vehicle schemas, airport-local timezone authority, role capabilities, and future dispatch mutation audit rules (see [shuttle-operations-contract-plan.md](shuttle-operations-contract-plan.md)) |
| Checkout | Integration layer | Idempotency, totals, stock and reservation coordination |
| Payment | Payment provider | Hosted session, verified webhook and reconciliation |
| Accounts | Identity service | Login, recovery, authorization and privacy rules |
| Staff | WordPress and operations | Role matrix, data access and status transitions |
| Policy | Backend | Return fees, cancellation cutoff and refund eligibility |

Do not invent GraphQL fields or mutations. Capture schema versions and sanitized examples in a reviewed contract before implementation. Use backend policy and airport local time for eligibility.
# Booking v1 (draft)

`booking-v1.yaml` and [draft semantics](booking-v1-decisions.md) propose a shuttle/lounge availability and capacity-hold boundary. They are not an approved provider API and have no live implementation. Hold lifetime, capacity model, cancellation eligibility and provider-specific idempotency retention require Operations/provider approval.

## Cart v1 (draft)

`cart-v1.yaml` is a draft server-authoritative single-airport cart contract. Session, CSRF, expiry and idempotency boundaries are in [cart-v1-security.md](cart-v1-security.md). No live session or cart endpoint is enabled.

## Checkout v1 (draft)

`checkout-v1.yaml` and [security/payment boundaries](checkout-v1-security.md) describe a proposed single-airport checkout attempt, server-authoritative totals, hold revalidation and idempotent duplicate handling. Payment verification and reconciliation are explicit server-to-server boundaries; provider and identity decisions remain open. No checkout, order mutation, payment or callback route is enabled.

WP-007 defines the pure cart-to-checkout transition and the provider-neutral [readiness ports and remaining decisions](checkout-readiness-v1.md). Idempotency storage and payment reconciliation have interfaces only; there is no persistence or provider implementation.

