# Contract register

## Implemented

GET /wp-json/airport-commerce/v1/staff/me requires a logged-in WordPress user with manage_airport_staff and a valid REST nonce for cookie authentication. Returns id and displayName. The shell supplies the endpoint and nonce. This is a starter identity endpoint, not a staff directory.

## Pending contracts

| Contract | Authority | Required evidence |
| --- | --- | --- |
| Airport context | Multisite and ingress | Approved domains, site IDs, currencies, time zones |
| Catalog | WooGraphQL | Introspected schema, product types, variations and taxonomy |
| Cart | WooGraphQL or Store API | Session header, rotation, mutation behavior and isolation |
| Booking | Custom service | Slots, capacity, hold expiry, release and confirmation |
| Checkout | Integration layer | Idempotency, totals, stock and reservation coordination |
| Payment | Payment provider | Hosted session, verified webhook and reconciliation |
| Accounts | Identity service | Login, recovery, authorization and privacy rules |
| Staff | WordPress and operations | Role matrix, data access and status transitions |
| Policy | Backend | Return fees, cancellation cutoff and refund eligibility |

Do not invent GraphQL fields or mutations. Capture schema versions and sanitized examples in a reviewed contract before implementation. Use backend policy and airport local time for eligibility.
