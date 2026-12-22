# Data and security design

## Data ownership

| Data | Proposed authority | Access |
| --- | --- | --- |
| CMS and catalog | WordPress / WooCommerce child site | Public approved fields |
| Stock and pricing | WooCommerce or approved inventory service | Public display, server validation |
| Booking capacity | Booking service or custom plugin | Authorized reservation operations |
| Orders and fulfillment | WooCommerce and category operations | Customer ownership or staff capability; staff reads require `manage_airport_staff` plus WooCommerce order permissions |
| Payments | Payment provider | Verified server callbacks |
| Traveler details | Approved protected data store | Minimum necessary access |
| Staff identity | WordPress starter | Capability-protected REST |

## Threat review

- Cross-airport access: enforce site scope on every query, cache and session.
- Broken authorization: check capability and object ownership on the server.
- Price manipulation: recalculate authoritative totals before payment.
- Double booking: atomic capacity reservation with expiry and idempotent confirmation.
- Replay: verify provider signatures and deduplicate callbacks.
- Script injection: sanitize CMS content and escape output in the appropriate context.
- Credential leakage: keep secrets in server configuration and redact logs.
- Privacy: classify traveler fields, limit retention and restrict staff access.

## Approval gates

Before handling real customer data, approve the data inventory, retention schedule, consent requirements, identity architecture and incident response contacts. Verify backup access controls and deletion procedures.
