# Security and privacy checklist

- Enforce least privilege on every REST route and object-level access for orders, bookings and customer records.
- Require WordPress REST nonces for cookie-authenticated requests. Use TLS and secure session cookies.
- Separate editor authentication from customer identity. Staff identity uses WordPress in the starter.
- Validate input, escape output and avoid SQL interpolation. Use WordPress APIs and prepared statements.
- Rate-limit sensitive endpoints and use idempotency for checkout, reservations, payment and refunds.
- Verify payment webhooks with provider signatures and replay protection.
- Exclude authenticated routes and personalized responses from shared caches.
- Minimize passport and traveler data. Obtain approved retention and access rules before storing it.
- Redact secrets and personal data from logs. Record safe correlation IDs.
- Review dependencies and plugin versions before each release.
